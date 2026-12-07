import { cookies } from "next/headers";
import Link from "next/link";
import { ArrowLeft, CircleAlert, CircleCheck, Clock3, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { onboardingCookie, readOnboardingState, readRememberedSeller } from "@/lib/stripe-onboarding";
import { syncStripeSellerStatus } from "@/lib/stripe-sellers";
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
      detail: "Open your Stripe Dashboard and select this connected account to see which files Stripe needs. After you upload them in Stripe, come back here and refresh your status.",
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
      detail: "You can leave this page while Stripe reviews your account. Check your Stripe Dashboard for updates or come back here and refresh your status.",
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
  const StatusIcon = ready ? CircleCheck : stripeStatus?.underReview ? Clock3 : CircleAlert;

  return (
    <main className="sell-shell max-w-[560px]">
      <Link className="sell-back" href="/">
        <ArrowLeft size={16} aria-hidden="true" /> Marketplace
      </Link>
      <h1>Connect with Stripe</h1>
      {stripeStatus && message ? (
        <section className="sell-panel grid gap-5" aria-labelledby="stripe-status">
          <div className="grid gap-2">
            <h2 id="stripe-status" className="flex items-start gap-2">
              <StatusIcon size={20} className={ready ? "mt-0.5 shrink-0 text-emerald-700" : "mt-0.5 shrink-0 text-slate-600"} aria-hidden="true" />
              {message.title}
            </h2>
            <p className="text-sm text-slate-600">{message.detail}</p>
          </div>
          <dl className="grid gap-2 border-y border-slate-200 py-4 text-sm">
            <div className="grid grid-cols-[1fr_auto] gap-3">
              <dt className="text-slate-600">Listing email</dt>
              <dd className="min-w-0 max-w-[min(15rem,48vw)] break-all text-right font-medium">{stripeStatus.email}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-slate-600">Card payments</dt>
              <dd className="font-medium">{capabilityLabel(stripeStatus.cardPayments)}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-slate-600">Bank payouts</dt>
              <dd className="font-medium">{capabilityLabel(stripeStatus.payouts)}</dd>
            </div>
          </dl>
          <div className="flex flex-wrap gap-3">
            {ready && <Button asChild><Link href="/create/item">Create a listing</Link></Button>}
            <Button asChild variant={ready ? "outline" : "default"}>
              <a href="https://dashboard.stripe.com/" target="_blank" rel="noopener noreferrer">
                Open Stripe Dashboard <ExternalLink aria-hidden="true" />
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            </Button>
            {!ready && <Button asChild variant="outline"><a href="/connect?returned=1">Refresh status</a></Button>}
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-2 text-sm font-medium text-blue-800">
            {canReopenSetup && stripeStatus.needsAction && stripeStatus.cardPayments !== "active" && (
              <a href="/api/stripe/connect" className="underline underline-offset-4">Reopen Stripe setup</a>
            )}
            {ready && <a href="/connect?returned=1" className="underline underline-offset-4">Refresh status</a>}
            <Link href="/connect?switch=1" className="underline underline-offset-4">Use a different email</Link>
          </div>
        </section>
      ) : statusUnavailable ? (
        <section className="sell-panel grid gap-4" aria-labelledby="stripe-status">
          <h2 id="stripe-status">We couldn’t refresh your Stripe status</h2>
          <p className="text-sm text-slate-600">Your Stripe account is still linked. Try refreshing again in a moment.</p>
          <Button asChild className="w-fit"><a href="/connect?returned=1">Refresh status</a></Button>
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
    </main>
  );
}
