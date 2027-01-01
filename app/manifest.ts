import type { MetadataRoute } from "next";
import { site } from "@/lib/site";

/** 홈 화면에 추가했을 때의 이름과 아이콘. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${site.name} ${site.nameKo}`,
    short_name: site.nameKo,
    description: site.description,
    lang: "ko",
    start_url: "/",
    display: "standalone",
    background_color: "#F8F8F3",
    theme_color: "#F8F8F3",
    categories: ["games", "entertainment", "education"],
    icons: [
      { src: "/icons/192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
