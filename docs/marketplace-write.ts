import { withSupabase } from "npm:@supabase/server@1.10.0";
import type { SupabaseClient } from "npm:@supabase/supabase-js@2.120.0";

const categories = [
  "Electronics",
  "Furniture",
  "Vehicles",
  "Home goods",
  "Clothing",
  "Sports & outdoors",
  "Hobbies",
  "Books",
  "Garden",
  "Other",
];

const slugify = (value: string) =>
  value.toLowerCase().replace(/\s*&\s*/g, "-").replace(/\s+/g, "-");

const listingIdPattern = /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i;
const listingPhotoBucket = "listing-images";
const maxPhotoSize = 5 * 1024 * 1024;
const photoTypes = { jpg: "image/jpeg", png: "image/png", webp: "image/webp" };

const listingBodyLimit = {
  bytes: maxPhotoSize + 65536,
  message: "Choose a photo under 5 MB.",
};
const messageBodyLimit = { bytes: 65536, message: "Message is too large." };

type ListingPhoto = {
  bytes: Uint8Array<ArrayBuffer>;
  extension: keyof typeof photoTypes;
};

class InvalidInput extends Error {
  constructor(message: string, readonly status = 400) {
    super(message);
  }
}

function photoFile(name: string) {
  const [id, extension, ...extra] = name.split(".");
  if (!listingIdPattern.test(id) || extra.length || !Object.hasOwn(photoTypes, extension)) {
    return null;
  }
  return { id, extension, type: photoTypes[extension as keyof typeof photoTypes] };
}

function limitBody(request: Request, limit: { bytes: number; message: string }) {
  if (Number(request.headers.get("content-length")) > limit.bytes) {
    throw new InvalidInput(limit.message, 413);
  }

  let bytes = 0;
  const stream = request.body?.pipeThrough(
    new TransformStream<Uint8Array, Uint8Array>({
      transform(chunk, controller) {
        bytes += chunk.byteLength;
        if (bytes > limit.bytes) throw new InvalidInput(limit.message, 413);
        controller.enqueue(chunk);
      },
    }),
  );
  return new Response(stream, { headers: request.headers });
}

function required(value: unknown, label: string, max: number) {
  if (typeof value !== "string" || !value.trim() || value.trim().length > max) {
    throw new InvalidInput(`Enter a ${label} of 1–${max} characters.`);
  }
  return value.trim();
}

function email(value: unknown) {
  const address = required(value, "contact email", 255);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) {
    throw new InvalidInput("Enter a valid email address.");
  }
  return address;
}

function failure(error: unknown) {
  if (error instanceof InvalidInput) {
    return Response.json({ error: error.message }, { status: error.status });
  }
  console.error("Marketplace request failed", error);
  return Response.json(
    { error: "The marketplace is temporarily unavailable. Please try again." },
    { status: 500 },
  );
}

async function photoInput(value: FormDataEntryValue | null): Promise<ListingPhoto> {
  if (!value || typeof value === "string" || !value.size) {
    throw new InvalidInput("Choose a listing photo.");
  }
  if (value.size > maxPhotoSize) {
    throw new InvalidInput(listingBodyLimit.message, 413);
  }
  const bytes = new Uint8Array(await value.arrayBuffer());
  const matches = (signature: number[], offset = 0) =>
    signature.every((byte, index) => bytes[index + offset] === byte);
  if (matches([255, 216, 255])) return { bytes, extension: "jpg" };
  if (matches([137, 80, 78, 71, 13, 10, 26, 10])) return { bytes, extension: "png" };
  if (matches([82, 73, 70, 70]) && matches([87, 69, 66, 80], 8)) {
    return { bytes, extension: "webp" };
  }
  throw new InvalidInput("Choose a JPEG, PNG, or WebP photo.");
}

