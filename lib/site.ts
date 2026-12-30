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
  description:
    "기술을 직접 눌러 보고 원리까지 읽는 곳. 로그인 없이 브라우저에서 바로 시작하세요.",
  url: new URL(resolveSiteUrl()),
} as const;

/** 페이지의 openGraph는 상위 값을 통째로 덮어쓰므로 공통 값을 함께 펼쳐 넣는다. */
export const openGraphBase = {
  siteName: site.name,
  locale: site.locale,
  type: "website",
} as const;
