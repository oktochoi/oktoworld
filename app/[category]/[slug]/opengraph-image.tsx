import { notFound } from "next/navigation";
import { categoryLabel } from "@/lib/catalog/categories";
import { getEntry, getPublishedEntries } from "@/lib/catalog/queries";
import { ogSize, renderOgImage } from "@/lib/og-image";

export const alt = "콘텐츠 제목과 표지 도형";
export const size = ogSize;
export const contentType = "image/png";

export async function generateStaticParams() {
  const entries = await getPublishedEntries();
  return entries.map(({ category, slug }) => ({ category, slug }));
}

export default async function Image({
  params,
}: {
  params: Promise<{ category: string; slug: string }>;
}) {
  const { category, slug } = await params;
  const entry = await getEntry(category, slug);
  if (!entry) notFound();

  return renderOgImage({
    title: entry.title,
    label: categoryLabel(entry.category),
    artwork: entry.artwork,
  });
}
