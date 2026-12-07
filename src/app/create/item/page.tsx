import { cookies } from "next/headers";
import { readRememberedSeller } from "@/lib/stripe-onboarding";
import { findStripeSeller } from "@/lib/stripe-sellers";
import { ListingForm } from "./listing-form";

export default async function CreateItemPage() {
  let seller = null;
  try {
    const account = readRememberedSeller(await cookies());
    if (account) seller = await findStripeSeller("stripe_account_id", account);
  } catch {
    // The guest form also works when payment setup is unavailable.
  }

  return <ListingForm sellerEmail={seller?.email ?? ""} paymentsEnabled={seller?.charges_enabled === true} />;
}
