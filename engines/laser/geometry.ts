/**
 * 점, 선분, 다각형 사이의 거리. 레이저와 몸의 판정은 모두 이 파일을 지난다.
 * 두께는 거리에서 빼면 되므로 여기서는 두께가 없는 도형만 다룬다.
 */
const clamp = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

/** 점 P와 가장 가까운 선분 AB 위의 자리 t(0~1). 길이가 0이면 A다. */
export function closest(px: number, py: number, ax: number, ay: number, bx: number, by: number) {
  const dx = bx - ax;
  const dy = by - ay;
  const long = dx * dx + dy * dy;
  return long < 1e-12 ? 0 : clamp(((px - ax) * dx + (py - ay) * dy) / long);
}
export function pointSegment(px: number, py: number, ax: number, ay: number, bx: number, by: number) {
  const t = closest(px, py, ax, ay, bx, by);
  return Math.hypot(px - ax - (bx - ax) * t, py - ay - (by - ay) * t);
}
/** 세 점이 도는 쪽. 양수와 음수가 서로 반대다. */
const turn = (ax: number, ay: number, bx: number, by: number, cx: number, cy: number) => (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);

/** 두 선분이 서로를 가로지르는가. 끝이 닿기만 한 경우는 거리로 0이 되므로 따로 보지 않는다. */
export function crosses(ax: number, ay: number, bx: number, by: number, cx: number, cy: number, dx: number, dy: number) {
  return turn(ax, ay, bx, by, cx, cy) * turn(ax, ay, bx, by, dx, dy) < 0 && turn(cx, cy, dx, dy, ax, ay) * turn(cx, cy, dx, dy, bx, by) < 0;
}
/** 평면에서 엇갈리지 않은 두 선분의 가장 가까운 점은 적어도 하나가 끝점이다. */
export function segmentSegment(ax: number, ay: number, bx: number, by: number, cx: number, cy: number, dx: number, dy: number) {
  if (crosses(ax, ay, bx, by, cx, cy, dx, dy)) return 0;
  return Math.min(pointSegment(ax, ay, cx, cy, dx, dy), pointSegment(bx, by, cx, cy, dx, dy), pointSegment(cx, cy, ax, ay, bx, by), pointSegment(dx, dy, ax, ay, bx, by));
}
/** 볼록 다각형 안의 점. 꼭짓점은 한쪽으로 도는 순서면 된다. */
export function insideConvex(px: number, py: number, points: ArrayLike<number>) {
  let side = 0;
  for (let i = 0; i < points.length; i += 2) {
    const j = (i + 2) % points.length;
    const t = turn(points[i], points[i + 1], points[j], points[j + 1], px, py);
    if (t === 0) continue;
    if (side && t > 0 !== side > 0) return false;
    side = t;
  }
  return side !== 0;
}
export function segmentPolygon(ax: number, ay: number, bx: number, by: number, points: ArrayLike<number>) {
  if (insideConvex(ax, ay, points) || insideConvex(bx, by, points)) return 0;
  let least = Infinity;
  for (let i = 0; i < points.length; i += 2) {
    const j = (i + 2) % points.length;
    least = Math.min(least, segmentSegment(ax, ay, bx, by, points[i], points[i + 1], points[j], points[j + 1]));
  }
  return least;
}
