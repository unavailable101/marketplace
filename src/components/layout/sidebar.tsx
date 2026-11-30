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
}: {
  category?: string;
  saved: boolean;
}) {
  return (
    <aside className="sidebar">
      <h2>Marketplace</h2>
      <nav aria-label="Marketplace navigation">
        <Link href="/" className={!category && !saved ? "selected" : ""}>
          <Store />
          Browse all
        </Link>
        <Link href="/?view=saved" className={saved ? "selected" : ""}>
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
              href={"/category/" + slug}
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
