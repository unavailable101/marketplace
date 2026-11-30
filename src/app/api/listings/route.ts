import { categories, slugify } from "@/lib/categories";
import { createListing, listListings } from "@/lib/marketplace-store";
import {
  email,
  failure,
  InvalidInput,
  maxPhotoSize,
  photoInput,
  required,
} from "@/lib/api-validation";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const params = new URL(request.url).searchParams;
    const category = params.get("category")?.trim().toLowerCase();
    const query = params.get("q")?.trim().toLowerCase();
    const listings = await listListings();
    return Response.json(
      listings.filter(
        (row) =>
          (!category || row.category.toLowerCase() === category) &&
          (!query ||
            [row.title, row.description, row.category, row.location]
              .join(" ")
              .toLowerCase()
              .includes(query)),
      ),
    );
  } catch (error) {
    return failure(error);
  }
}

export async function POST(request: Request) {
  try {
    if (Number(request.headers.get("content-length")) > maxPhotoSize + 65536)
      throw new InvalidInput("Choose a photo under 5 MB.", 413);
    const form = await request.formData().catch(() => {
      throw new InvalidInput("Send the listing as a multipart form.");
    });
    const price = required(form.get("price"), "price", 12);
    if (!/^\d{1,8}(?:\.\d{1,2})?$/.test(price))
      throw new InvalidInput(
        "Enter a price between 0 and 99,999,999.99 with up to two decimal places.",
      );
    const category = required(form.get("category"), "category", 100);
    if (!categories.some((label) => slugify(label) === category))
      throw new InvalidInput("Choose a marketplace category.");
    const listing = await createListing(
      {
        title: required(form.get("title"), "title", 255),
        description: required(form.get("description"), "description", 10000),
        price: Number(price),
        category,
        seller_email: email(form.get("seller_email")),
        location: required(
          form.get("location") || "Palo Alto, CA",
          "location",
          255,
        ),
      },
      await photoInput(form.get("photo")),
    );
    return Response.json(listing, { status: 201 });
  } catch (error) {
    return failure(error);
  }
}
