import { withSupabase } from "npm:@supabase/server@1.10.0";
import type { SupabaseClient } from "npm:@supabase/supabase-js@2.120.0";
import {
  categories,
  failure,
  InvalidInput,
  listingIdPattern,
  listingPhotoBucket,
  photoFile,
  photoTypes,
  readListingRequest,
  readMessageRequest,
  slugify,
} from "../_shared/marketplace-input.ts";
import {
  initialEmailDelivery,
  sameInquiry,
  sellerEmailConfig,
  sendSellerEmail,
} from "../_shared/seller-email.ts";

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

async function loadListingPhoto(db: SupabaseClient, listing: { id: string; image_url: string }) {
  const name = listing.image_url?.split("/").at(-1) ?? "";
  const file = photoFile(name);
  if (!file || file.id !== listing.id) return null;
  const { data, error } = await db.storage.from(listingPhotoBucket).download(name, {}, {
    signal: AbortSignal.timeout(5_000),
  });
  if (error) throw error;
  return { data: new Uint8Array(await data.arrayBuffer()), type: file.type };
}

async function saveMessage(request: Request, db: SupabaseClient) {
  const { submission_id, ...inquiry } = await readMessageRequest(request);
  if (!listingIdPattern.test(inquiry.listing_id)) throw new InvalidInput("Listing not found.", 404);
  const listing = await db
    .from("listings")
    .select("id,seller_email,title,price,category,location,description,image_url")
    .eq("id", inquiry.listing_id)
    .maybeSingle();
  if (listing.error) throw new Error(`Listing lookup failed (${listing.status}).`);
  if (!listing.data) throw new InvalidInput("Listing not found.", 404);

  const id = submission_id ?? crypto.randomUUID();
  const emailConfig = sellerEmailConfig((name) => Deno.env.get(name));
  let emailDelivery = initialEmailDelivery(emailConfig);
  const { error, status } = await db.from("messages").insert({
    ...inquiry,
    id,
    seller_email: listing.data.seller_email,
    created_at: new Date().toISOString(),
    ...(emailDelivery && { email_delivery: emailDelivery }),
  });
  if (error?.code === "23503") throw new InvalidInput("Listing not found.", 404);
  if (error?.code === "23505") {
    const saved = await db.from("messages").select("*").eq("id", id).maybeSingle();
    if (saved.error) throw new Error(`Message lookup failed (${saved.status}).`);
    if (!saved.data || !sameInquiry(saved.data, inquiry)) {
      throw new InvalidInput("This submission ID is already in use.", 409);
    }
    return Response.json({ id, email_delivery: saved.data.email_delivery ?? null }, { status: 201 });
  }
  if (error) throw new Error(`Message insert failed (${status}).`);
  if (emailDelivery === "sending") {
    const item = listing.data;
    emailDelivery = await sendSellerEmail(emailConfig, {
      id,
      buyerEmail: inquiry.buyer_email,
      sellerEmail: item.seller_email,
      message: inquiry.message,
      listing: {
        title: item.title,
        price: item.price,
        category: categories.find((label) => slugify(label) === slugify(item.category)) ?? item.category,
        location: item.location,
        description: item.description,
      },
      loadPhoto: () => loadListingPhoto(db, item),
    });
    const updated = await db.from("messages").update({ email_delivery: emailDelivery }).eq("id", id);
    if (updated.error) console.error(`Email delivery status update failed for inquiry ${id}.`);
  }
  return Response.json({ id, email_delivery: emailDelivery }, { status: 201 });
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
