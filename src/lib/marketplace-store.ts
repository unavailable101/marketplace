import { filterListings, type ListingFilters } from "./listing-query";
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
const uuid = /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i;

function missing(error: unknown) {
  return (error as NodeJS.ErrnoException)?.code === "ENOENT";
}

export async function getListing(id: string): Promise<Listing | null> {
  const example = seed.find((row) => row.id === id);
  if (example) return example;
  if (!uuid.test(id)) return null;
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
    ids.filter((id) => uuid.test(id)).map(getListing),
  );
  return [...rows.filter((row): row is Listing => row !== null), ...seed];
}

export async function browseListings(
  filters: ListingFilters,
  category?: string,
) {
  const rows = await readListings();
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

type ListingInput = Omit<
  Listing,
  "id" | "created_at" | "updated_at" | "image_url"
>;

export async function createListing(
  input: ListingInput,
  photo: { extension: string; bytes: Buffer },
) {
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
  const [id, extension, ...extra] = name.split(".");
  if (
    !uuid.test(id) ||
    extra.length ||
    !["jpg", "png", "webp"].includes(extension)
  )
    return null;
  try {
    const data = await readFile(path.join(listings, id, "photo." + extension));
    return {
      data,
      type: extension === "jpg" ? "image/jpeg" : "image/" + extension,
    };
  } catch (error) {
    if (missing(error)) return null;
    throw error;
  }
}

export async function saveMessage(
  listing: Listing,
  buyer_email: string,
  message: string,
) {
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
