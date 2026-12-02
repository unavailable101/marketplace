import { BrowsePage } from "@/components/marketplace/browse-page";
import type { BrowseParams } from "@/lib/listing-query";
export const dynamic = "force-dynamic";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<BrowseParams>;
}) {
  return <BrowsePage params={await searchParams} />;
}
