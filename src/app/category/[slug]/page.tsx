import { notFound } from "next/navigation";
import { ItemGrid } from "@/components/marketplace/item-grid";
import { listListings } from "@/lib/marketplace-store";
import { categories, slugify } from "@/lib/categories";
export const dynamic = "force-dynamic";
export default async function Page({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  if (!categories.some((c) => slugify(c) === slug)) notFound();
  return <ItemGrid items={await listListings()} category={slug} />;
}
