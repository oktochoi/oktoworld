# 검색 등록과 방문 통계

| 파일 | 역할 |
|---|---|
| `app/layout.tsx` | 공통 제목·설명, 네이버와 구글의 소유 확인 값 |
| `app/sitemap.ts` | 공개된 콘텐츠와 카테고리, 마지막으로 바뀐 날 |
| `app/robots.ts` | 모두 허용. 계정·검색 화면은 각 페이지의 noindex로 뺀다 |
| `app/manifest.ts` | 홈 화면에 추가했을 때의 이름과 아이콘 |
| `app/opengraph-image.tsx` | 대표 공유 그림. 콘텐츠는 `app/[category]/[slug]/opengraph-image.tsx`가 따로 그린다 |
| `app/icon.svg`, `app/favicon.ico`, `app/apple-icon.png`, `public/icons/` | `public/oktoworld.png`에서 만든 아이콘 |
| `components/layout/visit-stats.tsx` | Vercel 통계와 Google 태그 |

- Vercel Analytics와 Speed Insights는 Vercel에 배포했을 때만 켜진다. Vercel 대시보드에서도 각각 사용 설정해야 숫자가 모인다.
- Google 태그는 환경변수 `NEXT_PUBLIC_GA_ID`가 있을 때만 들어간다. 넣고 다시 배포하면 태그, 보안 정책(CSP), 개인정보처리방침의 설명이 함께 켜진다.
- 공개 주소는 `NEXT_PUBLIC_SITE_URL`이다. 비우면 Vercel의 운영 주소를 쓴다. 등록 도구에 넣은 주소와 같아야 한다.
- 자기 공유 그림이 없는 페이지만 `openGraphPage`를 쓴다.
