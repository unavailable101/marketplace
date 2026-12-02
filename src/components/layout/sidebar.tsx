import Link from "next/link";
import {
  Store,
  Bookmark,
  Smartphone,
  Armchair,
  CarFront,
  Lamp,
  Shirt,
  Bike,
  Palette,
  BookOpen,
  Flower2,
  Shapes,
} from "lucide-react";
import { categories, slugify } from "@/lib/categories";
import { browseHref, type ListingFilters } from "@/lib/listing-query";
const icons = [
  Smartphone,
  Armchair,
  CarFront,
  Lamp,
  Shirt,
  Bike,
  Palette,
  BookOpen,
  Flower2,
  Shapes,
];
export function Sidebar({
  category,
  saved,
  filters,
}: {
  category?: string;
  saved: boolean;
  filters: ListingFilters;
}) {
  return (
    <aside className="sidebar">
      <h2>Marketplace</h2>
      <nav aria-label="Marketplace navigation">
        <Link
          href={browseHref("/", filters)}
          className={!category && !saved ? "selected" : ""}
        >
          <Store />
          Browse all
        </Link>
        <Link
          href={browseHref("/", filters, true)}
          className={saved ? "selected" : ""}
        >
          <Bookmark />
          Saved listings
        </Link>
        <hr />
        <h3>Categories</h3>
        {categories.map((label, i) => {
          const Icon = icons[i],
            slug = slugify(label);
          return (
            <Link
              key={slug}
              href={browseHref("/category/" + slug, filters)}
              className={category === slug ? "selected" : ""}
            >
              <Icon />
              {label}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}
