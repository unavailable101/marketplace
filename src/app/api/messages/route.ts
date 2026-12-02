import { saveMessage } from "@/lib/marketplace-store";
import { failure } from "@/lib/api-validation";

export async function POST(request: Request) {
  try {
    return Response.json(await saveMessage(request), {
      status: 201,
    });
  } catch (error) {
    return failure(error);
  }
}
