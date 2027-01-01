function resolveSiteUrl(): string {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL;

  const vercelHost =
    process.env.VERCEL_ENV === "production"
      ? process.env.VERCEL_PROJECT_PRODUCTION_URL
      : process.env.VERCEL_URL;

  return vercelHost ? `https://${vercelHost}` : "http://localhost:3000";
}

export const site = {
  name: "OKTO WORLD",
  nameKo: "옥토월드",
  locale: "ko_KR",
  slogan: "Technology meets Play.",
  message: "기술이 놀이가 되는 세상",
  description:
    "컴퓨터 기술로 만든 게임과 테스트를 설치 없이 바로 즐기고, 궁금하면 원리까지 읽어 보세요.",
  operator: { name: "최옥토", email: "okto@handong.ac.kr" },
  url: new URL(resolveSiteUrl()),
  /** Google 애널리틱스 측정 ID(G-로 시작). 비어 있으면 Google 태그를 넣지 않는다. */
  gaId: process.env.NEXT_PUBLIC_GA_ID?.trim() || null,
} as const;

export const INFO_PAGES = [
  { href: "/about", label: "소개" },
  { href: "/contact", label: "문의" },
  { href: "/terms", label: "이용약관" },
  { href: "/privacy", label: "개인정보처리방침" },
] as const;

/** 페이지의 openGraph는 상위 값을 통째로 덮어쓰므로 공통 값을 함께 펼쳐 넣는다. */
export const openGraphBase = {
  siteName: site.name,
  locale: site.locale,
  type: "website",
} as const;

/** 자기 opengraph-image 파일이 없는 페이지가 쓴다. 파일이 있는 페이지에 쓰면 그 그림을 덮는다. */
export const openGraphPage = {
  ...openGraphBase,
  images: [{ url: "/opengraph-image", width: 1200, height: 630 }],
};
