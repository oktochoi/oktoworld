import createMDX from "@next/mdx";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // AI 모델과 실행 파일은 커서 한 번 받으면 한 달 동안 다시 받지 않는다.
  headers: async () =>
    ["/mediapipe/:path*", "/onnx/:path*", "/models/:path*"].map((source) => ({
      source,
      headers: [{ key: "Cache-Control", value: "public, max-age=2592000" }],
    })),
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
