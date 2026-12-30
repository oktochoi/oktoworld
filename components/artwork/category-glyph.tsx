import type { CategoryId } from "@/lib/catalog/types";

/** 카테고리 기호. 굵은 면과 선 두 가지만 써서 표지 도형과 맞춘다. */
const glyphs: Record<CategoryId, React.ReactNode> = {
  games: (
    <>
      <rect x="2" y="2" width="20" height="20" rx="5" />
      <circle cx="8" cy="8" r="2.2" fill="white" />
      <circle cx="16" cy="16" r="2.2" fill="white" />
    </>
  ),
  tests: (
    <>
      <circle cx="12" cy="12" r="10" />
      <circle cx="12" cy="12" r="6" fill="white" />
      <circle cx="12" cy="12" r="2.6" />
    </>
  ),
  tools: (
    <>
      <path d="M2 6a4 4 0 0 1 4-4h8v8H2z" />
      <path d="M22 18a4 4 0 0 1-4 4h-8v-8h12z" />
    </>
  ),
  ai: <path d="M12 1l3 8 8 3-8 3-3 8-3-8-8-3 8-3z" />,
  lab: <path d="M8 2h8v7l6 10a2 2 0 0 1-2 3H4a2 2 0 0 1-2-3L8 9z" />,
  articles: (
    <>
      <rect x="2" y="3" width="20" height="4.5" rx="1.5" />
      <rect x="2" y="10" width="20" height="4.5" rx="1.5" />
      <rect x="2" y="17" width="12" height="4.5" rx="1.5" />
    </>
  ),
};

export function CategoryGlyph({
  id,
  className,
}: {
  id: CategoryId;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      {glyphs[id]}
    </svg>
  );
}
