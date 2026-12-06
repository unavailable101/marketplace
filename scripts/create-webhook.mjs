import { createHash, randomUUID } from "node:crypto";
import { readFile, rename, unlink, writeFile } from "node:fs/promises";
import Stripe from "stripe";

const envFile = ".env.local";
const webhookPath = "/api/stripe/webhook";

async function registerWebhook() {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key?.startsWith("sk_test_") || process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY?.startsWith("pk_live_")) {
    throw new Error("Set a Stripe sandbox key in STRIPE_SECRET_KEY before running this script.");
  }

  const appUrl = process.argv[2];
  const url = URL.canParse(appUrl) ? new URL(appUrl) : null;
  if (!url || url.protocol !== "https:" || url.username || url.password || url.search || url.hash ||
      (url.pathname !== "/" && url.pathname !== webhookPath)) {
    throw new Error("Pass your public Vercel production URL as the first argument.");
  }
  url.pathname = webhookPath;
  const webhookUrl = url.href;

  await readFile(envFile, "utf8").catch(() => {
    throw new Error("Open the marketplace directory containing .env.local and try again.");
  });

  const stripe = new Stripe(key);
  const idempotencyKey = createHash("sha256").update(`marketplace-webhook:${webhookUrl}`).digest("hex");
  const endpoint = await stripe.webhookEndpoints.create({
    url: webhookUrl,
    connect: true,
    enabled_events: ["checkout.session.completed", "account.updated"],
  }, { idempotencyKey }).catch(() => {
    throw new Error("Stripe could not register the webhook. Check the sandbox key and production URL.");
  });

  const secret = endpoint.secret;
  if (endpoint.livemode || !secret || !/^whsec_[A-Za-z0-9_]+$/.test(secret)) {
    throw new Error("Stripe did not return a sandbox webhook signing secret.");
  }

  const tempFile = `${envFile}.${randomUUID()}`;
  try {
    const contents = await readFile(envFile, "utf8");
    const line = `STRIPE_WEBHOOK_SECRET=${secret}`;
    const newline = contents.includes("\r\n") ? "\r\n" : "\n";
    const lines = contents.split(/\r?\n/).filter(
      (existing) => !/^\s*(?:export\s+)?STRIPE_WEBHOOK_SECRET\s*=/.test(existing),
    );
    if (lines.at(-1) === "") lines.pop();
    lines.push(line, "");

    await writeFile(tempFile, lines.join(newline), { flag: "wx", mode: 0o600 });
    await rename(tempFile, envFile);
  } catch {
    await unlink(tempFile).catch(() => {});
    throw new Error("Stripe registered the endpoint, but the script could not save its secret. Fix the .env.local permissions and retry promptly with the same URL.");
  }

  console.log("Stripe Connect webhook registered. STRIPE_WEBHOOK_SECRET was saved to .env.local.");
}

try {
  await registerWebhook();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
