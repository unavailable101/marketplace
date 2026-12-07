import { NextResponse } from "next/server";
import { getListing } from "@/lib/marketplace-store";
import { cancelStripeCheckout, openStripeCheckout } from "@/lib/stripe-checkout";
import { marketplaceOrigin } from "@/lib/stripe-onboarding";
import Stripe from "stripe";

export const runtime = "nodejs";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const origin = marketplaceOrigin();
  if (request.headers.get("origin") !== origin) {
    return new Response("Invalid request origin.", { status: 403 });
  }

  const { id } = await params;
  const item = await getListing(id);
  if (!item) return new Response("Listing not found.", { status: 404 });

  let destination: string;
  try {
    const result = await openStripeCheckout(item);
    destination = result.url ?? `${origin}/item/${item.id}?checkout=${result.error}`;
  } catch (error) {
    const details = error instanceof Stripe.errors.StripeError ? {
      code: error.code, status: error.statusCode, requestId: error.requestId,
    } : undefined;
    console.error("[Stripe Checkout] Could not open Checkout.", details);
    destination = `${origin}/item/${item.id}?checkout=error`;
  }

  return NextResponse.redirect(destination, { status: 303, headers: { "Cache-Control": "no-store" } });
}

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const origin = marketplaceOrigin();
  const reservation = new URL(request.url).searchParams.get("cancel");
  if (!reservation) return new Response("Checkout reservation not found.", { status: 404 });

  const itemUrl = new URL(`/item/${encodeURIComponent(id)}`, origin);
  try {
    await cancelStripeCheckout(id, reservation);
    itemUrl.searchParams.set("checkout", "cancelled");
  } catch {
    itemUrl.searchParams.set("checkout", "error");
  }
  return NextResponse.redirect(itemUrl, { status: 303, headers: { "Cache-Control": "no-store" } });
}
