import type { Listing } from "./types";

export type BrowseParams = Record<string, string | string[] | undefined>;
export const sortLabels = {
  newest: "Newest first",
  title: "Title A–Z",
  price_asc: "Price: low to high",
  price_desc: "Price: high to low",
};

export function readFilters(params: BrowseParams) {
  function field(name: string) {
    const value = params[name];
    return typeof value === "string" ? value.trim() : "";
  }
  function price(name: string) {
    const value = field(name);
    return /^\d{1,8}(\.\d{1,2})?$/.test(value) ? value : "";
  }
  const sort = field("sort");
  return {
    q: field("q"),
    location: field("location"),
    minPrice: price("minPrice"),
    maxPrice: price("maxPrice"),
    hideSold: field("hideSold") === "1" ? "1" : "",
    sort: Object.hasOwn(sortLabels, sort)
      ? (sort as keyof typeof sortLabels)
      : ("newest" as const),
  };
}

export type ListingFilters = ReturnType<typeof readFilters>;

export function listingResults(
  rows: Listing[],
  filters: ListingFilters,
  category?: string,
) {
  const names = new Map<string, string>();
  for (const row of rows) {
    const label = row.location.trim();
    if (label) names.set(label.toLowerCase(), label);
  }
  return {
    items: filterListings(rows, filters, category),
    locations: [...names.values()].sort((a, b) => a.localeCompare(b)),
  };
}

export function browseHref(
  path: string,
  filters: ListingFilters,
  saved = false,
) {
  const params = new URLSearchParams();
  for (const [name, value] of Object.entries(filters)) {
    if (value && !(name === "sort" && value === "newest"))
      params.set(name, value);
  }
  if (saved) params.set("view", "saved");
  return params.size ? path + "?" + params.toString() : path;
}

export function filterListings(
  rows: Listing[],
  filters: ListingFilters,
  category?: string,
) {
  const query = filters.q.toLowerCase();
  const location = filters.location.toLowerCase();
  const matches = rows.filter(
    (row) =>
      (!category || row.category === category) &&
      (!filters.hideSold || row.status !== "sold") &&
      (!location || row.location.trim().toLowerCase() === location) &&
      (!filters.minPrice || row.price >= Number(filters.minPrice)) &&
      (!filters.maxPrice || row.price <= Number(filters.maxPrice)) &&
      (!query ||
        [row.title, row.description, row.category, row.location]
          .join(" ")
          .toLowerCase()
          .includes(query)),
  );
  return matches.sort((a, b) => {
    const availability = Number(a.status === "sold") - Number(b.status === "sold");
    if (availability) return availability;
    let order = 0;
    if (filters.sort === "title")
      order = a.title.localeCompare(b.title, "en", { sensitivity: "base" });
    if (filters.sort === "price_asc") order = a.price - b.price;
    if (filters.sort === "price_desc") order = b.price - a.price;
    return (
      order ||
      Date.parse(b.created_at) - Date.parse(a.created_at) ||
      a.id.localeCompare(b.id)
    );
  });
}
