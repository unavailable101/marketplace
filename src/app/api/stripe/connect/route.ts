import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import Stripe from "stripe";
import { InvalidInput, limitBody } from "@/lib/api-validation";
import {
  createOnboardingLink,
  createOnboardingState,
  createRememberedSellerState,
  getOrCreateStripeSeller,
  marketplaceOrigin,
  onboardingCookie,
  onboardingMaxAge,
  readOnboardingState,
  rememberedSellerCookie,
  rememberedSellerMaxAge,
  StripeSellerUnavailable,
} from "@/lib/stripe-onboarding";
import { findStripeSeller } from "@/lib/stripe-sellers";
import { stripeTestSecret } from "@/lib/stripe";

export const runtime = "nodejs";

function logOnboardingFailure(action: string, error: unknown) {
  const details = error instanceof Stripe.errors.StripeError
    ? { type: error.type, code: error.code, status: error.statusCode, requestId: error.requestId }
    : { type: error instanceof Error ? error.name : "UnknownError" };
  console.error(`[Stripe Connect] Could not ${action}.`, details);
}

function connectPage(status: string) {
  return NextResponse.redirect(new URL(`/connect?${status}`, marketplaceOrigin()), 303);
}

function rememberAccount(response: NextResponse, account: string) {
  const options = {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: marketplaceOrigin().startsWith("https:"),
    path: "/",
  };
  response.cookies.set(onboardingCookie, createOnboardingState(account), {
    ...options,
    maxAge: onboardingMaxAge,
  });
  response.cookies.set(rememberedSellerCookie, createRememberedSellerState(account), {
    ...options,
    maxAge: rememberedSellerMaxAge,
  });
  response.headers.set("Cache-Control", "no-store");
  return response;
}

async function redirectToStripe(account: string) {
  return rememberAccount(NextResponse.redirect(await createOnboardingLink(account), 303), account);
}

export async function POST(request: Request) {
  if (request.headers.get("origin") !== marketplaceOrigin()) {
    return new Response("Invalid request origin.", { status: 403 });
  }

  try {
    const fields = new URLSearchParams(await limitBody(request, { bytes: 2048, message: "Onboarding form is too large." }).text());
    const email = fields.get("email")?.trim().toLowerCase();
    if (!email || email.length > 255 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return connectPage("error=email");
    }

    try {
      stripeTestSecret();
    } catch {
      console.error("[Stripe Connect] STRIPE_SECRET_KEY must contain a sandbox secret key.");
      return connectPage("error=config");
    }

    const seller = await getOrCreateStripeSeller(email);
    if (seller.charges_enabled) return rememberAccount(connectPage("returned=1"), seller.stripe_account_id);
    return await redirectToStripe(seller.stripe_account_id);
  } catch (error) {
    if (error instanceof InvalidInput) return connectPage("error=email");
    if (error instanceof StripeSellerUnavailable) return connectPage("error=seller");
    logOnboardingFailure("start seller onboarding", error);
    return connectPage("error=stripe");
  }
}

export async function GET() {
  try {
    const account = readOnboardingState((await cookies()).get(onboardingCookie)?.value);
    if (!account) return connectPage("error=expired");

    const seller = await findStripeSeller("stripe_account_id", account);
    if (!seller) return connectPage("error=expired");
    if (seller.charges_enabled) return connectPage("returned=1");
    return await redirectToStripe(account);
  } catch (error) {
    logOnboardingFailure("refresh seller onboarding", error);
    return connectPage("error=stripe");
  }
}
