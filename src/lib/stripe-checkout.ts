import "server-only";

import Stripe from "stripe";
import { listingIdPattern } from "@/lib/api-validation";
import { getStripe, getSellerStripeStatus } from "@/lib/stripe";
import { marketplaceOrigin } from "@/lib/stripe-onboarding";
import { findStripeSeller, stripeDatabase } from "@/lib/stripe-sellers";
import type { Listing } from "@/lib/types";
import { checkoutAmount, platformFeeCents } from "@/lib/marketplace-pricing";

const reservationsTable = "stripe_checkout_reservations";
const sessionPattern = /^cs_test_[A-Za-z0-9]{1,180}$/;

export async function checkoutSeller(item: Listing) {
  if (item.status !== "available" || checkoutAmount(item.price) === null) return null;

  const seller = await findStripeSeller("email", item.seller_email.trim().toLowerCase());
  if (!seller?.charges_enabled) return null;

  const status = await getSellerStripeStatus(seller.stripe_account_id);
  return status.cardPayments === "active" ? seller : null;
}

async function releaseCheckout(id: string) {
  const { error } = await stripeDatabase().from(reservationsTable).delete().eq("id", id);
  if (error) throw new Error("Could not release checkout reservation.");
}

export async function openStripeCheckout(item: Listing) {
  const seller = await checkoutSeller(item);
  const amount = checkoutAmount(item.price);
  if (!seller || amount === null) return { error: "unavailable" } as const;

  const stripe = getStripe();
  const stripeAccount = seller.stripe_account_id;
  const db = stripeDatabase();
  const { data: previous, error: lookupError } = await db.from(reservationsTable)
    .select("id,expires_at,stripe_session_id,stripe_account_id").eq("listing_id", item.id).maybeSingle();
  if (lookupError) throw new Error("Could not read checkout reservation.");

  if (previous) {
    if (Date.parse(previous.expires_at) > Date.now()) return { error: "reserved" } as const;
    if (previous.stripe_session_id) {
      const session = await stripe.checkout.sessions.retrieve(previous.stripe_session_id, {}, {
        stripeAccount: previous.stripe_account_id,
      });
      if (session.status !== "expired") return { error: "reserved" } as const;
    }
    await releaseCheckout(previous.id);
  }

  const fee = platformFeeCents(amount);
  const expiresAt = Math.floor(Date.now() / 1000) + 35 * 60;
  const { data: reservation, error: reserveError } = await db.from(reservationsTable).insert({
    listing_id: item.id,
    stripe_account_id: stripeAccount,
    amount_cents: amount,
    fee_cents: fee,
    expires_at: new Date(expiresAt * 1000).toISOString(),
  }).select("id").single();
  if (reserveError?.code === "23505") return { error: "reserved" } as const;
  if (reserveError) throw new Error("Could not reserve listing.");

  const origin = marketplaceOrigin();
  const photo = URL.canParse(item.image_url) ? new URL(item.image_url) : null;
  const description = Array.from(item.description.trim());
  const product: Stripe.Checkout.SessionCreateParams.LineItem.PriceData.ProductData = {
    name: item.title,
  };
  if (description.length) {
    product.description = description.length > 500
      ? description.slice(0, 499).join("").trimEnd() + "…"
      : description.join("");
  }
  if (photo?.protocol === "https:" && !photo.username && !photo.password) {
    product.images = [photo.href];
  }

  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    allowed_payment_method_types: ["card"],
    adaptive_pricing: { enabled: false },
    integration_identifier: "marketplace-buy-now-jkvrypdm",
    line_items: [{
      price_data: { currency: "usd", product_data: product, unit_amount: amount },
      quantity: 1,
    }],
    payment_intent_data: { application_fee_amount: fee },
    metadata: { listing_id: item.id, reservation_id: reservation.id },
    expires_at: expiresAt,
    success_url: `${origin}/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${origin}/api/stripe/checkout/${item.id}?cancel=${reservation.id}`,
  }, { stripeAccount, idempotencyKey: reservation.id }).catch(async (error: unknown) => {
    if (error instanceof Stripe.errors.StripeInvalidRequestError) {
      await releaseCheckout(reservation.id);
    }
    throw error;
  });

  const { data: bound, error: bindError } = await db.from(reservationsTable)
    .update({ stripe_session_id: session.id }).eq("id", reservation.id).select("id").maybeSingle();
  if (bindError || !bound || !session.url || !sessionPattern.test(session.id)) {
    throw new Error("Could not attach Stripe Checkout to the listing.");
  }

  return { url: session.url } as const;
}

export async function cancelStripeCheckout(listingId: string, reservationId: string) {
  if (!listingIdPattern.test(listingId) || !listingIdPattern.test(reservationId)) return;

  const { data, error } = await stripeDatabase().from(reservationsTable)
    .select("stripe_session_id,stripe_account_id")
    .eq("listing_id", listingId).eq("id", reservationId).maybeSingle();
  if (error) throw new Error("Could not read checkout reservation.");
  if (!data?.stripe_session_id) return;

  const stripe = getStripe();
  const options = { stripeAccount: data.stripe_account_id };
  const session = await stripe.checkout.sessions.retrieve(data.stripe_session_id, {}, options);
  if (session.status === "complete") return;
  if (session.status === "open") {
    const expired = await stripe.checkout.sessions.expire(session.id, {}, options);
    if (expired.status !== "expired") return;
  } else if (session.status !== "expired") {
    return;
  }
  await releaseCheckout(reservationId);
}

export async function recordPaidCheckout(session: Stripe.Checkout.Session, account: string) {
  const listing = session.metadata?.listing_id;
  const reservation = session.metadata?.reservation_id;
  if (session.livemode || !sessionPattern.test(session.id) || session.payment_status !== "paid" || session.mode !== "payment" ||
      session.currency !== "usd" || !session.amount_total || !listing || !reservation ||
      !listingIdPattern.test(listing) || !listingIdPattern.test(reservation)) {
    return;
  }
  const { error } = await stripeDatabase().rpc("complete_stripe_checkout", {
    reservation_id: reservation,
    checkout_id: session.id,
    connected_account: account,
    purchased_listing: listing,
    paid_cents: session.amount_total,
  });
  if (error) throw new Error("Could not record Stripe payment.");
}

export async function readCheckoutConfirmation(session: unknown) {
  if (typeof session !== "string" || !sessionPattern.test(session)) return null;

  const db = stripeDatabase();
  const { data: order, error } = await db.from("orders").select("id,listing_id,amount_cents")
    .eq("stripe_session_id", session).eq("status", "paid").maybeSingle();
  if (error) throw new Error("Could not read payment confirmation.");
  if (order) return {
    paid: true, orderId: order.id as string, listingId: order.listing_id as string, amount: Number(order.amount_cents),
  } as const;

  const { data: reservation, error: lookupError } = await db.from(reservationsTable)
    .select("listing_id").eq("stripe_session_id", session).maybeSingle();
  if (lookupError) throw new Error("Could not read checkout reservation.");
  return reservation ? { paid: false, listingId: reservation.listing_id } as const : null;
}
