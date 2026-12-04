export const categories = [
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

export const slugify = (value: string) =>
  value.toLowerCase().replace(/\s*&\s*/g, "-").replace(/\s+/g, "-");

export const listingIdPattern = /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i;
export const listingPhotoBucket = "listing-images";
const maxPhotoSize = 5 * 1024 * 1024;
export const photoTypes = { jpg: "image/jpeg", png: "image/png", webp: "image/webp" };

export const listingBodyLimit = {
  bytes: maxPhotoSize + 65536,
  message: "Choose a photo under 5 MB.",
};
export const messageBodyLimit = { bytes: 65536, message: "Message is too large." };

type ListingPhoto = {
  bytes: Uint8Array<ArrayBuffer>;
  extension: keyof typeof photoTypes;
};

export class InvalidInput extends Error {
  constructor(message: string, readonly status = 400) {
    super(message);
  }
}

export function photoFile(name: string) {
  const [id, extension, ...extra] = name.split(".");
  if (!listingIdPattern.test(id) || extra.length || !Object.hasOwn(photoTypes, extension)) {
    return null;
  }
  return { id, extension, type: photoTypes[extension as keyof typeof photoTypes] };
}

export function limitBody(request: Request, limit: { bytes: number; message: string }) {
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

export function failure(error: unknown) {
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

export async function readListingRequest(request: Request) {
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

export async function readMessageRequest(request: Request) {
  const data = await limitBody(request, messageBodyLimit).json().catch((error: unknown) => {
    if (error instanceof InvalidInput) throw error;
    throw new InvalidInput("Send a valid message.");
  });
  const submissionId = data?.submission_id;
  if (submissionId !== undefined &&
    (typeof submissionId !== "string" || !listingIdPattern.test(submissionId))) {
    throw new InvalidInput("Send a valid submission ID.");
  }
  return {
    submission_id: typeof submissionId === "string" ? submissionId.toLowerCase() : undefined,
    listing_id: required(data?.listing_id, "listing ID", 255),
    buyer_email: email(data?.buyer_email),
    message: required(data?.message, "message", 5000),
  };
}
