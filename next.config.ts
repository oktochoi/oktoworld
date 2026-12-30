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

const withMDX = createMDX();

export default withMDX(nextConfig);
