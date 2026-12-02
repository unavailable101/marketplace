import { Suspense } from "react";
import Link from "next/link";
import { Sidebar } from "@/components/layout/sidebar";
import { categories, slugify } from "@/lib/categories";
import { browseHref, readFilters, type BrowseParams } from "@/lib/listing-query";
import { browseListings } from "@/lib/marketplace-store";
import { ItemGrid } from "./item-grid";
import { ListingFilterForm } from "./listing-filters";

export function BrowsePage({
  params,
  category,
}: {
  params: BrowseParams;
  category?: string;
}) {
  const filters = readFilters(params);
  const results = browseListings(filters, category);
  const saved = params.view === "saved";
  const query = filters.q;
  const path = category ? "/category/" + category : "/";
  const title = saved
    ? "Saved listings"
    : query
      ? "Search results"
      : categories.find((value) => slugify(value) === category) || "Today’s picks";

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
            filters={filters}
            locations={results.then(({ locations }) => locations)}
            path={path}
            saved={saved}
          />
        </div>
        <nav className="chips" aria-label="Filter listings">
          <Link
            href={browseHref("/", filters)}
            className={!category && !saved ? "active" : ""}
            aria-current={!category && !saved ? "page" : undefined}
          >
            All items
          </Link>
          {categories.map((c) => (
            <Link
              key={c}
              className={category === slugify(c) ? "active" : ""}
              aria-current={category === slugify(c) ? "page" : undefined}
              href={browseHref("/category/" + slugify(c), filters)}
            >
              {c}
            </Link>
          ))}
          <Link
            className={saved ? "active" : ""}
            aria-current={saved ? "page" : undefined}
            href={browseHref("/", filters, true)}
          >
            Saved
          </Link>
        </nav>

        <Suspense
          key={browseHref(path, filters, saved)}
          fallback={<ListingSkeleton />}
        >
          <ListingResults results={results} saved={saved} />
        </Suspense>
      </main>
    </div>
  );
}

async function ListingResults({
  results,
  saved,
}: {
  results: ReturnType<typeof browseListings>;
  saved: boolean;
}) {
  const { items } = await results;
  return <ItemGrid items={items} saved={saved} />;
}

function ListingSkeleton() {
  return (
    <div role="status">
      <span className="sr-only">Loading listings…</span>
      <div className="item-grid listing-skeleton" aria-hidden="true">
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index}>
            <div className="picture" />
            <div className="skeleton-caption">
              <i />
              <i />
              <i />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
