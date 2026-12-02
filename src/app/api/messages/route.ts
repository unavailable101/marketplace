import { getListing, saveMessage } from "@/lib/marketplace-store";
import { failure, InvalidInput, readMessageRequest } from "@/lib/api-validation";

export async function POST(request: Request) {
  try {
    const { listing_id, buyer_email, message } = await readMessageRequest(request);
    const listing = await getListing(listing_id);
    if (!listing) throw new InvalidInput("Listing not found.", 404);
    return Response.json(await saveMessage(listing, buyer_email, message), {
      status: 201,
    });
  } catch (error) {
    return failure(error);
  }
}
