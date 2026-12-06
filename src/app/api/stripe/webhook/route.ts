import { getSellerStripeStatus, getStripe } from "@/lib/stripe";
import { findStripeSeller, setStripeChargesEnabled } from "@/lib/stripe-sellers";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const signature = request.headers.get("stripe-signature");
  if (!signature) return new Response("Missing Stripe signature.", { status: 400 });

  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret?.startsWith("whsec_")) {
    return new Response("Stripe webhook is unavailable.", { status: 503 });
  }

  let stripe;
  try {
    stripe = getStripe();
  } catch {
    return new Response("Stripe webhook is unavailable.", { status: 503 });
  }

  let event;
  try {
    event = stripe.webhooks.constructEvent(await request.text(), signature, secret);
  } catch {
    return new Response("Invalid Stripe signature.", { status: 400 });
  }

  if (event.livemode || event.type !== "account.updated" ||
      !event.account || event.data.object.id !== event.account) {
    return Response.json({ received: true });
  }

  try {
    const seller = await findStripeSeller("stripe_account_id", event.account);
    if (seller) {
      const status = await getSellerStripeStatus(event.account, stripe);
      const enabled = status.cardPayments === "active";
      if (seller.charges_enabled !== enabled) await setStripeChargesEnabled(event.account, enabled);
    }
    return Response.json({ received: true });
  } catch {
    return new Response("Could not update Stripe seller.", { status: 503 });
  }
}
