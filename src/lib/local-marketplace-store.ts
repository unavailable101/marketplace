import { listingResults, type ListingFilters } from "./listing-query";
import {
  InvalidInput,
  listingIdPattern,
  photoFile,
  readListingRequest,
  readMessageRequest,
} from "@/lib/api-validation";
import { randomUUID } from "node:crypto";
import {
  mkdir,
  readFile,
  readdir,
  rename,
  rm,
  writeFile,
} from "node:fs/promises";
import path from "node:path";
import { seed } from "./seed";
import type { BuyerMessage, Listing } from "./types";

const root =
  process.env.MARKETPLACE_DATA_DIR ||
  path.join(process.cwd(), ".marketplace-data");
const listings = path.join(root, "listings");
const messages = path.join(root, "messages");

function missing(error: unknown) {
  return (error as NodeJS.ErrnoException)?.code === "ENOENT";
}

export async function getListing(id: string): Promise<Listing | null> {
  const example = seed.find((row) => row.id === id);
  if (example) return example;
  if (!listingIdPattern.test(id)) return null;
  try {
    return JSON.parse(
      await readFile(path.join(listings, id, "listing.json"), "utf8"),
    );
  } catch (error) {
    if (missing(error)) return null;
    throw error;
  }
}

async function readListings() {
  let ids: string[] = [];
  try {
    ids = await readdir(listings);
  } catch (error) {
    if (!missing(error)) throw error;
  }
  const rows = await Promise.all(
    ids.filter((id) => listingIdPattern.test(id)).map(getListing),
  );
  return [...rows.filter((row): row is Listing => row !== null), ...seed];
}

export async function browseListings(
  filters: ListingFilters,
  category?: string,
) {
  return listingResults(await readListings(), filters, category);
}

export async function createListing(request: Request) {
  const { input, photo } = await readListingRequest(request);
  const id = randomUUID();
  const now = new Date().toISOString();
  const row: Listing = {
    ...input,
    id,
    created_at: now,
    updated_at: now,
    image_url: `/api/photos/${id}.${photo.extension}`,
  };
  await mkdir(listings, { recursive: true });
  const staging = path.join(listings, `.pending-${id}`);
  await mkdir(staging);
  try {
    await writeFile(
      path.join(staging, "photo." + photo.extension),
      photo.bytes,
    );
    await writeFile(path.join(staging, "listing.json"), JSON.stringify(row));
    await rename(staging, path.join(listings, id));
  } finally {
    await rm(staging, { recursive: true, force: true });
  }
  return row;
}

export async function getPhoto(name: string) {
  const file = photoFile(name);
  if (!file) return null;
  try {
    const data = await readFile(path.join(listings, file.id, "photo." + file.extension));
    return { data, type: file.type };
  } catch (error) {
    if (missing(error)) return null;
    throw error;
  }
}

export async function saveMessage(request: Request) {
  const { listing_id, buyer_email, message } = await readMessageRequest(request);
  const listing = await getListing(listing_id);
  if (!listing) throw new InvalidInput("Listing not found.", 404);

  await mkdir(messages, { recursive: true });
  const id = randomUUID();
  const record: BuyerMessage = {
    id,
    listing_id: listing.id,
    seller_email: listing.seller_email,
    buyer_email,
    message,
    created_at: new Date().toISOString(),
  };
  const staging = path.join(messages, `.pending-${id}`);
  try {
    await writeFile(staging, JSON.stringify(record), {
      flag: "wx",
      mode: 0o600,
    });
    await rename(staging, path.join(messages, id + ".json"));
  } finally {
    await rm(staging, { force: true });
  }
  return { id };
}
