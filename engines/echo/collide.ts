/**
 * 두 원이 이번 한 걸음 사이에 처음 닿는 순간(0~1). 닿지 않으면 -1.
 * (x, y)는 시작할 때 한쪽에서 본 다른 쪽의 자리, (dx, dy)는 한 걸음 동안 그 자리가 움직인 양이다.
 * 끝점만 보면 빠르게 엇갈린 둘을 놓치므로 |r + t·d|² = R²을 푼다.
 */
export function sweep(x: number, y: number, dx: number, dy: number, radius: number) {
  const c = x * x + y * y - radius * radius;
  if (c <= 0) return 0;
  const a = dx * dx + dy * dy;
  const b = x * dx + y * dy;
  // 멀어지거나 멈춰 있다.
  if (b >= 0 || a === 0) return -1;
  const d = b * b - a * c;
  if (d < 0) return -1;
  // (-b - √d) / a와 같은 값. 분자에서 비슷한 두 수를 빼지 않아 끝자리를 잃지 않는다.
  const t = c / (-b + Math.sqrt(d));
  return t <= 1 ? t : -1;
}
