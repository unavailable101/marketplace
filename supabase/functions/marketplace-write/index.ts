import { withSupabase } from "npm:@supabase/server@1.10.0";
import type { SupabaseClient } from "npm:@supabase/supabase-js@2.120.0";
import {
  failure,
  InvalidInput,
  listingIdPattern,
  listingPhotoBucket,
  maxPhotoSize,
  photoTypes,
  readListingRequest,
  readMessageRequest,
} from "../_shared/marketplace-input.ts";

function limitBody(request: Request, limit: number, errorMessage: string) {
  if (Number(request.headers.get("content-length")) > limit) {
    throw new InvalidInput(errorMessage, 413);
  }

  let bytes = 0;
  const stream = request.body?.pipeThrough(
    new TransformStream<Uint8Array, Uint8Array>({
      transform(chunk, controller) {
        bytes += chunk.byteLength;
        if (bytes > limit) throw new InvalidInput(errorMessage, 413);
        controller.enqueue(chunk);
      },
    }),
  );
  return new Response(stream, { headers: request.headers });
}

async function publish(request: Request, db: SupabaseClient) {
  const body = limitBody(request, maxPhotoSize + 65536, "Choose a photo under 5 MB.");
  const { input, photo } = await readListingRequest(body);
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
  const body = limitBody(request, 65536, "Message is too large.");
  const { listing_id, buyer_email, message } = await readMessageRequest(body);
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
