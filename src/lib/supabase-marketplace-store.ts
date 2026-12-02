import "server-only";

import { FunctionsHttpError } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { createClient } from "../../utils/supabase/server";
import {
  InvalidInput,
  limitBody,
  listingBodyLimit,
  listingIdPattern,
  listingPhotoBucket,
  messageBodyLimit,
  photoFile,
} from "@/lib/api-validation";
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

async function write<T>(body: Blob, contentType: string, signal: AbortSignal) {
  const db = await client();
  const { data, error } = await db.functions.invoke<T>("marketplace-write", {
    body,
    headers: { "Content-Type": contentType },
    signal,
  });
  if (error instanceof FunctionsHttpError) {
    const response: Response = error.context;
    if ([400, 404, 413, 415].includes(response.status)) {
      const result = await response.json().catch(() => null);
      if (typeof result?.error === "string") {
        throw new InvalidInput(result.error, response.status);
      }
    }
    throw new Error(`Supabase marketplace-write failed (${response.status}).`);
  }
  if (error || data === null) throw new Error("Supabase marketplace-write failed.");
  return data;
}

export async function createListing(request: Request) {
  const contentType = request.headers.get("content-type") ?? "";
  if (contentType.split(";", 1)[0].trim().toLowerCase() !== "multipart/form-data") {
    throw new InvalidInput("Send the listing as a multipart form.");
  }
  const body = await limitBody(request, listingBodyLimit).blob();
  return write<Listing>(body, contentType, request.signal);
}

export async function getPhoto(name: string) {
  const file = photoFile(name);
  if (!file) return null;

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
    type: file.type,
  };
}

export async function saveMessage(request: Request) {
  const body = await limitBody(request, messageBodyLimit).blob();
  return write<{ id: string }>(body, "application/json", request.signal);
}
