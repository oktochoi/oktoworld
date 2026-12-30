-- 테스트 점수를 익명으로 모은다. 한 판마다 행을 만들지 않고 점수 구간별 횟수만 센다.
-- 누가 언제 낸 점수인지는 남지 않는다. 평균과 '상위 몇 %'는 이 표로 계산한다.

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table private.score_tests (
  slug text primary key,
  min_value numeric not null,
  max_value numeric not null,
  bucket_size numeric not null check (bucket_size > 0),
  lower_is_better boolean not null,
  check (max_value > min_value)
);

create table private.score_counts (
  slug text not null references private.score_tests (slug),
  bucket integer not null,
  plays bigint not null default 0,
  total numeric not null default 0,
  primary key (slug, bucket)
);

-- 표에는 아무도 직접 닿을 수 없다. 아래 함수로 1을 더하는 것만 된다.
alter table private.score_tests enable row level security;
alter table private.score_counts enable row level security;
revoke all on private.score_tests, private.score_counts from public, anon, authenticated;

insert into private.score_tests (slug, min_value, max_value, bucket_size, lower_is_better) values
  ('reaction-time', 100, 1500, 10, true),
  ('sequence-memory', 0, 200, 1, false);

create function public.record_score(test text, score numeric)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into private.score_counts as counts (slug, bucket, plays, total)
  select t.slug, floor(score / t.bucket_size)::integer, 1, score
  from private.score_tests t
  where t.slug = test and score between t.min_value and t.max_value
  on conflict (slug, bucket)
  do update set plays = counts.plays + 1, total = counts.total + excluded.total;
$$;

revoke all on function public.record_score(text, numeric) from public;
grant execute on function public.record_score(text, numeric) to anon, authenticated;
