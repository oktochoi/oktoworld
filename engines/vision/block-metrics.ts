/**
 * MediaPipe는 사용 횟수와 처리 시간을 60초마다, 그리고 닫을 때 Google로 보낸다.
 * 끄는 설정이 없다(1.5.0). 이 사이트는 카메라를 쓰는 동안 밖으로 아무것도 보내지 않기로
 * 했으므로 그 요청만 가로채 빈 응답을 준다. 모델을 만들기 전에 부른다.
 */
const METRICS = "https://odml.pa.googleapis.com/";
let blocked = false;

export function blockMetrics() {
  if (blocked) return;
  blocked = true;
  const original = globalThis.fetch;
  globalThis.fetch = (input, init) => {
    const url = input instanceof Request ? input.url : String(input);
    return url.startsWith(METRICS)
      ? Promise.resolve(new Response(null, { status: 200 }))
      : original.call(globalThis, input, init);
  };
}
