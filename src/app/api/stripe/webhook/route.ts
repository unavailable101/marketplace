import { getStripe } from "@/lib/stripe";
import { recordPaidCheckout } from "@/lib/stripe-checkout";
import { syncStripeSellerStatus } from "@/lib/stripe-sellers";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const signature = request.headers.get("stripe-signature");
  if (!signature) return new Response("Missing Stripe signature.", { status: 400 });

  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret?.startsWith("whsec_")) {
    return new Response("Stripe webhook is unavailable.", { status: 503 });
  }

  let stripe;
  try {
    stripe = getStripe();
  } catch {
    return new Response("Stripe webhook is unavailable.", { status: 503 });
  }

  let event;
  try {
    event = stripe.webhooks.constructEvent(await request.text(), signature, secret);
  } catch {
    return new Response("Invalid Stripe signature.", { status: 400 });
  }

  if (event.livemode || !event.account) return Response.json({ received: true });

  try {
    if (event.type === "checkout.session.completed") {
      await recordPaidCheckout(event.data.object, event.account);
      return Response.json({ received: true });
    }
    if (event.type !== "account.updated" || event.data.object.id !== event.account) {
      return Response.json({ received: true });
    }
    await syncStripeSellerStatus(event.account, stripe);
    return Response.json({ received: true });
  } catch {
    return new Response("Could not process Stripe event.", { status: 503 });
  }
}
