import { getPhoto } from "@/lib/marketplace-store";
import { failure } from "@/lib/api-validation";

export async function GET(
  _: Request,
  context: { params: Promise<{ name: string }> },
) {
  try {
    const photo = await getPhoto((await context.params).name);
    if (!photo) return new Response(null, { status: 404 });
    return new Response(new Uint8Array(photo.data), {
      headers: {
        "Content-Type": photo.type,
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    return failure(error);
  }
}
