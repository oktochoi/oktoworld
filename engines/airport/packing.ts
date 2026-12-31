/** 네모를 가방에 넣는 셈. 게임은 maxRects를 쓰고 나머지는 글의 비교 실험에 쓴다. */
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}
export interface Piece {
  w: number;
  h: number;
  turn?: boolean;
}
export interface Placed extends Rect {
  index: number;
  turned: boolean;
}
export interface Packed {
  placed: Placed[];
  missed: number[];
}
export const hits = (a: Rect, b: Rect) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const holds = (a: Rect, b: Rect) => b.x >= a.x && b.y >= a.y && b.x + b.w <= a.x + a.w && b.y + b.h <= a.y + a.h;

/**
 * MaxRects. 빈자리를 서로 겹치는 가장 큰 네모들로 기억하고, 짧은 변이 가장 덜 남는 자리에 놓는다(Best Short Side Fit).
 * tie를 주면 비슷하게 좋은 자리 가운데에서 골라 가방마다 배치가 달라진다.
 */
export function maxRects(w: number, h: number, pieces: readonly Piece[], order = byArea(pieces), tie?: () => number): Packed {
  let free: Rect[] = [{ x: 0, y: 0, w, h }];
  const out: Packed = { placed: [], missed: [] };
  for (const index of order) {
    const piece = pieces[index];
    let best: Placed | null = null;
    let least = Infinity;
    for (const f of free) {
      for (const turned of piece.turn && piece.w !== piece.h ? [false, true] : [false]) {
        const [pw, ph] = turned ? [piece.h, piece.w] : [piece.w, piece.h];
        if (pw > f.w || ph > f.h) continue;
        // 네 귀퉁이 어디에 붙여도 남는 변은 같다.
        const right = tie && tie() < 0.5 ? f.w - pw : 0;
        const down = tie && tie() < 0.5 ? f.h - ph : 0;
        const rest = Math.min(f.w - pw, f.h - ph) + Math.max(f.w - pw, f.h - ph) / 1000 + (tie ? tie() * 1.5 : 0);
        if (rest < least) {
          least = rest;
          best = { index, turned, x: f.x + right, y: f.y + down, w: pw, h: ph };
        }
      }
    }
    if (!best) {
      out.missed.push(index);
      continue;
    }
    const at = best;
    out.placed.push(at);
    const next: Rect[] = [];
    for (const f of free) {
      if (!hits(f, at)) {
        next.push(f);
        continue;
      }
      if (at.x > f.x) next.push({ ...f, w: at.x - f.x });
      if (at.x + at.w < f.x + f.w) next.push({ ...f, x: at.x + at.w, w: f.x + f.w - at.x - at.w });
      if (at.y > f.y) next.push({ ...f, h: at.y - f.y });
      if (at.y + at.h < f.y + f.h) next.push({ ...f, y: at.y + at.h, h: f.y + f.h - at.y - at.h });
    }
    // 다른 네모에 완전히 들어가는 것은 버린다.
    free = next.filter((a, i) => !next.some((b, j) => i !== j && holds(b, a) && (!holds(a, b) || j < i)));
  }
  return out;
}
export const byArea = (pieces: readonly Piece[]) => pieces.map((_, i) => i).sort((a, b) => pieces[b].w * pieces[b].h - pieces[a].w * pieces[a].h || a - b);

/** 기요틴. 놓을 때마다 남은 자리를 한 번에 가르는 칼질로 둘로 나눈다. 비교용. */
export function guillotine(w: number, h: number, pieces: readonly Piece[], order = byArea(pieces)): Packed {
  const free: Rect[] = [{ x: 0, y: 0, w, h }];
  const out: Packed = { placed: [], missed: [] };
  for (const index of order) {
    const piece = pieces[index];
    let best: { at: number; turned: boolean; rest: number } | null = null;
    free.forEach((f, at) => {
      for (const turned of piece.turn && piece.w !== piece.h ? [false, true] : [false]) {
        const [pw, ph] = turned ? [piece.h, piece.w] : [piece.w, piece.h];
        if (pw > f.w || ph > f.h) continue;
        const rest = f.w * f.h - pw * ph;
        if (!best || rest < best.rest) best = { at, turned, rest };
      }
    });
    const found = best as { at: number; turned: boolean } | null;
    if (!found) {
      out.missed.push(index);
      continue;
    }
    const [f] = free.splice(found.at, 1);
    const [pw, ph] = found.turned ? [piece.h, piece.w] : [piece.w, piece.h];
    out.placed.push({ index, turned: found.turned, x: f.x, y: f.y, w: pw, h: ph });
    // 남는 폭이 짧은 쪽을 따라 자르면 큰 조각이 남는다.
    const wide = f.w - pw > f.h - ph;
    const right = { x: f.x + pw, y: f.y, w: f.w - pw, h: wide ? f.h : ph };
    const below = { x: f.x, y: f.y + ph, w: wide ? pw : f.w, h: f.h - ph };
    for (const r of [right, below]) if (r.w > 0 && r.h > 0) free.push(r);
  }
  return out;
}
/** 선반. 줄의 높이를 첫 물건이 정하고, 들어가는 첫 줄에 놓는다. 비교용. */
export function shelf(w: number, h: number, pieces: readonly Piece[], order = pieces.map((_, i) => i).sort((a, b) => pieces[b].h - pieces[a].h || a - b)): Packed {
  const rows: { y: number; h: number; x: number }[] = [];
  const out: Packed = { placed: [], missed: [] };
  for (const index of order) {
    const { w: pw, h: ph } = pieces[index];
    let line = rows.find((r) => r.h >= ph && r.x + pw <= w);
    if (!line) {
      const y = rows.length ? rows.at(-1)!.y + rows.at(-1)!.h : 0;
      if (y + ph > h || pw > w) {
        out.missed.push(index);
        continue;
      }
      rows.push((line = { y, h: ph, x: 0 }));
    }
    out.placed.push({ index, turned: false, x: line.x, y: line.y, w: pw, h: ph });
    line.x += pw;
  }
  return out;
}

/** 한 줄짜리 문제. 무게만 보고 가방 수를 줄인다. 비교용. */
export type Line = "first" | "best" | "next";
export function pack1d(sizes: readonly number[], room: number, how: Line, sorted = false): number[][] {
  const bins: number[][] = [];
  const left: number[] = [];
  for (const size of sorted ? [...sizes].sort((a, b) => b - a) : sizes) {
    let at = -1;
    if (how === "next") at = left.length && left.at(-1)! >= size - 1e-9 ? left.length - 1 : -1;
    else
      for (let i = 0; i < left.length; i++) {
        if (left[i] < size - 1e-9) continue;
        if (how === "first") {
          at = i;
          break;
        }
        if (at < 0 || left[i] < left[at]) at = i;
      }
    if (at < 0) {
      bins.push([]);
      left.push(room);
      at = bins.length - 1;
    }
    bins[at].push(size);
    left[at] -= size;
  }
  return bins;
}
