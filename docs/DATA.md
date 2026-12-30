# 데이터 계약과 인증

제안 스키마다. 실제 스타터와 원격 스키마를 비교한 뒤 로컬 마이그레이션으로 작성한다. 첫 공개 데이터는 운영자가 관리하며 방문자의 플레이마다 행을 추가하지 않는다.

| 테이블 | 핵심 열과 제약 |
|---|---|
| profiles | id uuid PK → auth.users.id 삭제 연동, nickname 2~24자, created_at |
| user_settings | user_id PK → auth.users.id 삭제 연동, locale, reduced_motion nullable. 설정 UI가 생길 때 적용 |
| categories | id PK, slug unique, name, sort_order |
| contents | id uuid PK, category_id FK, slug, title, summary, cover_path, status, featured_order nullable, published_at, updated_at. unique(category_id, slug) |
| tags / content_tags | tags.slug unique, 연결 테이블 PK(content_id, tag_id) |
| content_relations | PK(source_id, target_id), 두 열 모두 contents FK, 자기 연결 금지. 체험 → 글 한 방향 저장 후 역방향 조회 |
| feedback | id, content_id nullable, message, created_at. 문의 기능 도입 시 서버에서 길이와 요청 빈도 제한 |
| private.score_tests / score_counts | 테스트별 허용 범위와 점수 구간별 횟수. 플레이마다 행을 만들지 않는다. 직접 읽고 쓸 수 없고 public.record_score로 1만 더한다. 마이그레이션은 supabase/migrations |
| content_stats | PK(content_id, day), starts, finishes, article_clicks. 실제 집계 도입 시에만 생성 |

status는 draft, published, archived로 제한한다. published는 발행 시각 필수다. 공개 조건은 published이면서 published_at이 현재 이하인 경우다. 목록 인덱스는 category_id, status, published_at 순으로 시작하고 실행 계획으로 조정한다. 아티클도 contents 한 행으로 관리하며 본문은 slug로 MDX와 연결한다.

## 모은 점수 읽기

운영자가 SQL Editor에서 실행한다. 상위 %는 표본이 충분히 쌓이고, 누구나 요청을 되풀이해 점수를 부풀릴 수 있는 문제(요청 빈도 제한)를 해결한 뒤 화면에 보인다.

```sql
-- 평균과 참여 횟수
select slug, sum(plays) as plays, round(sum(total) / sum(plays), 1) as average
from private.score_counts group by slug;

-- 반응속도 250ms는 상위 몇 %인가 (빠를수록 위)
select round(100.0 * sum(plays) filter (where bucket <= floor(250 / 10)) / sum(plays), 1)
from private.score_counts where slug = 'reaction-time';
```

## 접근 제어

- 노출 스키마는 테이블별로 RLS를 활성화하고 grants와 정책을 함께 검토한다. 익명·회원은 공개 행만 읽는다. 연결 테이블도 양쪽 대상의 공개 조건을 확인한다.
- profiles와 설정은 본인만 읽고 수정한다. UPDATE에서 USING과 WITH CHECK를 모두 검사하고 수정 가능 열을 제한한다. 관리자 권한은 본인이 바꿀 수 있는 프로필에 두지 않는다.
- 운영자 쓰기는 서버에서 검증한 계정과 서버 관리 권한 목록을 확인한다. 클라이언트 값이나 숨긴 버튼은 권한 증명이 아니다. 비밀키는 서버 전용이며 공개 조회에는 사용하지 않는다.
- Supabase Auth만 비밀번호를 처리한다. 가입 → 이메일 확인 → 로그인 → 닉네임 설정 순서로 진행한다. 최초 설정은 재시도해도 프로필이 중복되지 않아야 한다. 인증 콜백과 재설정 후 이동은 허용된 내부 경로로 한정한다.
- 출시 전 메일 발송 설정, 로컬·운영 리디렉션 허용 목록, 만료 링크, 요청 제한, 재인증 후 탈퇴를 테스트한다. .env.example에는 이름만 기록한다.

## 필수 부정 테스트

익명으로 초안과 연결 행 조회, A 계정으로 B 프로필 조회·수정, 일반 회원의 발행 요청, 닉네임 수정 요청에 권한 필드 삽입, 외부 URL로 인증 후 이동을 시도한다. 모두 차단되어야 한다. 공개 전환 후 정상 조회와 비공개 전환 후 캐시 제거도 확인한다.

참고 [RLS](https://supabase.com/docs/guides/database/postgres/row-level-security) · [키 종류](https://supabase.com/docs/guides/api/api-keys) · [이메일 인증](https://supabase.com/docs/guides/auth/passwords)
