import { cookies } from "next/headers";
import Link from "next/link";
import { ArrowLeft, CircleAlert, CircleCheck, Clock3, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { onboardingCookie, readOnboardingState, readRememberedSeller } from "@/lib/stripe-onboarding";
import { syncStripeSellerStatus } from "@/lib/stripe-sellers";
import { StatusRefresh } from "./status-refresh";
import "./connect.css";
import "../create/selling.css";

const errors = {
  config: "The app is missing a valid Stripe sandbox key. Check the server settings.",
  email: "Enter a valid email address.",
  expired: "Your setup session expired. Enter the email on your listings to check again.",
  seller: "This seller’s Stripe account is unavailable in the current sandbox. Check that you’re using the same sandbox you started in.",
  stripe: "Stripe setup is temporarily unavailable. Try again in a moment.",
};

type SellerStatus = NonNullable<Awaited<ReturnType<typeof syncStripeSellerStatus>>>;
type SearchParams = Promise<{ returned?: string; error?: string; switch?: string }>;

function sellerMessage(status: SellerStatus) {
  if (status.closed) {
    return {
      title: "This Stripe account is closed",
      detail: "Payments are disabled. Open your Stripe Dashboard to view the account.",
    };
  }
  if (status.needsDocuments) {
    return {
      title: "Stripe needs documents from you",
      detail: "In your Stripe Dashboard, switch to the sandbox you used for setup and select the account for the listing email below. Open the verification request and upload the requested files in Stripe, then refresh here.",
    };
  }
  if (status.needsAction) {
    return {
      title: "Stripe needs more information",
      detail: "Open your Stripe Dashboard and select this connected account to see what’s missing. After you complete the requested steps in Stripe, come back here and refresh your status.",
    };
  }
  if (status.cardPayments === "active" && status.payouts === "active") {
    return {
      title: "Your Stripe account is ready",
      detail: "You can accept payments on eligible listings with this email. Use your Stripe Dashboard to see payments and payouts.",
    };
  }
  if (status.underReview) {
    return {
      title: "Stripe is reviewing your information",
      detail: "No action needed right now. You can leave this page and check back whenever you’re ready.",
    };
  }
  if (status.cardPayments === "active") {
    return {
      title: "Card payments are enabled",
      detail: "Bank payouts aren’t enabled yet. Open your Stripe Dashboard to see what Stripe needs.",
    };
  }
  if (status.cardPayments === "pending") {
    return {
      title: "Card payments aren’t enabled yet",
      detail: "Open your Stripe Dashboard to see whether there are any steps left. If Stripe asks for more information, submit it there and refresh your status here.",
    };
  }
  return {
    title: "Stripe has restricted card payments",
    detail: "Open your Stripe Dashboard and select this connected account to see why. Stripe may ask you to verify your details or submit documents there.",
  };
}

function capabilityLabel(status: string) {
  if (status === "active") return "Enabled";
  if (status === "pending") return "Pending";
  if (status === "restricted" || status === "rejected") return "Restricted";
  return "Unavailable";
}

export default async function ConnectPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  let error = params.error && Object.hasOwn(errors, params.error)
    ? errors[params.error as keyof typeof errors]
    : undefined;
  let stripeStatus: SellerStatus | null = null;
  let statusUnavailable = false;

  let canReopenSetup = false;
  if (params.switch !== "1" && !error) {
    try {
      const values = await cookies();
      const account = readRememberedSeller(values);
      if (account) {
        stripeStatus = await syncStripeSellerStatus(account);
        canReopenSetup = readOnboardingState(values.get(onboardingCookie)?.value) === account;
      }
      if (!stripeStatus && params.returned === "1") error = errors.expired;
    } catch {
      statusUnavailable = true;
      console.error("[Stripe Connect] Could not refresh seller readiness.");
    }
  }

  const message = stripeStatus && sellerMessage(stripeStatus);
  const ready = stripeStatus?.cardPayments === "active" && stripeStatus.payouts === "active" &&
    !stripeStatus.needsAction;
  const reviewing = stripeStatus?.underReview && !stripeStatus.needsAction && !stripeStatus.closed && !ready;
  const StatusIcon = ready ? CircleCheck : reviewing ? Clock3 : CircleAlert;
  const checkedAt = stripeStatus ? new Date().toISOString() : undefined;

  return (
    <main className={stripeStatus ? "sell-shell connect-shell" : "sell-shell max-w-[560px]"}>
      <Link className="sell-back" href="/">
        <ArrowLeft size={16} aria-hidden="true" /> Marketplace
      </Link>
      <h1>{stripeStatus ? "Stripe payments" : "Connect with Stripe"}</h1>
      {stripeStatus && message ? (
        <section className="sell-panel connect-status" aria-labelledby="stripe-status">
          <div className="connect-summary">
            <span className={ready ? "connect-status-icon is-ready" : "connect-status-icon"}>
              <StatusIcon size={24} aria-hidden="true" />
            </span>
            <div className="grid gap-2">
              <h2 id="stripe-status">{message.title}</h2>
              <p className="text-sm leading-relaxed text-slate-700">{message.detail}</p>
              {canReopenSetup && stripeStatus.needsAction && stripeStatus.cardPayments !== "active" && (
                <a href="/api/stripe/connect" className="w-fit text-sm font-medium text-blue-800 underline underline-offset-4">
                  Reopen Stripe setup
                </a>
              )}
            </div>
          </div>
          <dl className="connect-details text-sm">
            <div>
              <dt className="text-slate-600">Listing email</dt>
              <dd className="break-all font-medium">{stripeStatus.email}</dd>
            </div>
            <div>
              <dt className="text-slate-600">Card payments</dt>
              <dd className={stripeStatus.cardPayments === "active" ? "font-medium text-emerald-800" : "font-medium"}>
                {capabilityLabel(stripeStatus.cardPayments)}
              </dd>
            </div>
            <div>
              <dt className="text-slate-600">Bank payouts</dt>
              <dd className={stripeStatus.payouts === "active" ? "font-medium text-emerald-800" : "font-medium"}>
                {capabilityLabel(stripeStatus.payouts)}
              </dd>
            </div>
          </dl>
          <div className="connect-actions">
            <StatusRefresh checkedAt={checkedAt} />
            <Button asChild variant="outline">
              <a href="https://dashboard.stripe.com/" target="_blank" rel="noopener noreferrer">
                Open Stripe Dashboard <ExternalLink aria-hidden="true" />
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            </Button>
          </div>
        </section>
      ) : statusUnavailable ? (
        <section className="sell-panel grid gap-4" aria-labelledby="stripe-status">
          <h2 id="stripe-status">We couldn’t refresh your Stripe status</h2>
          <p className="text-sm text-slate-600">Your Stripe account is still linked. Try refreshing again in a moment.</p>
          <StatusRefresh variant="default" />
        </section>
      ) : (
        <form className="sell-panel sell-form" action="/api/stripe/connect" method="post">
          <p className="text-sm text-slate-600">Use the email on your marketplace listings. You’ll finish payment setup on Stripe.</p>
          {error && <p className="sell-error" role="alert">{error}</p>}
          <label htmlFor="seller-email">
            Listing email
            <input id="seller-email" type="email" name="email" autoComplete="email" required maxLength={255} />
          </label>
          <div className="flex flex-wrap items-center gap-3">
            <Button className="w-fit" type="submit">Connect with Stripe</Button>
            {params.switch === "1" && <Link href="/connect" className="text-sm font-medium text-blue-800 underline underline-offset-4">Back to status</Link>}
          </div>
        </form>
      )}
      {stripeStatus && (
        <Link href="/connect?switch=1" className="mt-4 inline-block text-sm font-medium text-blue-800 underline underline-offset-4">
          Use a different email
        </Link>
      )}
    </main>
  );
}
