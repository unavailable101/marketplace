"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Bookmark, MapPin, SearchX } from "lucide-react";
import type { Listing } from "@/lib/types";
const fmt = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});
export function ItemGrid({ items, saved }: { items: Listing[]; saved: boolean }) {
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
  const shown = saved ? items.filter((item) => marks.includes(item.id)) : items;
  return shown.length ? (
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
              <div className="item-price-row">
                <strong>{fmt.format(item.price)}</strong>
                <span className={item.status === "sold" ? "item-status sold" : "item-status"}>
                  {item.status === "sold" ? "Sold" : "Available"}
                </span>
              </div>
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
  );
}
