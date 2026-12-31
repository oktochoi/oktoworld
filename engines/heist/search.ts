import { SNEAK_KEY } from "./input.ts";
import { PIT } from "./level.ts";
import type { Sim } from "./sim.ts";
import { A, CAUGHT, G, WON } from "./state.ts";

export interface Found {
  codes: number[] | null;
  /** 펼쳐 본 상태와 만난 상태의 수. */
  seen: number;
  made: number;
}
interface Node {
  state: Float64Array;
  from: Node | null;
  code: number;
  cost: number;
}
/** 한 번에 이만큼의 걸음을 묶어 결정한다. 걸음마다 고르면 가지가 걷잡을 수 없이 늘어난다. */
export const CHUNK = 12;

/**
 * 시간까지 자리로 치는 A*. 같은 칸이라도 때가 다르면 경비가 다른 곳에 있으므로 다른 상태다.
 * 규칙을 따로 흉내 내지 않고 진짜 엔진을 굴려 이웃을 만든다.
 */
export function search(
  sim: Sim,
  [tx, ty]: [number, number],
  { alarm = 0.5, limit = 60000, weight = 1.2, chunk = CHUNK, blind = false, via }: { via?: [number, number]; alarm?: number; limit?: number; weight?: number; chunk?: number; blind?: boolean } = {},
): Found {
  const world = sim.fork();
  const guards = sim.plan.level.guards?.length ?? 0;
  const { w, h, cells } = sim.plan;
  // 벽만 알고 경비는 모르는 거리. 네 방향으로 세므로 비스듬한 길에 맞춰 0.72를 곱해 어림값으로 쓴다.
  const spread = (x: number, y: number) => {
    const far = new Float64Array(w * h).fill(Infinity);
    const queue = [Math.floor(y) * w + Math.floor(x)];
    far[queue[0]] = 0;
    for (let i = 0; i < queue.length; i++)
      for (const d of [1, -1, w, -w]) {
        const n = queue[i] + d;
        if (n < 0 || n >= far.length || far[n] !== Infinity || (cells[n] !== 0 && cells[n] !== PIT)) continue;
        far[n] = far[queue[i]] + 1;
        queue.push(n);
      }
    return far;
  };
  const want = sim.s[G.gems] + 1;
  const end = spread(tx, ty);
  const mid = via && spread(...via);
  const rest = via ? end[Math.floor(via[1]) * w + Math.floor(via[0])] : 0;
  const at = (s: Float64Array) => Math.floor(s[G.y]) * w + Math.floor(s[G.x]);
  const guess = (s: Float64Array) => (blind ? 0 : (mid && s[G.gems] < want ? mid[at(s)] + rest : end[at(s)]) * 0.72 * (60 / 3.1));
  const key = (s: Float64Array) => {
    let k = `${Math.round(s[G.x] * 2)},${Math.round(s[G.y] * 2)},${s[G.tick]},${s[G.gems]}`;
    for (let i = 0; i < guards; i++) k += `,${s[world.guard0 + i * A.size + A.state]}`;
    return k;
  };
  const heap: [number, Node][] = [];
  const push = (f: number, n: Node) => {
    let i = heap.push([f, n]) - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (heap[p][0] <= heap[i][0]) break;
      [heap[p], heap[i]] = [heap[i], heap[p]];
      i = p;
    }
  };
  const pop = () => {
    const top = heap[0][1];
    const last = heap.pop()!;
    if (heap.length) {
      heap[0] = last;
      for (let i = 0; ; ) {
        let m = i;
        for (const c of [2 * i + 1, 2 * i + 2]) if (c < heap.length && heap[c][0] < heap[m][0]) m = c;
        if (m === i) break;
        [heap[m], heap[i]] = [heap[i], heap[m]];
        i = m;
      }
    }
    return top;
  };
  const seen = new Set<string>();
  const root: Node = { state: sim.s.slice(), from: null, code: 0, cost: 0 };
  push(guess(root.state), root);
  seen.add(key(root.state));
  let opened = 0;
  while (heap.length && opened < limit) {
    const node = pop();
    opened++;
    const s = node.state;
    if (((!via || s[G.gems] >= want) && Math.hypot(s[G.x] - tx, s[G.y] - ty) < 0.45) || s[G.status] === WON) {
      const codes: number[] = [];
      for (let n = node; n.from; n = n.from) for (let i = 0; i < chunk; i++) codes.push(n.code);
      return { codes: codes.reverse(), seen: opened, made: seen.size };
    }
    for (let a = 0; a <= 16; a++) {
      const code = a === 0 ? 0 : a <= 8 ? (a - 1) * 4 + 1 : ((a - 9) * 4 + 1) | SNEAK_KEY;
      world.set(s, sim.ledger, sim.cast);
      for (let i = 0; i < chunk && world.status === 0; i++) world.step(code);
      if (world.status === CAUGHT) continue;
      let loud = false;
      for (let i = 0; i < guards; i++) if (world.guard(i, A.gauge) > alarm && world.guard(i, A.prey) === 0) loud = true;
      if (loud || guess(world.s) === Infinity) continue;
      const k = key(world.s);
      if (seen.has(k)) continue;
      seen.add(k);
      const cost = node.cost + chunk;
      push(cost + guess(world.s) * weight, { state: world.s.slice(), from: node, code, cost });
    }
  }
  return { codes: null, seen: opened, made: seen.size };
}
