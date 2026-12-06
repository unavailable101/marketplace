import { cookies } from "next/headers";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { onboardingCookie, readOnboardingState } from "@/lib/stripe-onboarding";
import { getSellerStripeStatus } from "@/lib/stripe";
import { findStripeSeller } from "@/lib/stripe-sellers";
import "../create/selling.css";

const errors = {
  config: "The app is missing a valid Stripe sandbox key. Check the server settings.",
  email: "Enter a valid email address.",
  expired: "Your Stripe link expired. Enter your email to start again.",
  seller: "The Stripe account linked to this email is unavailable in the current sandbox. Try a different test seller email.",
  stripe: "Stripe setup is temporarily unavailable. Try again in a moment.",
};

function pendingMessage(status: Awaited<ReturnType<typeof getSellerStripeStatus>> | null) {
  if (!status) return "Couldn’t check Stripe’s status. Try again in a moment.";
  if (status.requirement === "past_due" || status.requirement === "currently_due") {
    return "Stripe still needs information to finish your setup. Continue in Stripe to complete the required steps.";
  }
  if (status.cardPayments === "active") {
    return "Stripe has enabled card payments. The marketplace is waiting for Stripe’s confirmation notification.";
  }
  if (status.cardPayments === "restricted") {
    return "Stripe has restricted card payments. Continue in Stripe to see what needs attention.";
  }
  return "Stripe is reviewing your payment setup. Check your status again later.";
}

type SearchParams = Promise<{ returned?: string; error?: string }>;

export default async function ConnectPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  let error = params.error && Object.hasOwn(errors, params.error)
    ? errors[params.error as keyof typeof errors]
    : undefined;
  let seller = null;
  let stripeStatus: Awaited<ReturnType<typeof getSellerStripeStatus>> | null = null;

  if (params.returned === "1") {
    try {
      const account = readOnboardingState((await cookies()).get(onboardingCookie)?.value);
      if (account) seller = await findStripeSeller("stripe_account_id", account);
      if (seller) stripeStatus = await getSellerStripeStatus(seller.stripe_account_id);
      else error = errors.expired;
    } catch {
      error = errors.stripe;
    }
  }

  return (
    <main className="sell-shell max-w-[560px]">
      <Link className="sell-back" href="/">
        <ArrowLeft size={16} aria-hidden="true" /> Marketplace
      </Link>
      <h1>Connect with Stripe</h1>
      {seller?.charges_enabled && stripeStatus?.cardPayments === "active" ? (
        <div className="sell-panel grid gap-3" role="status">
          <p className="font-semibold">Stripe is connected. Your seller account can accept payments.</p>
          {stripeStatus.payouts !== "active" && (
            <p className="text-sm text-slate-600">Stripe hasn’t enabled payouts yet. Check your Stripe Dashboard for any remaining steps.</p>
          )}
        </div>
      ) : seller ? (
        <section className="sell-panel grid gap-4">
          <p role="status">{pendingMessage(stripeStatus)}</p>
          <div className="flex flex-wrap gap-3">
            <Button asChild><a href="/api/stripe/connect">Continue in Stripe</a></Button>
            <Button asChild variant="outline"><a href="/connect?returned=1">Check status</a></Button>
          </div>
        </section>
      ) : (
        <form className="sell-panel sell-form" action="/api/stripe/connect" method="post">
          <p className="text-sm text-slate-600">Use the email on your marketplace listings. You’ll finish payment setup on Stripe.</p>
          {error && <p className="sell-error" role="alert">{error}</p>}
          <label htmlFor="seller-email">
            Listing email
            <input id="seller-email" type="email" name="email" autoComplete="email" required maxLength={255} />
          </label>
          <Button className="w-fit" type="submit">Connect with Stripe</Button>
        </form>
      )}
    </main>
  );
}
