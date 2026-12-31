import { hypot } from "./exact.ts";

/** 그린 선을 다루는 셈. 자리는 모두 미터이고 y는 위로 커진다. */
export type P = readonly [number, number];
export type Path = readonly P[];

export const dist = (a: P, b: P) => hypot(b[0] - a[0], b[1] - a[1]);
export function pathLength(path: Path) {
  let sum = 0;
  for (let i = 1; i < path.length; i++) sum += dist(path[i - 1], path[i]);
  return sum;
}
/** 점에서 선분까지의 거리. 끝을 지나친 점은 가까운 끝점까지 잰다. */
export function segmentDistance(p: P, a: P, b: P) {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const long = dx * dx + dy * dy;
  const t = long ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / long)) : 0;
  return hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
}
const side = (a: P, b: P, c: P) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
export const crosses = (a: P, b: P, c: P, d: P) => side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;
/** 두 선분 사이의 거리. 엇갈리면 0이다. */
export const gap = (a: P, b: P, c: P, d: P) =>
  crosses(a, b, c, d) ? 0 : Math.min(segmentDistance(a, c, d), segmentDistance(b, c, d), segmentDistance(c, a, b), segmentDistance(d, a, b));
/** 점이 다각형 안에 있는가. 오른쪽으로 쏜 빛이 변을 홀수 번 지나면 안이다. */
export function inside(p: P, poly: Path) {
  let odd = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [[xi, yi], [xj, yj]] = [poly[i], poly[j]];
    if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) odd = !odd;
  }
  return odd;
}

/** 길을 따라 같은 간격으로 점을 다시 찍는다. 빨리 그리든 천천히 그리든 같은 선이 된다. */
export function resample(path: Path, step: number): P[] {
  if (path.length < 2) return path.slice();
  const out: P[] = [path[0]];
  let left = step;
  for (let i = 1; i < path.length; i++) {
    let a = path[i - 1];
    const b = path[i];
    let d = dist(a, b);
    while (d >= left && d > 0) {
      const t = left / d;
      a = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      out.push(a);
      d -= left;
      left = step;
    }
    left -= d;
  }
  const end = path[path.length - 1];
  // 마지막 토막이 너무 짧으면 끝점을 옮겨 붙인다.
  if (out.length > 1 && dist(out[out.length - 1], end) < step * 0.4) out[out.length - 1] = end;
  else if (dist(out[out.length - 1], end) > 1e-9) out.push(end);
  return out;
}
/** 이웃한 점과 1:2:1로 섞어 손떨림을 줄인다. 양 끝은 그대로 둔다. */
export function smooth(path: Path, times = 1): P[] {
  let now = path.slice();
  for (let k = 0; k < times; k++)
    now = now.map((p, i) => (i === 0 || i === now.length - 1 ? p : [(now[i - 1][0] + 2 * p[0] + now[i + 1][0]) / 4, (now[i - 1][1] + 2 * p[1] + now[i + 1][1]) / 4]));
  return now;
}
/** Ramer-Douglas-Peucker. 되부르기 대신 쌓아 두고 풀어서 아주 긴 선에도 넘치지 않는다. */
export function simplify(path: Path, epsilon: number): P[] {
  if (path.length < 3) return path.slice();
  const keep = new Uint8Array(path.length);
  keep[0] = keep[path.length - 1] = 1;
  const stack: [number, number][] = [[0, path.length - 1]];
  while (stack.length) {
    const [from, to] = stack.pop()!;
    let far = 0;
    let at = -1;
    for (let i = from + 1; i < to; i++) {
      const d = segmentDistance(path[i], path[from], path[to]);
      if (d > far) [far, at] = [d, i];
    }
    if (far > epsilon) {
      keep[at] = 1;
      stack.push([from, at], [at, to]);
    }
  }
  return path.filter((_, i) => keep[i]);
}

export interface Mass {
  mass: number;
  x: number;
  y: number;
  /** 무게중심을 축으로 한 관성모멘트. */
  inertia: number;
}
/**
 * 두께가 있는 꺾은선의 질량, 무게중심, 관성모멘트. 토막마다 정확한 식으로 구해 더하므로
 * 점을 촘촘히 찍어도 값이 달라지지 않는다. 이음새가 겹치는 넓이는 두 번 세지 않는다.
 */
