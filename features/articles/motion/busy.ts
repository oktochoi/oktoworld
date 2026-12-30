/** 정해진 시간만큼 쉬지 않고 계산한다. 무거운 인식을 흉내 낸다. */
export function busyFor(ms: number) {
  const until = performance.now() + ms;
  let value = 0;
  while (performance.now() < until) {
    for (let i = 0; i < 2000; i++) value += Math.sqrt(i + value);
  }
  return value;
}
