import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import Script from "next/script";
import { site } from "@/lib/site";

/**
 * 방문 통계. Vercel 도구는 Vercel에 배포했을 때만, Google 태그는 측정 ID가 있을 때만 켠다.
 * 켜고 끄는 조건을 바꾸면 개인정보처리방침의 설명도 함께 고친다.
 */
export function VisitStats() {
  return (
    <>
      {process.env.VERCEL && (
        <>
          <Analytics />
          <SpeedInsights />
        </>
      )}
      {site.gaId && process.env.NODE_ENV === "production" && (
        <>
          <Script src={`https://www.googletagmanager.com/gtag/js?id=${site.gaId}`} />
          <Script id="google-tag">
            {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config',${JSON.stringify(site.gaId)});(window.oktoWaiting||[]).splice(0).forEach(function(e){gtag.apply(null,e);});`}
          </Script>
        </>
      )}
    </>
  );
}
