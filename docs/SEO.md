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

## 이용 기록(GA4 이벤트)

`lib/track.ts` 한 곳에서 보낸다. 측정 ID가 없으면 보내지 않는다. 이메일, 영상, 사진, 소리와 얼굴·몸·소리를 잰 값(닮은 정도, 음량 등)은 넣지 않는다. 승패와 점수는 보낸다.

| 이벤트 | 언제 |
| --- | --- |
| `game_view` / `article_view` | 체험이나 글을 열 때 |
| `game_start` | 새 판을 시작할 때마다. 카메라와 마이크를 쓰는 게임은 준비가 끝나 실제로 놀기 시작할 때. 멈췄다 이어 하는 것은 세지 않는다 |
| `game_retry` | 같은 방문에서 두 번째 판부터 `game_start`와 함께 |
| `game_complete` / `game_fail` / `test_complete` | 판이 끝날 때. 점수를 겨루는 끝없는 게임은 늘 `game_fail`로 끝난다. 자유 모드에는 끝이 없다 |
| `game_share` | `share_method`: `native`(공유 창), `copy`(주소 복사), `image_save`(그림 저장) |
| `next_game_click` | 글 아래의 짝(`pair`)이나 다른 콘텐츠(`more`)를 누를 때 |
| `sign_up` / `login` | 가입을 신청하거나 로그인했을 때. `method`만 보낸다 |

매개변수: `game_id`, `game_name`, `game_category`, `game_theme`, `game_mode`, `game_stage`, `game_difficulty`, `input_type`, `play_no`, `play_time_sec`(멈춘 시간 포함), `score`, `fail_point`, `share_method`, `next_id`, `link_place`. 점수의 뜻은 게임마다 달라서 게임끼리 견주지 않는다.

## SNS 짧은 주소

`lib/short-links.ts`에서 만들고 `next.config.ts`의 redirects로 보낸다(307). 그림·제목 미리보기는 도착한 페이지의 것을 쓴다.

| 주소 | 가는 곳 | `utm_source` |
| --- | --- | --- |
| `/ig` `/tt` `/yt` | 홈 | `instagram` `tiktok` `youtube` |
| `/ig/blink`처럼 채널 뒤에 이름 | 그 게임 | 채널과 같음 |
| `/09` `/blink` | 야간 근무, 깜빡이면 온다 | `short_link` |
| 게임 안의 공유 단추 | 그 게임이나 도전장 | `share` |

- `utm_medium`은 모두 `social`이다. 게시물을 구분하려면 `/ig/blink?utm_campaign=이름`처럼 붙인다. `/09`와 `/blink`에 `utm_source`를 직접 적으면 그 값을 쓴다.
- 새 체험을 공개하면 짧은 이름도 추가한다. 빠지면 `tests/short-links.test.mjs`가 실패한다.
- 이미 퍼진 짧은 이름은 지우거나 다른 게임으로 돌리지 않는다.

## SNS 앱 안의 브라우저

`lib/in-app.ts`가 사용자 문자열로 앱을 알아본다. 카메라나 마이크를 열지 못했을 때만 오류 문구를 바꿔 Safari나 Chrome으로 여는 법과 주소 복사 단추를 보여 준다. 미리 막거나 저절로 다른 브라우저를 열지 않는다. 메뉴 이름은 앱 판마다 달라서 확인한 것만 자세히 적는다.
