import { getListing } from "@/lib/marketplace-store";
import { failure } from "@/lib/api-validation";

export async function GET(
  _: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const listing = await getListing((await context.params).id);
    return listing
      ? Response.json(listing)
      : Response.json({ error: "Listing not found." }, { status: 404 });
  } catch (error) {
    return failure(error);
  }
}
