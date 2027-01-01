import type { Metadata, Viewport } from "next";
import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { VisitStats } from "@/components/layout/visit-stats";
import { openGraphBase, site } from "@/lib/site";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: site.url,
  title: {
    default: `${site.name} ${site.nameKo} · ${site.message}`,
    template: `%s · ${site.name}`,
  },
  description: site.description,
  applicationName: site.name,
  openGraph: openGraphBase,
  twitter: { card: "summary_large_image" },
  // 검색 등록 도구에서 사이트 주인임을 확인하는 값이다. 지우면 등록이 풀린다.
  verification: {
    google: "RA6JQAe5tLJz2BGrE4Y64_wYFv0tGCmRIRyzfwCl2O0",
    other: { "naver-site-verification": "a2e3c82d17b89a20db2a4867eca70fefbf0c77ff" },
  },
};

export const viewport: Viewport = { themeColor: "#F8F8F3", viewportFit: "cover" };

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ko">
      <body className="flex min-h-svh flex-col">
        <a
          href="#content"
          className="sr-only z-30 rounded-control bg-ink px-4 py-3 font-semibold text-paper focus:not-sr-only focus:absolute focus:left-3 focus:top-3"
        >
          본문으로 건너뛰기
        </a>
        <SiteHeader />
        <main id="content" tabIndex={-1} className="flex-1 outline-none">
          {children}
        </main>
        <SiteFooter />
        <VisitStats />
      </body>
    </html>
  );
}
