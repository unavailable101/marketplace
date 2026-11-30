import { ItemGrid } from "@/components/marketplace/item-grid";
import { listListings } from "@/lib/marketplace-store";
export const dynamic = "force-dynamic";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; view?: string }>;
}) {
  const params = await searchParams;
  return (
    <ItemGrid
      items={await listListings()}
      query={typeof params.q === "string" ? params.q.trim() : ""}
      saved={params.view === "saved"}
    />
  );
}
