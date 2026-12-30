import type { ContentEntry } from "@/lib/catalog/types";

/**
 * 디자인 검증용 가짜 콘텐츠. `npm run dev:sample`에서만 불러온다.
 * 프로덕션 빌드에는 포함되지 않는다. 출시 콘텐츠는 content/catalog.ts에 등록한다.
 */
const sample = (
  entry: Pick<ContentEntry, "category" | "slug" | "title" | "artwork"> &
    Partial<ContentEntry>,
): ContentEntry => ({
  summary: "목록과 카드의 배치를 확인하려고 넣은 샘플 설명입니다.",
  tags: ["샘플"],
  technologies: [],
  status: "published",
  publishedAt: "2026-12-01T00:00:00+09:00",
  sample: true,
  ...entry,
});

export const sampleEntries: readonly ContentEntry[] = [
  sample({
    category: "games",
    slug: "sample-sequence",
    title: "짝 맞추기",
    artwork: "constellation",
    featuredOrder: 2,
  }),
  sample({
    category: "tests",
    slug: "sample-hue",
    title: "색 구별",
    artwork: "hue",
    featuredOrder: 3,
  }),
  sample({
    category: "lab",
    slug: "sample-wave",
    title: "두 개의 파동을 겹치면 생기는 일을 아주 길게 설명하는 제목",
    artwork: "wave",
    featuredOrder: 4,
  }),
  sample({ category: "tools", slug: "sample-tool-1", title: "사진 용량 줄이기", artwork: "hue" }),
  sample({ category: "ai", slug: "sample-ai-1", title: "손글씨 숫자 인식", artwork: "constellation" }),
  sample({ category: "lab", slug: "sample-lab-2", title: "진자 실험", artwork: "wave" }),
  sample({ category: "games", slug: "sample-game-2", title: "한 붓 그리기", artwork: "constellation" }),
  sample({ category: "games", slug: "sample-game-3", title: "타이밍 점프", artwork: "wave" }),
  sample({ category: "tools", slug: "sample-tool-2", title: "글자 수 세기", artwork: "hue" }),
  sample({ category: "articles", slug: "sample-article-1", title: "색은 어떻게 숫자가 될까?", artwork: "hue" }),
  sample({ category: "articles", slug: "sample-article-2", title: "소리를 그림으로 그리는 법", artwork: "wave" }),
];
