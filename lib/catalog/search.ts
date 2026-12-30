import type { CategoryId } from "./types";

/** 검색 화면으로 보내는 최소 정보. 본문이나 표지는 넣지 않는다. */
export interface SearchItem {
  category: CategoryId;
  categoryLabel: string;
  href: string;
  title: string;
  summary: string;
  tags: string[];
}

const normalize = (value: string) =>
  value.normalize("NFC").toLowerCase().replace(/\s+/g, "");

/** 띄어 쓴 단어를 모두 포함하는 항목을 찾고 제목이 맞는 항목을 앞에 둔다. */
export function searchItems(
  items: readonly SearchItem[],
  query: string,
  category?: string,
): SearchItem[] {
  const terms = query.split(/\s+/).map(normalize).filter(Boolean);
  const scoped = category
    ? items.filter((item) => item.category === category)
    : items;
  if (terms.length === 0) return [...scoped];

  return scoped
    .map((item) => ({
      item,
      title: normalize(item.title),
      text: normalize(
        [item.title, item.summary, item.categoryLabel, ...item.tags].join(" "),
      ),
    }))
    .filter(({ text }) => terms.every((term) => text.includes(term)))
    .sort((a, b) => {
      const rank = (title: string) =>
        terms.every((term) => title.includes(term)) ? 0 : 1;
      return rank(a.title) - rank(b.title);
    })
    .map(({ item }) => item);
}
