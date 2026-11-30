import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, CircleCheck, Mail, MapPin } from "lucide-react";
import { getListing } from "@/lib/marketplace-store";
import { categories, slugify } from "@/lib/categories";
import MessageForm from "./message-form";
import "../../create/selling.css";

export const dynamic = "force-dynamic";

export default async function ItemPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ published?: string }>;
}) {
  const { id } = await params;
  const item = await getListing(id);
  if (!item) notFound();
  const published = (await searchParams).published === "1";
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
          <MessageForm listingId={id} />
        </article>
      </div>
    </main>
  );
}
