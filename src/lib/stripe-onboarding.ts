import "server-only";

import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import Stripe from "stripe";
import { getStripe, stripeTestSecret } from "@/lib/stripe";
import { findStripeSeller, saveStripeSeller } from "@/lib/stripe-sellers";

export const onboardingCookie = "stripe-onboarding";
export const onboardingMaxAge = 60 * 60;

export function marketplaceOrigin() {
  const productionHost = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  return new URL(
    process.env.MARKETPLACE_URL ?? (productionHost ? `https://${productionHost}` : "http://localhost:3000"),
  ).origin;
}

function signState(state: string) {
  return createHmac("sha256", stripeTestSecret()).update(`marketplace-onboarding:${state}`).digest("hex");
}

export function createOnboardingState(account: string) {
  const state = `${account}.${Date.now() + onboardingMaxAge * 1000}`;
  return `${state}.${signState(state)}`;
}

export function readOnboardingState(value: string | undefined) {
  if (!value) return null;

  const [account, expires, signature, extra] = value.split(".");
  if (extra !== undefined || !/^acct_[a-zA-Z0-9]+$/.test(account) ||
      !/^\d{13}$/.test(expires ?? "") || Number(expires) <= Date.now() ||
      !/^[a-f0-9]{64}$/.test(signature ?? "")) return null;

  const expected = signState(`${account}.${expires}`);
  if (!timingSafeEqual(Buffer.from(expected, "hex"), Buffer.from(signature, "hex"))) return null;
  return account;
}

export class StripeSellerUnavailable extends Error {}

export async function getOrCreateStripeSeller(email: string) {
  const existing = await findStripeSeller("email", email);
  const stripe = getStripe();
  if (existing) {
    try {
      const account = await stripe.v2.core.accounts.retrieve(existing.stripe_account_id);
      if (account.closed) throw new StripeSellerUnavailable();
    } catch (error) {
      if (error instanceof Stripe.errors.StripeError &&
          (error.code === "account_invalid" || error.statusCode === 403 || error.statusCode === 404)) {
        throw new StripeSellerUnavailable();
      }
      throw error;
    }
    return existing;
  }

  const account = await stripe.v2.core.accounts.create({
    contact_email: email,
    identity: { country: "us" },
    dashboard: "full",
    defaults: { responsibilities: { fees_collector: "stripe", losses_collector: "stripe" } },
    configuration: { merchant: { capabilities: { card_payments: { requested: true } } } },
  }, {
    idempotencyKey: `marketplace-seller-${createHash("sha256").update(email).digest("hex")}`,
  });

  return saveStripeSeller(email, account.id);
}

export async function createOnboardingLink(account: string) {
  const origin = marketplaceOrigin();
  const link = await getStripe().v2.core.accountLinks.create({
    account,
    use_case: {
      type: "account_onboarding",
      account_onboarding: {
        refresh_url: `${origin}/api/stripe/connect`,
        return_url: `${origin}/connect?returned=1`,
      },
    },
  });

  return link.url;
}
