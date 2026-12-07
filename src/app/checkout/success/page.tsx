import Link from "next/link";
import { CircleCheck, Clock3 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getListing } from "@/lib/marketplace-store";
import { readCheckoutConfirmation } from "@/lib/stripe-checkout";
import { ConfirmationRefresh } from "./confirmation-refresh";
import "../../create/selling.css";

const currency = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

export default async function CheckoutSuccess({
  searchParams,
}: {
  searchParams: Promise<{ session_id?: string }>;
}) {
  const { session_id } = await searchParams;
  const order = await readCheckoutConfirmation(session_id).catch(() => undefined);
  const listing = order?.paid ? await getListing(order.listingId).catch(() => null) : null;

  return (
    <main className="sell-shell max-w-[560px]">
      <h1>{order?.paid ? "Payment confirmed" : order ? "Confirming payment" : "Payment status unavailable"}</h1>
      <section className="sell-panel grid gap-5" aria-label="Order status">
        {order?.paid ? (
          <>
            <p className="flex items-start gap-2 text-sm text-emerald-800" role="status">
              <CircleCheck size={20} className="shrink-0" aria-hidden="true" />
              Your payment went through. This listing is now sold.
            </p>
            <dl className="grid gap-2 border-y border-slate-200 py-4 text-sm">
              {listing && <div className="flex justify-between gap-3"><dt>Item</dt><dd className="text-right font-medium">{listing.title}</dd></div>}
              <div className="flex justify-between gap-3"><dt>Total paid</dt><dd className="font-semibold">{currency.format(order.amount / 100)}</dd></div>
              <div className="grid gap-1 sm:flex sm:justify-between sm:gap-3">
                <dt className="text-slate-600">Order reference</dt><dd className="break-all text-slate-700">{order.orderId}</dd>
              </div>
            </dl>
          </>
        ) : order ? (
          <p className="flex items-start gap-2 text-sm text-slate-700" role="status">
            <Clock3 size={20} className="shrink-0" aria-hidden="true" />
            We’re checking for Stripe’s confirmation. This page refreshes automatically for a short time.
          </p>
        ) : (
          <p className="text-sm text-slate-700">We couldn’t find a payment confirmation. You can return to the marketplace to browse listings.</p>
        )}
        <div className="flex flex-wrap gap-3">
          {order && !order.paid && <ConfirmationRefresh />}
          <Button asChild><Link href="/">Continue browsing</Link></Button>
          {order?.paid && <Button asChild variant="outline"><Link href={`/item/${order.listingId}`}>View sold listing</Link></Button>}
        </div>
      </section>
    </main>
  );
}
