import type { MetadataRoute } from "next";
import { categoryPath, contentPath } from "@/lib/catalog/categories";
import { getActiveCategories, getPublishedEntries } from "@/lib/catalog/queries";
import { INFO_PAGES, site } from "@/lib/site";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [entries, categories] = await Promise.all([
    getPublishedEntries(),
    getActiveCategories(),
  ]);
  const absolute = (path: string) => new URL(path, site.url).href;

  const changed = (list: typeof entries) =>
    list.map(({ updatedAt, publishedAt }) => updatedAt ?? publishedAt).sort().at(-1);

  return [
    { url: absolute("/"), lastModified: changed(entries) },
    ...INFO_PAGES.map(({ href }) => ({ url: absolute(href) })),
    ...categories.map(({ id }) => ({
      url: absolute(categoryPath(id)),
      lastModified: changed(entries.filter(({ category }) => category === id)),
    })),
    ...entries.map((entry) => ({
      url: absolute(contentPath(entry)),
      lastModified: entry.updatedAt ?? entry.publishedAt,
    })),
  ];
}
