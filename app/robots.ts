import type { MetadataRoute } from "next";
import { site } from "@/lib/site";

/** 계정·검색 화면은 각 페이지의 noindex로 제외한다. 여기서 막으면 noindex를 읽지 못한다. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/" },
    sitemap: new URL("/sitemap.xml", site.url).href,
  };
}
