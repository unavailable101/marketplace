import "server-only";

import Stripe from "stripe";

export function stripeTestSecret() {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key?.startsWith("sk_test_") || process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY?.startsWith("pk_live_")) {
    throw new Error("Stripe sandbox keys are required.");
  }
  return key;
}

export function getStripe() {
  return new Stripe(stripeTestSecret());
}

export async function getSellerStripeStatus(account: string, stripe = getStripe()) {
  const seller = await stripe.v2.core.accounts.retrieve(account, {
    include: ["configuration.merchant", "requirements"],
  });
  const capabilities = seller.configuration?.merchant?.capabilities;
  const cardPayments = capabilities?.card_payments?.status;
  const payouts = capabilities?.stripe_balance?.payouts?.status;
  const requirement = seller.requirements?.summary?.minimum_deadline?.status;
  if (cardPayments && payouts) return { cardPayments, payouts, requirement };

  // Stripe can expose incomplete onboarding requirements only through Accounts v1.
  const legacy = await stripe.accounts.retrieve(account);
  const remaining = legacy.requirements;
  const legacyRequirement = remaining?.past_due?.length
    ? "past_due"
    : remaining?.currently_due?.length ? "currently_due" : undefined;

  return {
    cardPayments: cardPayments ?? (legacy.charges_enabled ? "active" : "restricted"),
    payouts: payouts ?? (legacy.payouts_enabled ? "active" : "restricted"),
    requirement: requirement ?? legacyRequirement,
  };
}
