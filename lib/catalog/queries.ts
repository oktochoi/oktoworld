import { cacheLife, cacheTag } from "next/cache";
import { catalog } from "@/content/catalog";
import {
  CATEGORIES,
  categoryLabel,
  contentPath,
  type Category,
} from "./categories";
import type { SearchItem } from "./search";
import { selectHome, selectPublished, selectRelated } from "./select";
import type { CategoryId, ContentEntry } from "./types";

/**
 * 공개 콘텐츠를 읽는 유일한 통로. 화면은 content/catalog.ts를 직접 읽지 않는다.
 * Supabase로 옮길 때는 loadEntries만 바꾸고, 발행 상태가 바뀌면
 * revalidateTag(CATALOG_TAG)로 홈·목록·상세·검색·sitemap을 함께 갱신한다.
 */
export const CATALOG_TAG = "catalog";

async function loadEntries(): Promise<readonly ContentEntry[]> {
  if (
    process.env.NODE_ENV === "development" &&
    process.env.OKTO_SAMPLE_CONTENT === "1"
  ) {
    const { sampleEntries } = await import("@/content/samples");
    return [...catalog, ...sampleEntries];
  }
  return catalog;
}

export async function getPublishedEntries(): Promise<ContentEntry[]> {
  "use cache";
  cacheLife("days");
  cacheTag(CATALOG_TAG);
  return selectPublished(await loadEntries(), Date.now());
}

export async function getEntry(category: string, slug: string) {
  const entries = await getPublishedEntries();
  return entries.find(
    (entry) => entry.category === category && entry.slug === slug,
  );
}

export async function getEntriesByCategory(category: CategoryId) {
  const entries = await getPublishedEntries();
  return entries.filter((entry) => entry.category === category);
}

export async function getRelatedEntries(entry: ContentEntry) {
  return selectRelated(await getPublishedEntries(), entry);
}

export async function getHomeLayout() {
  return selectHome(await getPublishedEntries());
}

export interface ActiveCategory extends Category {
  count: number;
}

/** 공개 항목이 있는 카테고리만 돌려준다. 빈 메뉴를 노출하지 않는다. */
export async function getActiveCategories(): Promise<ActiveCategory[]> {
  const entries = await getPublishedEntries();
  return CATEGORIES.map((category) => ({
    ...category,
    count: entries.filter((entry) => entry.category === category.id).length,
  })).filter(({ count }) => count > 0);
}

export async function getSearchIndex(): Promise<SearchItem[]> {
  const entries = await getPublishedEntries();
  return entries.map((entry) => ({
    category: entry.category,
    categoryLabel: categoryLabel(entry.category),
    href: contentPath(entry),
    title: entry.title,
    summary: entry.summary,
    tags: [...entry.tags, ...entry.technologies],
  }));
}

/** 여러 콘텐츠에 쓰인 태그부터 돌려준다. 조회 수나 인기 순위가 아니다. */
export async function getTopics(limit = 6): Promise<string[]> {
  const entries = await getPublishedEntries();
  const counts = new Map<string, number>();
  for (const tag of entries.flatMap((entry) => entry.tags)) {
    counts.set(tag, (counts.get(tag) ?? 0) + 1);
  }
  return [...counts]
    .sort(([, a], [, b]) => b - a)
    .slice(0, limit)
    .map(([tag]) => tag);
}
