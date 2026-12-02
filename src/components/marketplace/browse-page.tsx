import { ItemGrid } from "./item-grid";
import { browseListings } from "@/lib/marketplace-store";
import { readFilters, type BrowseParams } from "@/lib/listing-query";

export async function BrowsePage({
  params,
  category,
}: {
  params: BrowseParams;
  category?: string;
}) {
  const filters = readFilters(params);
  const results = await browseListings(filters, category);
  return (
    <ItemGrid
      {...results}
      category={category}
      filters={filters}
      saved={params.view === "saved"}
    />
  );
}
