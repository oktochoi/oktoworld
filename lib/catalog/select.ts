import type { CategoryId, ContentEntry, ContentKey } from "./types";

/** 순수 함수만 둔다. 데이터 원본이 로컬이든 DB든 같은 규칙을 쓴다. */

const keyOf = (entry: ContentEntry): ContentKey =>
  `${entry.category}/${entry.slug}`;

export function selectPublished(
  entries: readonly ContentEntry[],
  now: number,
): ContentEntry[] {
  return entries
    .filter(
      (entry) =>
        entry.status === "published" && Date.parse(entry.publishedAt) <= now,
    )
    .sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt));
}

/** 직접 연결한 항목(양방향)을 먼저, 모자라면 태그가 겹치는 항목을 붙인다. */
export function selectRelated(
  entries: readonly ContentEntry[],
  target: ContentEntry,
  limit = 3,
): ContentEntry[] {
  const targetKey = keyOf(target);
  const others = entries.filter((entry) => keyOf(entry) !== targetKey);

  const linked = others.filter(
    (entry) =>
      target.related?.includes(keyOf(entry)) ||
      entry.related?.includes(targetKey),
  );
  const tagged = others
    .filter((entry) => !linked.includes(entry))
    .map((entry) => ({
      entry,
      shared: entry.tags.filter((tag) => target.tags.includes(tag)).length,
    }))
    .filter(({ shared }) => shared > 0)
    .sort((a, b) => b.shared - a.shared)
    .map(({ entry }) => entry);

  return [...linked, ...tagged].slice(0, limit);
}

export interface NextContent {
  /** 직접 연결한 짝. 체험이면 원리를 설명하는 글, 글이면 써 볼 체험이다. */
  pair: ContentEntry | null;
  /** 짝을 뺀 다음 볼거리. 주제가 겹치는 것부터, 모자라면 다른 체험으로 채운다. */
  more: ContentEntry[];
}

export function selectNext(
  entries: readonly ContentEntry[],
  target: ContentEntry,
  limit = 4,
): NextContent {
  const isArticle = (entry: ContentEntry) => entry.category === "articles";
  const related = selectRelated(entries, target, entries.length);
  const pair =
    related.find(
      (entry) =>
        isArticle(entry) !== isArticle(target) &&
        (target.related?.includes(keyOf(entry)) ||
          entry.related?.includes(keyOf(target))),
    ) ?? null;
  const experiences = entries.filter(
    (entry) => !isArticle(entry) && keyOf(entry) !== keyOf(target),
  );
  const more = [...new Set([...related, ...experiences])].filter(
    (entry) => entry !== pair,
  );
  return { pair, more: more.slice(0, limit) };
}

/** 대표 콘텐츠를 뺀 나머지가 이 수 이하면 섹션을 나누지 않는다. */
export const SINGLE_LIST_LIMIT = 8;

export interface HomeLayout {
  featured: ContentEntry | null;
  /** 콘텐츠가 적을 때 대표 옆을 채우는 두 번째 체험. */
  companion: ContentEntry | null;
  /** 콘텐츠가 적을 때만 채운다. 이때 아래 섹션은 모두 비어 있다. */
  all: ContentEntry[];
  recommended: ContentEntry[];
  fresh: ContentEntry[];
  byCategory: { category: CategoryId; entries: ContentEntry[] }[];
  articles: ContentEntry[];
}

/**
 * 홈 섹션을 채운다. 한 콘텐츠는 한 섹션에만 나온다.
 * 항목이 적으면 뒤쪽 섹션이 비고, 빈 섹션은 화면에서 생략된다.
 */
export function selectHome(
  published: readonly ContentEntry[],
  perSection = 4,
): HomeLayout {
  const used = new Set<ContentEntry>();
  const take = (candidates: ContentEntry[], count: number) => {
    const picked = [...new Set(candidates)]
      .filter((entry) => !used.has(entry))
      .slice(0, count);
    picked.forEach((entry) => used.add(entry));
    return picked;
  };

  const experiences = published.filter(
    (entry) => entry.category !== "articles",
  );
  const byFeaturedOrder = experiences
    .filter((entry) => entry.featuredOrder !== undefined)
    .sort((a, b) => a.featuredOrder! - b.featuredOrder!);

  const [featured = null] = take(
    [...byFeaturedOrder, ...experiences, ...published],
    1,
  );
  const few = published.length - used.size <= SINGLE_LIST_LIMIT;
  const [companion = null] = few
    ? take([...byFeaturedOrder, ...experiences], 1)
    : [];
  const all = few
      ? take([...experiences, ...published], SINGLE_LIST_LIMIT)
      : [];
  const recommended = take(byFeaturedOrder, perSection);
  const fresh = take(experiences, perSection);

  const categories = [...new Set(experiences.map((entry) => entry.category))];
  const byCategory = categories
    .map((category) => ({
      category,
      entries: take(
        experiences.filter((entry) => entry.category === category),
        perSection,
      ),
    }))
    .filter(({ entries }) => entries.length > 0);

  const articles = take(
    published.filter((entry) => entry.category === "articles"),
    perSection,
  );

  return { featured, companion, all, recommended, fresh, byCategory, articles };
}
