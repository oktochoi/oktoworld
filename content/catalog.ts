import type { ContentEntry } from "@/lib/catalog/types";

/**
 * 출시 콘텐츠 목록. 여기에 한 건을 등록하면 홈, 카테고리, 검색, 관련 콘텐츠,
 * sitemap, SEO 메타데이터에 함께 반영된다.
 *
 * 등록 순서
 * 1. 본문 MDX를 content/<카테고리>/<slug>.mdx에 쓰고 content/bodies.ts에 연결한다.
 * 2. 체험이면 화면을 features/<slug>에 만들고 features/runtimes.tsx에 연결한다.
 * 3. 아래 목록에 추가하고 npm test로 누락과 중복을 검사한다.
 */
export const catalog: readonly ContentEntry[] = [
  {
    category: "tests",
    slug: "reaction-time",
    title: "반응속도 테스트",
    summary: "화면이 라임색으로 바뀌는 순간 누르세요. 몇 밀리초 만에 반응하는지 잽니다.",
    tags: ["반응속도", "시간 측정", "감각"],
    artwork: "buzzer",
    status: "published",
    publishedAt: "2026-12-30T00:00:00+09:00",
    featuredOrder: 1,
    related: ["articles/browser-timing"],
  },
  {
    category: "games",
    slug: "sequence-memory",
    title: "순서 기억",
    summary: "불이 켜진 칸을 순서대로 다시 누르세요. 맞힐 때마다 한 칸씩 늘어납니다.",
    tags: ["기억력", "무작위", "감각"],
    artwork: "sequence",
    status: "published",
    publishedAt: "2026-12-30T18:00:00+09:00",
    featuredOrder: 2,
    related: ["articles/random-numbers"],
  },
  {
    category: "articles",
    slug: "random-numbers",
    title: "컴퓨터는 무작위를 어떻게 뽑을까?",
    summary:
      "순서 기억의 칸은 매번 새로 뽑습니다. 계산만 하는 컴퓨터가 예측하기 어려운 숫자를 만드는 방법을 살펴봅니다.",
    tags: ["무작위", "브라우저", "JavaScript"],
    artwork: "dice",
    status: "published",
    publishedAt: "2026-12-30T18:00:00+09:00",
  },
  {
    category: "articles",
    slug: "browser-timing",
    title: "브라우저는 0.1초를 어떻게 잴까?",
    summary:
      "반응속도 기록에는 화면과 마우스가 쓴 시간도 들어 있습니다. 브라우저의 시계와 프레임을 따라가 봅니다.",
    tags: ["시간 측정", "브라우저", "JavaScript"],
    artwork: "frames",
    status: "published",
    publishedAt: "2026-12-30T00:00:00+09:00",
  },
];
