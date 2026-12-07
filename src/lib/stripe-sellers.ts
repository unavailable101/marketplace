import "server-only";

import { createClient } from "@supabase/supabase-js";
import { getSellerStripeStatus } from "@/lib/stripe";

export function stripeDatabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key?.startsWith("sb_secret_")) {
    throw new Error("Stripe seller storage requires SUPABASE_SECRET_KEY.");
  }

  return createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

function sellers() {
  return stripeDatabase().from("sellers");
}

const sellerColumns = "email,stripe_account_id,charges_enabled";

export async function findStripeSeller(column: "email" | "stripe_account_id", value: string) {
  const { data, error } = await sellers().select(sellerColumns).eq(column, value).maybeSingle();
  if (error) throw new Error("Could not read the Stripe seller.");
  return data;
}

export async function saveStripeSeller(email: string, account: string) {
  const { error } = await sellers().upsert(
    { email, stripe_account_id: account },
    { onConflict: "email", ignoreDuplicates: true },
  );
  if (error) throw new Error("Could not save the Stripe seller.");

  const seller = await findStripeSeller("email", email);
  if (!seller) throw new Error("Could not read the saved Stripe seller.");
  return seller;
}

async function setStripeChargesEnabled(account: string, enabled: boolean) {
  const { error } = await sellers().update({ charges_enabled: enabled }).eq("stripe_account_id", account);
  if (error) throw new Error("Could not save Stripe payment readiness.");
}

export async function syncStripeSellerStatus(account: string, stripe?: Parameters<typeof getSellerStripeStatus>[1]) {
  const seller = await findStripeSeller("stripe_account_id", account);
  if (!seller) return null;

  const status = await getSellerStripeStatus(account, stripe);
  const enabled = status.cardPayments === "active";
  if (enabled !== seller.charges_enabled) await setStripeChargesEnabled(account, enabled);
  return { email: seller.email, ...status };
}
