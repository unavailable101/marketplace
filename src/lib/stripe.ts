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
  if (seller.livemode) throw new Error("Stripe returned a live account.");
  if (seller.closed) {
    return { cardPayments: "restricted", payouts: "restricted", closed: true,
      needsAction: false, needsDocuments: false, underReview: false };
  }

  const capabilities = seller.configuration?.merchant?.capabilities;
  const cardPayments = capabilities?.card_payments?.status;
  const payouts = capabilities?.stripe_balance?.payouts?.status;
  const entries = seller.requirements?.entries ?? [];
  const due = entries.filter((entry) =>
    entry.awaiting_action_from === "user" &&
    (entry.minimum_deadline.status === "currently_due" || entry.minimum_deadline.status === "past_due"),
  );
  const legacy = !cardPayments || !payouts ? await stripe.accounts.retrieve(account) : null;
  const remaining = legacy?.requirements;
  const legacyDue = [...(remaining?.past_due ?? []), ...(remaining?.currently_due ?? [])];
  const summary = seller.requirements?.summary?.minimum_deadline?.status;
  const details = [
    ...(capabilities?.card_payments?.status_details ?? []),
    ...(capabilities?.stripe_balance?.payouts?.status_details ?? []),
  ];
  const needsDocuments = [
    ...legacyDue,
    ...due.flatMap((entry) => [entry.description, ...entry.errors.map((error) => error.code)]),
  ].some((value) => /document/i.test(value));

  return {
    cardPayments: cardPayments ?? (legacy?.charges_enabled ? "active" : "restricted"),
    payouts: payouts ?? (legacy?.payouts_enabled ? "active" : "restricted"),
    closed: false,
    needsAction: due.length > 0 || legacyDue.length > 0 ||
      (!entries.length && (summary === "past_due" || summary === "currently_due")),
    needsDocuments,
    underReview: entries.some((entry) => entry.awaiting_action_from === "stripe") ||
      Boolean(remaining?.pending_verification?.length) ||
      remaining?.disabled_reason === "requirements.pending_verification" ||
      details.some((detail) => detail.code === "requirements_pending_verification"),
  };
}
