import { readFilters } from "@/lib/listing-query";
import { createListing, browseListings } from "@/lib/marketplace-store";
import { failure, readListingRequest } from "@/lib/api-validation";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const params = new URL(request.url).searchParams;
    const category = params.get("category")?.trim().toLowerCase();
    const filters = readFilters(Object.fromEntries(params));
    const { items } = await browseListings(filters, category);
    return Response.json(items);
  } catch (error) {
    return failure(error);
  }
}

export async function POST(request: Request) {
  try {
    const { input, photo } = await readListingRequest(request);
    const listing = await createListing(input, photo);
    return Response.json(listing, { status: 201 });
  } catch (error) {
    return failure(error);
  }
}
