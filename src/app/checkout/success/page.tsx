import Link from "next/link";
import Image from "next/image";
import { ArrowRight, CircleCheck, Clock3, Package } from "lucide-react";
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

  if (order?.paid) {
    return (
      <main className="sell-shell max-w-[640px]">
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white" aria-labelledby="payment-title">
          <header className="grid justify-items-center gap-3 border-b border-emerald-200 bg-emerald-50 px-5 py-8 text-center sm:px-8 sm:py-10">
            <span className="grid size-12 place-items-center rounded-full bg-emerald-100 text-emerald-800">
              <CircleCheck size={27} strokeWidth={1.75} aria-hidden="true" />
            </span>
            <h1 id="payment-title" style={{ margin: 0 }}>Payment confirmed</h1>
            <p className="text-sm text-emerald-900" role="status">Your payment went through. This listing is now sold.</p>
          </header>
          <div className="grid gap-5 p-5 sm:p-8">
            <div className="flex items-center gap-4">
              <div className="relative grid size-16 shrink-0 place-items-center overflow-hidden rounded-lg bg-slate-100 text-slate-600 sm:size-20">
                {listing?.image_url
                  ? <Image src={listing.image_url} alt="" fill unoptimized sizes="80px" className="object-cover" />
                  : <Package size={24} aria-hidden="true" />}
              </div>
              <h2 className="min-w-0">{listing?.title ?? "Marketplace purchase"}</h2>
            </div>
            <dl className="grid gap-3 rounded-lg bg-slate-50 p-4 text-sm">
              <div className="flex items-center justify-between gap-3">
                <dt className="font-medium text-slate-700">Total paid</dt>
                <dd className="text-xl font-semibold tabular-nums">{currency.format(order.amount / 100)}</dd>
              </div>
              <div className="grid gap-1 border-t border-slate-200 pt-3 sm:flex sm:justify-between sm:gap-3">
                <dt className="shrink-0 text-slate-600">Order reference</dt>
                <dd className="break-all text-slate-700 sm:text-right">{order.orderId}</dd>
              </div>
            </dl>
            <div className="grid gap-2 sm:flex sm:flex-wrap">
              <Button asChild><Link href="/">Continue browsing <ArrowRight size={16} aria-hidden="true" /></Link></Button>
              {listing && <Button asChild variant="outline"><Link href={`/item/${order.listingId}`}>View sold listing</Link></Button>}
            </div>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="sell-shell max-w-[560px]">
      <h1>{order ? "Confirming payment" : "Payment status unavailable"}</h1>
      <section className="sell-panel grid gap-5" aria-label="Order status">
        {order ? (
          <p className="flex items-start gap-2 text-sm text-slate-700" role="status">
            <Clock3 size={20} className="shrink-0" aria-hidden="true" />
            We’re checking for Stripe’s confirmation. This page refreshes automatically for a short time.
          </p>
        ) : (
          <p className="text-sm text-slate-700">We couldn’t find a payment confirmation. You can return to the marketplace to browse listings.</p>
        )}
        <div className="flex flex-wrap gap-3">
          {order && <ConfirmationRefresh />}
          <Button asChild><Link href="/">Continue browsing</Link></Button>
        </div>
      </section>
    </main>
  );
}
