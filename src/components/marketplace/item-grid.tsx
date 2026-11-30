"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Bookmark, MapPin, SearchX } from "lucide-react";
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
  query = "",
  saved = false,
}: {
  items: Listing[];
  category?: string;
  query?: string;
  saved?: boolean;
}) {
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
  const shown = items.filter(
    (item) =>
      (!category || category === item.category) &&
      (!saved || marks.includes(item.id)) &&
      (!query ||
        (item.title + " " + item.description)
          .toLowerCase()
          .includes(query.toLowerCase())),
  );
  const title = saved
    ? "Saved listings"
    : query
      ? "Search results"
      : categories.find((v) => slugify(v) === category) || "Today’s picks";
  return (
    <div className="market-shell">
      <Sidebar category={category} saved={saved} />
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
          <span className="geo">
            <MapPin size={16} />
            Palo Alto, CA
          </span>
        </div>
        <nav className="chips" aria-label="Filter listings">
          <Link href="/" className={!category && !saved ? "active" : ""}>
            All items
          </Link>
          {categories.map((c) => (
            <Link
              key={c}
              className={category === slugify(c) ? "active" : ""}
              href={"/category/" + slugify(c)}
            >
              {c}
            </Link>
          ))}
          <Link className={saved ? "active" : ""} href="/?view=saved">
            Saved
          </Link>
        </nav>
        {shown.length ? (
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
            <h2>{saved ? "No saved listings yet" : "No matching listings"}</h2>
            <p>
              {saved
                ? "Use the bookmark on an item to save it here."
                : "Try another category or search term."}
            </p>
            <Link href="/">Browse all listings</Link>
          </div>
        )}
      </main>
    </div>
  );
}
