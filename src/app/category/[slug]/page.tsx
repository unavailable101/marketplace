import { notFound } from "next/navigation";
import { BrowsePage } from "@/components/marketplace/browse-page";
import { categories, slugify } from "@/lib/categories";
import type { BrowseParams } from "@/lib/listing-query";
export const dynamic = "force-dynamic";
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<BrowseParams>;
}) {
  const { slug } = await params;
  if (!categories.some((c) => slugify(c) === slug)) notFound();
  return <BrowsePage params={await searchParams} category={slug} />;
}
