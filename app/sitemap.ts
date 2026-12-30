import type { MetadataRoute } from "next";
import { categoryPath, contentPath } from "@/lib/catalog/categories";
import { getActiveCategories, getPublishedEntries } from "@/lib/catalog/queries";
import { site } from "@/lib/site";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [entries, categories] = await Promise.all([
    getPublishedEntries(),
    getActiveCategories(),
  ]);
  const absolute = (path: string) => new URL(path, site.url).href;

  return [
    { url: absolute("/") },
    ...["/about", "/contact", "/privacy", "/terms"].map((path) => ({
      url: absolute(path),
    })),
    ...categories.map(({ id }) => ({ url: absolute(categoryPath(id)) })),
    ...entries.map((entry) => ({
      url: absolute(contentPath(entry)),
      lastModified: entry.updatedAt ?? entry.publishedAt,
    })),
  ];
}
