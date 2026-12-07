import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, CircleCheck, Mail, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { checkoutSeller } from "@/lib/stripe-checkout";
import { getListing } from "@/lib/marketplace-store";
import { categories, slugify } from "@/lib/categories";
import MessageForm from "./message-form";
import "../../create/selling.css";

export const dynamic = "force-dynamic";

const checkoutMessages = {
  cancelled: "You returned from Stripe Checkout.",
  reserved: "This item has a checkout in progress. Try again later.",
  unavailable: "Checkout is unavailable for this item. You can still message the seller.",
  error: "Couldn’t open Stripe Checkout. Try again later.",
};

export default async function ItemPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ published?: string; checkout?: string }>;
}) {
  const { id } = await params;
  const item = await getListing(id);
  if (!item) notFound();
  const query = await searchParams;
  const published = query.published === "1";
  const sold = item.status === "sold";
  const canBuy = !!(await checkoutSeller(item).catch(() => null));
  const checkoutMessage = query.checkout && Object.hasOwn(checkoutMessages, query.checkout)
    ? checkoutMessages[query.checkout as keyof typeof checkoutMessages]
    : null;
  const category =
    categories.find((c) => slugify(c) === slugify(item.category)) ||
    item.category;
  return (
    <main className="sell-shell">
      <Link href="/" className="sell-back">
        <ArrowLeft size={16} /> Browse listings
      </Link>
      {published && (
        <p className="sell-success" role="status">
          <CircleCheck size={18} /> Your listing is published.
        </p>
      )}
      <div className="sell-detail">
        <div className="sell-detail-image">
          <img src={item.image_url} alt={item.title} />
        </div>
        <article className="sell-info">
          <Link
            className="sell-category"
            href={"/category/" + slugify(category)}
          >
            {category}
          </Link>
          <h1>{item.title}</h1>
          <strong className="sell-price">
            {new Intl.NumberFormat("en-US", {
              style: "currency",
              currency: "USD",
              minimumFractionDigits: 0,
              maximumFractionDigits: 2,
            }).format(item.price)}
          </strong>
          <span className="sell-meta">
            <MapPin size={16} />
            {item.location}
          </span>
          <small className="sell-date">
            Listed{" "}
            {new Intl.DateTimeFormat("en-US", { dateStyle: "medium" }).format(
              new Date(item.created_at),
            )}
          </small>
          {sold && <p className="mt-4 w-fit rounded-full bg-slate-100 px-3 py-1 text-sm font-semibold text-slate-800">Sold</p>}
          {checkoutMessage && <p className="mt-4 text-sm text-slate-700" role="status">{checkoutMessage}</p>}
          {canBuy && (
            <form className="mt-5" action={`/api/stripe/checkout/${item.id}`} method="post">
              <Button className="w-full" type="submit" aria-describedby="checkout-description">Buy Now</Button>
              <p id="checkout-description" className="mt-2 text-sm text-slate-600">
                You’ll continue to Stripe to pay.
              </p>
            </form>
          )}
          <section>
            <h2>Description</h2>
            <p className="sell-description">{item.description}</p>
          </section>
          <section>
            <h2>Seller information</h2>
            <a className="sell-email" href={"mailto:" + item.seller_email}>
              <Mail size={16} />
              {item.seller_email}
            </a>
          </section>
          <MessageForm listingId={id} secondary={canBuy} />
        </article>
      </div>
    </main>
  );
}
