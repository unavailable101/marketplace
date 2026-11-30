import { getListing, saveMessage } from "@/lib/marketplace-store";
import { email, failure, InvalidInput, required } from "@/lib/api-validation";

export async function POST(request: Request) {
  try {
    const data = await request.json().catch(() => {
      throw new InvalidInput("Send a valid message.");
    });
    const id = required(data?.listing_id, "listing ID", 255);
    const buyer = email(data?.buyer_email);
    const message = required(data?.message, "message", 5000);
    const listing = await getListing(id);
    if (!listing) throw new InvalidInput("Listing not found.", 404);
    return Response.json(await saveMessage(listing, buyer, message), {
      status: 201,
    });
  } catch (error) {
    return failure(error);
  }
}