async function readListingRequest(request: Request) {
  const form = await limitBody(request, listingBodyLimit).formData().catch((error: unknown) => {
    if (error instanceof InvalidInput) throw error;
    throw new InvalidInput("Send the listing as a multipart form.");
  });
  const price = required(form.get("price"), "price", 12);
  if (!/^\d{1,8}(?:\.\d{1,2})?$/.test(price)) {
    throw new InvalidInput(
      "Enter a price between 0 and 99,999,999.99 with up to two decimal places.",
    );
  }
  const category = required(form.get("category"), "category", 100);
  if (!categories.some((label) => slugify(label) === category)) {
    throw new InvalidInput("Choose a marketplace category.");
  }
  const input = {
    title: required(form.get("title"), "title", 255),
    description: required(form.get("description"), "description", 10000),
    price: Number(price),
    category,
    seller_email: email(form.get("seller_email")),
    location: required(form.get("location") || "Palo Alto, CA", "location", 255),
  };
  return { input, photo: await photoInput(form.get("photo")) };
}

async function readMessageRequest(request: Request) {
  const data = await limitBody(request, messageBodyLimit).json().catch((error: unknown) => {
    if (error instanceof InvalidInput) throw error;
    throw new InvalidInput("Send a valid message.");
  });
  return {
    listing_id: required(data?.listing_id, "listing ID", 255),
    buyer_email: email(data?.buyer_email),
    message: required(data?.message, "message", 5000),
  };
}

async function publish(request: Request, db: SupabaseClient) {
  const { input, photo } = await readListingRequest(request);
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const name = `${id}.${photo.extension}`;
  const storage = db.storage.from(listingPhotoBucket);
  const { error: uploadError } = await storage.upload(name, photo.bytes, {
    contentType: photoTypes[photo.extension],
    upsert: false,
  });
  if (uploadError) throw new Error(`Photo upload failed for ${id}.`);

  const row = {
    ...input,
    id,
    image_url: storage.getPublicUrl(name).data.publicUrl,
    created_at: now,
    updated_at: now,
  };
  const { error, status } = await db.from("listings").insert(row);
  if (!error) return Response.json(row, { status: 201 });

  const saved = await db.from("listings").select("id").eq("id", id).maybeSingle();
  if (saved.data) return Response.json(row, { status: 201 });

  // A request may still commit after a gateway or transport error.
  if (!saved.error && [400, 401, 403, 404, 409, 422].includes(status)) {
    const { error: cleanupError } = await storage.remove([name]);
    if (cleanupError) console.error(`Photo cleanup failed for ${id}.`);
  }
  throw new Error(`Listing insert failed for ${id} (${status}).`);
}

async function saveMessage(request: Request, db: SupabaseClient) {
  const { listing_id, buyer_email, message } = await readMessageRequest(request);
  if (!listingIdPattern.test(listing_id)) throw new InvalidInput("Listing not found.", 404);
  const listing = await db
    .from("listings")
    .select("seller_email")
    .eq("id", listing_id)
    .maybeSingle();
  if (listing.error) throw new Error(`Listing lookup failed (${listing.status}).`);
  if (!listing.data) throw new InvalidInput("Listing not found.", 404);

  const id = crypto.randomUUID();
  const { error, status } = await db.from("messages").insert({
    id,
    listing_id,
    buyer_email,
    seller_email: listing.data.seller_email,
    message,
    created_at: new Date().toISOString(),
  });
  if (error?.code === "23503") throw new InvalidInput("Listing not found.", 404);
  if (error) throw new Error(`Message insert failed (${status}).`);
  return Response.json({ id }, { status: 201 });
}

export default {
  fetch: withSupabase({ auth: "publishable:*" }, async (request, { supabaseAdmin }) => {
    if (request.method !== "POST") {
      return new Response(null, { status: 405, headers: { Allow: "POST" } });
    }

    try {
      const type = request.headers.get("content-type")?.split(";", 1)[0].trim().toLowerCase();
      if (type === "multipart/form-data") return await publish(request, supabaseAdmin);
      if (type === "application/json") return await saveMessage(request, supabaseAdmin);
      throw new InvalidInput("Send a listing or message.", 415);
    } catch (error) {
      return failure(error);
    }
  }),
};
