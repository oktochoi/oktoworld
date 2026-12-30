import type { CategoryId, ContentEntry, ContentKey } from "./types";

export interface Category {
  id: CategoryId;
  label: string;
  description: string;
}

/** 메뉴와 목록에 나오는 순서다. */
export const CATEGORIES: readonly Category[] = [
  {
    id: "games",
    label: "게임",
    description: "설치 없이 브라우저에서 바로 하는 게임입니다.",
  },
  {
    id: "tests",
    label: "테스트",
    description: "내 감각과 반응을 직접 재 보는 짧은 테스트입니다.",
  },
  {
    id: "tools",
    label: "도구",
    description: "파일을 올리지 않고 내 기기에서 처리하는 작은 도구입니다.",
  },
  {
    id: "ai",
    label: "AI",
    description: "브라우저 안에서 돌아가는 AI 모델을 써 봅니다.",
  },
  {
    id: "lab",
    label: "실험실",
    description: "값을 바꿔 가며 원리를 눈으로 확인하는 실험입니다.",
  },
  {
    id: "articles",
    label: "아티클",
    description: "체험 뒤에 있는 기술과 그 한계를 설명하는 글입니다.",
  },
];

export function findCategory(id: string): Category | undefined {
  return CATEGORIES.find((category) => category.id === id);
}

export function categoryLabel(id: CategoryId): string {
  return findCategory(id)?.label ?? id;
}

// 주소 규칙은 여기서만 만든다. 다국어 경로를 도입하면 이 함수들만 바꾼다.
export const categoryPath = (id: CategoryId) => `/${id}`;

export const contentPath = (entry: Pick<ContentEntry, "category" | "slug">) =>
  `/${entry.category}/${entry.slug}`;

export const searchPath = (query: string) =>
  `/search?q=${encodeURIComponent(query)}`;

export const contentKey = (
  entry: Pick<ContentEntry, "category" | "slug">,
): ContentKey => `${entry.category}/${entry.slug}`;
