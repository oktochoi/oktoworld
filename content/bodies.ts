import type { MDXContent } from "mdx/types";
import type { ContentKey } from "@/lib/catalog/types";

/** 본문은 이 목록에 있는 경로만 불러온다. 주소의 값을 파일 경로로 쓰지 않는다. */
export const bodies: Partial<
  Record<ContentKey, () => Promise<{ default: MDXContent }>>
> = {
  "tests/reaction-time": () => import("@/content/tests/reaction-time.mdx"),
  "games/dont-blink": () => import("@/content/games/dont-blink.mdx"),
  "games/sequence-memory": () => import("@/content/games/sequence-memory.mdx"),
  "articles/blink-detection": () =>
    import("@/content/articles/blink-detection.mdx"),
  "articles/random-numbers": () =>
    import("@/content/articles/random-numbers.mdx"),
  "articles/browser-timing": () =>
    import("@/content/articles/browser-timing.mdx"),
};
