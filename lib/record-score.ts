export type ScoredTest = "reaction-time" | "sequence-memory";

/**
 * 끝난 테스트의 점수 하나를 익명으로 보낸다. 서버는 점수 구간의 횟수만 하나 늘린다.
 * 계정, 쿠키, 기기 정보는 함께 보내지 않는다. 실패해도 화면은 그대로다.
 * 개발하며 낸 점수가 섞이지 않게 실제 서비스에서만 보낸다.
 */
export function recordScore(test: ScoredTest, score: number) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (process.env.NODE_ENV !== "production" || !url || !key) return;
  void fetch(`${url}/rest/v1/rpc/record_score`, {
    method: "POST",
    headers: { apikey: key, "Content-Type": "application/json" },
    body: JSON.stringify({ test, score: Math.round(score * 10) / 10 }),
    credentials: "omit",
    referrerPolicy: "no-referrer",
    keepalive: true,
  }).catch(() => {});
}
