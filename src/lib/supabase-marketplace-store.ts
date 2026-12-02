import "server-only";

import { FunctionsHttpError } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { createClient } from "../../utils/supabase/server";
import {
  InvalidInput,
  listingIdPattern,
  listingPhotoBucket,
  photoTypes,
  type ListingPhoto,
} from "../../supabase/functions/_shared/marketplace-input";
import { listingResults, type ListingFilters } from "./listing-query";
import type { Listing } from "./types";

type ListingRow = Pick<Listing, keyof Listing>;

type Database = {
  public: {
    Tables: {
      listings: {
        Row: ListingRow;
        Insert: never;
        Update: never;
        Relationships: [];
      };
    };
    Views: Record<never, never>;
    Functions: Record<never, never>;
  };
};

const listingColumns =
  "id,title,description,price,category,seller_email,image_url,location,created_at,updated_at";
const pageSize = 500;

async function client() {
  return createClient<Database>(await cookies());
}

export async function browseListings(filters: ListingFilters, category?: string) {
  const db = await client();
  const rows: Listing[] = [];
  let cursor: string | undefined;
  do {
    let query = db.from("listings").select(listingColumns).order("id").limit(pageSize);
    if (cursor) query = query.gt("id", cursor);
    const { data, error, status } = await query;
    if (error) throw new Error(`Supabase listing browse failed (${status}).`);
    rows.push(...data);
    cursor = data.at(-1)?.id;
  } while (cursor);

  return listingResults(rows, filters, category);
}

export async function getListing(id: string): Promise<Listing | null> {
  if (!listingIdPattern.test(id)) return null;
  const db = await client();
  const { data, error, status } = await db
    .from("listings")
    .select(listingColumns)
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(`Supabase listing lookup failed (${status}).`);
  return data;
}

async function write<T>(body: FormData | { listing_id: string; buyer_email: string; message: string }) {
  const db = await client();
  const { data, error } = await db.functions.invoke<T>("marketplace-write", { body });
  if (error instanceof FunctionsHttpError) {
    const response: Response = error.context;
    if (response.status === 404) {
      const result = await response.json().catch(() => null);
      if (result?.error === "Listing not found.") {
        throw new InvalidInput("Listing not found.", 404);
      }
    }
    throw new Error(`Supabase marketplace-write failed (${response.status}).`);
  }
  if (error || data === null) throw new Error("Supabase marketplace-write failed.");
  return data;
}

type ListingInput = Omit<Listing, "id" | "created_at" | "updated_at" | "image_url">;

export async function createListing(input: ListingInput, photo: ListingPhoto) {
  const form = new FormData();
  for (const [name, value] of Object.entries(input)) {
    form.set(name, String(value));
  }
  const type = photoTypes[photo.extension];
  form.set("photo", new Blob([photo.bytes], { type }), `listing.${photo.extension}`);
  return write<Listing>(form);
}

export async function getPhoto(name: string) {
  const [id, extension, ...extra] = name.split(".");
  if (!listingIdPattern.test(id) || extra.length || !Object.hasOwn(photoTypes, extension)) {
    return null;
  }

  const db = await client();
  const { data } = db.storage.from(listingPhotoBucket).getPublicUrl(name);
  const response = await fetch(data.publicUrl);
  if (!response.ok) {
    const error = await response.json().catch(() => null);
    if (error?.code === "NoSuchKey" || error?.message === "Object not found") {
      return null;
    }
    throw new Error(`Supabase photo download failed (${response.status}).`);
  }
  return {
    data: Buffer.from(await response.arrayBuffer()),
    type: photoTypes[extension as keyof typeof photoTypes],
  };
}

export async function saveMessage(listing: Listing, buyer_email: string, message: string) {
  return write<{ id: string }>({ listing_id: listing.id, buyer_email, message });
}
