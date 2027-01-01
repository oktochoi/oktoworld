import createMDX from "@next/mdx";
import type { NextConfig } from "next";
import { shortLinks } from "./lib/short-links";

/**
 * 브라우저가 연결할 수 있는 주소. 이 사이트와 회원 인증 서버,
 * 그리고 측정 ID를 넣었을 때만 Google 통계 서버다.
 * 라이브러리가 몰래 통계를 보내려 해도 브라우저가 막는다.
 */
const connectSrc = [
  "connect-src 'self' blob: data:",
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/^http/, "ws"),
  process.env.NEXT_PUBLIC_GA_ID &&
    "https://*.google-analytics.com https://*.analytics.google.com https://*.googletagmanager.com",
]
  .filter(Boolean)
  .join(" ");

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  redirects: async () => shortLinks(),
  // AI 모델과 실행 파일은 커서 한 번 받으면 한 달 동안 다시 받지 않는다.
  headers: async () => [
    ...["/mediapipe/:path*", "/onnx/:path*", "/models/:path*"].map((source) => ({
      source,
      headers: [{ key: "Cache-Control", value: "public, max-age=2592000" }],
    })),
    ...(process.env.NODE_ENV === "production"
      ? [
          {
            source: "/:path*",
            headers: [{ key: "Content-Security-Policy", value: connectSrc }],
          },
        ]
      : []),
  ],
};

// Turbopack에는 함수를 넘길 수 없어서 플러그인을 이름으로 적는다.
const withMDX = createMDX({
  options: {
    // "0~1"처럼 물결 하나로 적은 범위가 취소선이 되지 않게 한다.
    remarkPlugins: [["remark-gfm", { singleTilde: false }], "remark-math"],
    rehypePlugins: [
      ["rehype-katex", { output: "mathml", strict: true, throwOnError: true }],
      [
        "rehype-pretty-code",
        { theme: "github-dark-default", keepBackground: false, bypassInlineCode: true },
      ],
    ],
  },
});

export default withMDX(nextConfig);
