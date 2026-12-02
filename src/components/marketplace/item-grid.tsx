"use client";
import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { Bookmark, MapPin, SearchX } from "lucide-react";
import { ListingFilterForm } from "./listing-filters";
import { browseHref, type ListingFilters } from "@/lib/listing-query";
import { Sidebar } from "@/components/layout/sidebar";
import { categories, slugify } from "@/lib/categories";
import type { Listing } from "@/lib/types";
const fmt = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});
export function ItemGrid({
  items,
  category,
  filters,
  locations,
  saved = false,
}: {
  items: Listing[];
  category?: string;
  filters: ListingFilters;
  locations: string[];
  saved?: boolean;
}) {
  const router = useRouter();
  const [updating, startTransition] = useTransition();
  function navigateFilters(href: string) {
    startTransition(() => router.push(href, { scroll: false }));
  }
  const [marks, setMarks] = useState<string[]>([]);
  useEffect(() => {
    try {
      const data = JSON.parse(
        localStorage.getItem("marketplace-saved") || "[]",
      );
      if (Array.isArray(data)) setMarks(data);
    } catch {}
  }, []);
  function toggle(id: string) {
    const next = marks.includes(id)
      ? marks.filter((v) => v !== id)
      : [...marks, id];
    setMarks(next);
    try {
      localStorage.setItem("marketplace-saved", JSON.stringify(next));
    } catch {}
  }
  const query = filters.q;
  const path = category ? "/category/" + category : "/";
  const shown = saved ? items.filter((item) => marks.includes(item.id)) : items;
  const title = saved
    ? "Saved listings"
    : query
      ? "Search results"
      : categories.find((v) => slugify(v) === category) || "Today’s picks";
  return (
    <div className="market-shell">
      <Sidebar filters={filters} category={category} saved={saved} />
      <main className="catalog">
        <div className="heading">
          <div>
            <h1>{title}</h1>
            <p>
              {query
                ? "Results for “" + query + "”"
                : saved
                  ? "Items you’ve bookmarked on this device."
                  : "Discover items for sale in your community."}
            </p>
          </div>
          <ListingFilterForm
            onNavigate={navigateFilters}
            filters={filters}
            locations={locations}
            path={path}
            saved={saved}
          />
        </div>
        <nav className="chips" aria-label="Filter listings">
          <Link
            href={browseHref("/", filters)}
            className={!category && !saved ? "active" : ""}
          >
            All items
          </Link>
          {categories.map((c) => (
            <Link
              key={c}
              className={category === slugify(c) ? "active" : ""}
              href={browseHref("/category/" + slugify(c), filters)}
            >
              {c}
            </Link>
          ))}
          <Link
            className={saved ? "active" : ""}
            href={browseHref("/", filters, true)}
          >
            Saved
          </Link>
        </nav>

        {updating ? (
          <div role="status">
            <span className="sr-only">Updating listings…</span>
            <div className="item-grid listing-skeleton" aria-hidden="true">
              {Array.from(
                { length: Math.min(shown.length || 4, 10) },
                (_, index) => (
                  <div key={index}>
                    <div className="picture" />
                    <div className="skeleton-caption">
                      <i />
                      <i />
                      <i />
                    </div>
                  </div>
                ),
              )}
            </div>
          </div>
        ) : shown.length ? (
          <div className="item-grid">
            {shown.map((item, i) => (
              <article key={item.id} className="item">
                <Link href={"/item/" + item.id}>
                  <div className="picture">
                    <Image
                      src={item.image_url}
                      alt={item.title}
                      fill
                      unoptimized
                      sizes="(max-width:640px) 48vw, 25vw"
                      priority={i < 4}
                    />
                  </div>
                  <div className="item-info">
                    <strong>{fmt.format(item.price)}</strong>
                    <h2>{item.title}</h2>
                    <p>
                      <MapPin size={13} />
                      {item.location}
                    </p>
                  </div>
                </Link>
                <button
                  type="button"
                  className="save"
                  aria-label={
                    (marks.includes(item.id) ? "Unsave " : "Save ") + item.title
                  }
                  aria-pressed={marks.includes(item.id)}
                  onClick={() => toggle(item.id)}
                >
                  <Bookmark
                    size={17}
                    fill={marks.includes(item.id) ? "currentColor" : "none"}
                  />
                </button>
              </article>
            ))}
          </div>
        ) : (
          <div className="empty">
            <SearchX />
            <h2>
              {saved && !marks.length
                ? "No saved listings yet"
                : "No matching listings"}
            </h2>
            <p>
              {saved && !marks.length
                ? "Use the bookmark on an item to save it here."
                : "Try another location, price range, category, or search term."}
            </p>
            <Link href="/">Browse all listings</Link>
          </div>
        )}
      </main>
    </div>
  );
}