export function massOf(path: Path, thickness: number, density: number): Mass {
  let [mass, x, y, inertia] = [0, 0, 0, 0];
  for (let i = 1; i < path.length; i++) {
    const [a, b] = [path[i - 1], path[i]];
    const long = dist(a, b);
    const m = density * thickness * long;
    const [cx, cy] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    mass += m;
    x += m * cx;
    y += m * cy;
    inertia += (m * (long * long + thickness * thickness)) / 12 + m * (cx * cx + cy * cy);
  }
  if (!mass) return { mass, x: path[0]?.[0] ?? 0, y: path[0]?.[1] ?? 0, inertia: 0 };
  x /= mass;
  y /= mass;
  return { mass, x, y, inertia: inertia - mass * (x * x + y * y) };
}
export function addMass(list: readonly Mass[]): Mass {
  const mass = list.reduce((s, m) => s + m.mass, 0);
  if (!mass) return { mass: 0, x: 0, y: 0, inertia: 0 };
  const x = list.reduce((s, m) => s + m.mass * m.x, 0) / mass;
  const y = list.reduce((s, m) => s + m.mass * m.y, 0) / mass;
  return { mass, x, y, inertia: list.reduce((s, m) => s + m.inertia + m.mass * ((m.x - x) ** 2 + (m.y - y) ** 2), 0) };
}

export interface Shape {
  closed: boolean;
  /** 4πA/L². 완벽한 원은 1이다. */
  round: number;
  width: number;
  height: number;
  heart: boolean;
  star: boolean;
}
/** 그림의 간단한 성질. 무거운 모델 없이 원, 하트, 별을 알아본다. */
export function shapeOf(path: Path): Shape {
  const long = pathLength(path);
  const xs = path.map((p) => p[0]);
  const ys = path.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const [width, height] = [x1 - x0, y1 - y0];
  const closed = path.length > 5 && dist(path[0], path[path.length - 1]) < Math.max(0.18, long * 0.09);
  let area = 0;
  for (let i = 0; i < path.length; i++) {
    const [a, b] = [path[i], path[(i + 1) % path.length]];
    area += (a[0] * b[1] - b[0] * a[1]) / 2;
  }
  const round = closed ? Math.min(1, (4 * Math.PI * Math.abs(area)) / (long * long)) : 0;
  const out: Shape = { closed, round, width, height, heart: false, star: false };
  if (!closed || width < 0.6 || height < 0.6 || width / height > 1.7 || height / width > 1.7) return out;
  // 가운데 세로줄이 위에서 만나는 높이가 양쪽 봉우리보다 낮고, 가장 낮은 점이 가운데에 있으면 하트다.
  const loop = [...path, path[0]];
  const top = (x: number) => {
    let best = -Infinity;
    for (let i = 1; i < loop.length; i++) {
      const [a, b] = [loop[i - 1], loop[i]];
      if (a[0] <= x !== b[0] <= x) best = Math.max(best, a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]));
    }
    return best;
  };
  const middle = (x0 + x1) / 2;
  const [left, dip, right] = [Math.max(top(x0 + width * 0.22), top(x0 + width * 0.3)), Math.min(top(middle), top(middle - width * 0.05), top(middle + width * 0.05)), Math.max(top(x0 + width * 0.78), top(x0 + width * 0.7))];
  const low = path[ys.indexOf(y0)];
  const wide = (h: number) => {
    const cut: number[] = [];
    for (let i = 1; i < loop.length; i++) {
      const [a, b] = [loop[i - 1], loop[i]];
      if (a[1] <= h !== b[1] <= h) cut.push(a[0] + ((b[0] - a[0]) * (h - a[1])) / (b[1] - a[1]));
    }
    return cut.length ? Math.max(...cut) - Math.min(...cut) : 0;
  };
  out.heart = left - dip > height * 0.08 && right - dip > height * 0.08 && Math.abs(low[0] - middle) < width * 0.2 && wide(y0 + height * 0.15) < wide(y0 + height * 0.65) * 0.6;
  // 한붓별은 자기 자신과 다섯 번 만난다.
  const coarse = simplify(path, Math.max(width, height) * 0.09);
  let meet = 0;
  for (let i = 1; i < coarse.length; i++) for (let j = i + 2; j < coarse.length; j++) if (crosses(coarse[i - 1], coarse[i], coarse[j - 1], coarse[j])) meet++;
  out.star = coarse.length >= 5 && coarse.length <= 8 && meet >= 4;
  return out;
}
