import { createRandom, type Random } from "../random.ts";
import { cos, sin, tan } from "./exact.ts";
import type { P } from "./geometry.ts";
import { box, W, type Fall, type Item, type Level, type Theme } from "./level.ts";
import type { InkId } from "./materials.ts";
import { Sim } from "./sim.ts";
import { costOf, refine, type Stroke } from "./stroke.ts";

/** 만드는 법이 바뀌면 올린다. 같은 날짜라도 판이 달라진다. */
export const MAKER = 1;
type Draft = Pick<Level, "aim" | "time" | "goal" | "idea" | "inks" | "octos" | "items"> & { tries: Stroke[][]; theme: Theme; name: string };
const draw = (ink: InkId, points: readonly P[], tick = 0): Stroke => ({ ink, points: refine(points).line, tick });
const dome = (x: number, y: number, rx: number, ry: number): P[] => Array.from({ length: 23 }, (_, i) => [x - cos((i / 22) * Math.PI) * rx, y + sin((i / 22) * Math.PI) * ry]);
const land = (...p: P[]): Item => ({ t: "land", look: "earth", p });
const island = (x: number, w: number, y: number): Item => land([x - w / 2, y], [x - w * 0.42, y - 0.9], [x, y - 1.5], [x + w * 0.42, y - 0.9], [x + w / 2, y]);
const between = (r: Random, a: number, b: number) => a + (b - a) * r();

/** 떨어지는 것에서 지키기. */
function shelter(r: Random, d: number): Draft {
  const twins = d > 0.35 && r() < 0.45;
  const fall: Fall = d < 0.2 ? "drop" : (["drop", "hail", "rock"] as const)[r.int(d > 0.5 ? 3 : 2)];
  const floating = r() < 0.6;
  const y = between(r, 2, 4);
  const spots = twins ? [between(r, 2, 2.8), between(r, 7.2, 8)] : [between(r, 3, 7)];
  const wide = between(r, 3.6, 2.8);
  const items: Item[] = floating ? [...spots.map((x) => island(x, wide, y)), { t: "sea", y: 0.4 }] : [box(-7, -3, 24, y + 3)];
  for (const x of spots) items.push({ t: "cloud", x, y: 9.6, w: between(r, 0.6, 1.8), fall, from: between(r, 0.4, 1), to: 5.6, every: fall === "drop" ? 0.2 : fall === "hail" ? between(r, 1, 0.7) : between(r, 2.4, 1.6), ...(fall === "rock" ? { r: 0.32 } : {}) });
  return {
    name: twins ? "두 섬의 하늘" : "머리 위의 구름", theme: fall === "drop" ? "meadow" : "sky", aim: "survive", time: 7, inks: ["normal", "rubber"], items,
    goal: twins ? "두 옥토를 함께 지켜요" : "떨어지는 것에서 옥토를 지켜요", idea: "두 발이 땅에 닿는 둥근 지붕은 위에서 온 힘을 양쪽으로 나눠요.",
    octos: spots.map((x) => ({ x, y: y + 0.42 })),
    tries: [[1, 1.35], [1.15, 1.5], [0.9, 1.2]].map(([rx, ry]) => spots.map((x) => draw("normal", dome(x, y + 0.12, rx, ry)))),
  };
}
/** 비탈에서 굴러오는 것. */
function roll(r: Random, d: number): Draft {
  const high = between(r, 4.6, 6);
  const foot = between(r, 3.6, 4.6);
  const x = between(r, 7, 8.2);
  const n = d > 0.5 && r() < 0.5 ? 2 : 1;
  const items: Item[] = [land([-7, -3], [17, -3], [17, 2], [foot, 2], [foot - 0.7, 2.35], [foot - 2.2, high - 0.6], [foot - 2.9, high], [-7, high + 0.2])];
  for (let i = 0; i < n; i++) items.push({ t: "rock", x: 0.7, y: high + 0.62 + i * 0.1, r: between(r, 0.36, 0.48 + d * 0.08), vx: between(r, 1.8, 2.4), ...(i ? { at: 1.6 } : {}) });
  const wedge = (at: number, h: number, w: number) => [draw("normal", [[at - w, 2.12], [at, 2.12 + h], [at + w, 2.12], [at - w, 2.12]])];
  const mid = (foot + x) / 2;
  return {
    name: n > 1 ? "연달아 굴러와요" : "비탈의 바위", theme: "dusk", aim: "survive", time: 8, inks: ["normal", "steel"], items,
    goal: "굴러오는 바위에서 옥토를 지켜요", idea: "아래가 넓은 모양은 옆에서 밀어도 잘 넘어가지 않아요.",
    octos: [{ x, y: 2.42 }],
    tries: [[draw("normal", [[mid - 0.7, 2.12], [mid, 3.3], [mid + 0.7, 2.12]])], wedge(mid, 1.1, 0.8), wedge(mid - 0.3, 1.5, 0.9), [draw("normal", dome(x, 2.12, 1.05, 1.4))], [draw("steel", [[mid - 0.6, 2.12], [mid, 3.2], [mid + 0.6, 2.12]])]],
  };
}
/** 끊어진 길 잇기. */
function gap(r: Random, d: number): Draft {
  const wide = between(r, 1.8, 2.6 + d * 1.6);
  const a = between(r, 2.6, 3.4);
  const b = a + wide;
  const y1 = between(r, 3, 4.4);
  const y2 = y1 + between(r, -0.7, 0.35 + d * 0.5);
  const items: Item[] = [land([-7, -3], [a - 0.2, -3], [a, y1 - 0.6], [a, y1], [-7, y1]), land([b, y2], [b, y2 - 0.6], [b + 0.2, -3], [17, -3], [17, y2]), { t: "nest", x: Math.min(9.2, b + between(r, 1.4, 2.2)), y: y2 }, { t: "sea", y: 1 }];
  if (d > 0.4 && r() < 0.6) items.push({ t: "thorn", x: (a + b) / 2, y: Math.max(y1, y2) + between(r, 2.3, 2.8), w: 1.2, down: true });
  const board = (over: number, lift: number) => [draw("normal", [[a - over, y1 + 0.13], [a + 0.15, y1 + 0.15 + lift], [b - 0.15, y2 + 0.15 + lift], [b + over, y2 + 0.13]])];
  return {
    name: "끊어진 길", theme: "meadow", aim: "reach", time: 14, inks: ["normal", "steel"], items,
    goal: "길을 이어 옥토를 둥지로 보내요", idea: "양쪽 땅에 넉넉히 걸친 선은 무게를 둘로 나눠 받아요.",
    octos: [{ x: 1, y: y1 + 0.42, walk: 1 }],
    tries: [board(0.7, 0), board(0.5, 0), board(1, 0.05), board(0.8, 0.12)],
  };
}
/** 풍선으로 오르기. */
function lift(r: Random, d: number): Draft {
  const x = between(r, 3, 7);
  const y = between(r, 1, 2);
  const top = between(r, 6.4, 7.8);
  const windy = d > 0.45 && r() < 0.6;
  const push = windy ? between(r, 0.6, 1.2) * (x < 5 ? 1 : -1) : 0;
  const items: Item[] = [box(-7, -3, 24, y + 3), { t: "basket", x, y: y + 0.58 }, { t: "nest", x, y: top }];
  for (const s of [-1, 1]) items.push({ t: "thorn", x: x + s * between(r, 2, 2.7), y: between(r, 4.6, 6), w: 1.3 });
  if (push) items.push({ t: "wind", x: 5, y: 5, w: 12, h: 3, push, from: 0, to: 14 });
  const ring = (q: number) => [draw("balloon", [[x, y + 1.8] as P, ...Array.from({ length: 21 }, (_, i): P => [x + sin((i / 20) * Math.PI * 2) * q, y + 2.1 + q - cos((i / 20) * Math.PI * 2) * q])])];
  return {
    name: windy ? "바람 부는 하늘길" : "하늘로 가는 바구니", theme: "sky", aim: "reach", time: 14, inks: ["normal", "balloon"], items,
    goal: "풍선을 고리에 이어 둥지까지 올라가요", idea: "떠받치는 힘이 무게보다 커야 떠올라요. 풍선 잉크를 고리에 닿게 그려요.",
    octos: [{ x, y: y + 0.95 }],
    tries: [ring(0.42), ring(0.5), ring(0.6), ring(0.75)],
  };
}
/** 튕겨서 종 울리기. */
function chime(r: Random): Draft {
  const x = between(r, 1.8, 3);
  const bx = x + between(r, 3, 4.6);
  const by = between(r, 4.6, 6.6);
  const items: Item[] = [box(-7, -3, 24, 5), { t: "ball", x, y: 10.2, r: 0.34 }, { t: "bell", x: bx, y: by, opens: "a" }, { t: "cage", x: Math.min(8.9, bx + between(r, 1.2, 2)), y: 2, id: "a" }];
  const cage = items[3] as Extract<Item, { t: "cage" }>;
  const tries: Stroke[][] = [];
  for (let deg = 8; deg <= 30; deg += 1.5) {
    const s = tan((deg * Math.PI) / 180) * 1.1;
    tries.push([draw("rubber", [[x - 0.55, 2.12], [x - 0.55, 2.3 + s], [x + 0.55, 2.3], [x + 0.55, 2.12]])]);
  }
  return { name: "튕겨서 댕댕", theme: "dusk", aim: "free", time: 12, inks: ["normal", "rubber"], items, goal: "공을 튕겨 종을 울려요", idea: "비스듬한 면에 부딪힌 공은 거울에 비친 빛처럼 꺾여요.", octos: [{ x: cage.x, y: 2.42 }], tries };
}
/** 바람 버티기. */
function gust(r: Random, d: number): Draft {
  const y = between(r, 2.4, 3.6);
  const x = between(r, 4.6, 5.4);
  const wide = between(r, 6.4, 5.4);
  const push = between(r, 7.5, 9 + d * 2);
  const stop = x - between(r, 1, 1.3);
  const items: Item[] = [island(5, wide, y), { t: "land", look: "stone", p: [[stop - 0.2, y], [stop + 0.2, y], [stop + 0.12, y + 0.28], [stop - 0.12, y + 0.28]] }, { t: "wind", x: 5, y: 5.5, w: 12, h: 11, push, from: 0.8, to: 7.4 }, { t: "sea", y: 0.4 }];
  if (d > 0.4 && r() < 0.5) items.push({ t: "cloud", x, y: 9.6, w: 1, fall: "hail", from: 1, to: 6, every: 1.1 });
  return {
    name: "버티는 섬", theme: "sky", aim: "survive", time: 8, inks: ["normal", "steel"], items,
    goal: "바람에 날려 가지 않게 지켜요", idea: "앞을 막으면 바람은 뒤로 오지 못해요. 무겁거나 기댈 곳이 있어야 해요.",
    octos: [{ x, y: y + 0.42 }],
    tries: [[draw("steel", [[stop - 0.32, y + 0.12], [stop - 0.32, y + 1.3]])], [draw("steel", dome(x, y + 0.12, 0.85, 1.25))], [draw("steel", dome(x, y + 0.12, 1.1, 1.4))]],
  };
}
/** 지렛대로 올리기. */
function lever(r: Random): Draft {
  const a = -between(r, 0.28, 0.36);
  const x = between(r, 4.8, 5.2);
  const wall = x + 2.5 * cos(a) + 0.24;
  const y = 2.4 + 2.5 * sin(-a) - between(r, 0.02, 0.2);
  const items: Item[] = [box(-7, -3, 24, 4.4), { t: "plank", x, y: 2.4, w: 5, a, pin: true, stiff: 0.05, limit: -a }, { t: "land", look: "stone", p: [[wall, 1.4], [17, 1.4], [17, y], [wall, y]] }, { t: "nest", x: 9, y }];
  return {
    name: "번쩍 드는 널", theme: "dusk", aim: "reach", time: 12, inks: ["normal", "steel"], items,
    goal: "널을 기울여 옥토를 위로 올려요", idea: "한쪽이 무거워지면 반대쪽이 올라가요. 받침에서 멀수록 힘이 세요.",
    octos: [{ x: x + 1.4, y: 2.7, walk: 1 }],
    tries: [[0.8, 5], [1.1, 5.4], [1.5, 5]].map(([w, h]) => [draw("steel", [[x - 2.2, h], [x - 2.2 + w, h]])]),
  };
}
const flip = (p: P): P => [W - p[0], p[1]];
/** 왼쪽과 오른쪽을 바꾼다. 같은 틀에서도 다른 손놀림이 필요하다. */
export function mirror(d: Draft): Draft {
  const items = d.items.map((i): Item => {
    if (i.t === "land") return { ...i, p: i.p.map(flip) };
    if (i.t === "bridge") return { ...i, x1: W - i.x2, x2: W - i.x1, holes: i.holes.map((h) => i.n - 1 - h) };
    if (i.t === "sea" || i.t === "bolt") return i;
    if (i.t === "wind") return { ...i, x: W - i.x, push: -i.push };
    if (i.t === "plank") return { ...i, x: W - i.x, a: -(i.a ?? 0) };
    if (i.t === "rock" || i.t === "ball") return { ...i, x: W - i.x, vx: -(i.vx ?? 0) };
    if (i.t === "cannon") return { ...i, x: W - i.x, a: Math.PI - i.a };
    return { ...i, x: W - i.x };
  });
  return { ...d, items, octos: d.octos.map((o) => ({ ...o, x: W - o.x, ...(o.walk ? { walk: -o.walk as 1 | -1 } : {}) })), tries: d.tries.map((t) => t.map((s) => ({ ...s, points: s.points.map(flip) }))) };
}
export function play(level: Level, strokes: readonly Stroke[], most = 1500) {
  const sim = new Sim(level, strokes.filter((s) => !s.tick));
  const later = strokes.filter((s) => s.tick);
  while (sim.status === "run" && sim.tick < most) {
    for (const s of later) if (s.tick === sim.tick) sim.draw(s);
    sim.step();
    sim.events = [];
  }
  return sim;
}
export interface Made {
  level: Level;
  solution: Stroke[];
  /** 버린 판의 수. */
  rejected: number;
}
const MAKERS = [shelter, roll, gap, lift, chime, gust, lever];
/**
 * 씨앗 하나로 판을 만든다. 그리지 않으면 지고, 준비한 풀이 가운데 하나로는 이기는 판만 내보낸다.
 * depth가 오르면 폭이 좁아지고 함께 오는 것이 늘어난다.
 */
export function make(seed: number, depth = 3): Made {
  const r = createRandom(seed);
  const d = Math.min(1, depth / 12);
  for (let rejected = 0; ; rejected++) {
    // 앞의 틀과 겹치지 않게 깊이로 돌린다. 버려지면 다음 틀로 넘어간다.
    const make = MAKERS[(r.int(MAKERS.length) + rejected) % MAKERS.length];
    let draft = make(r, d);
    if (r() < 0.5) draft = mirror(draft);
    const base: Level = { id: `s${seed}`, name: draft.name, theme: draft.theme, goal: draft.goal, idea: draft.idea, aim: draft.aim, time: draft.time, ink: 30, par: 30, strokes: 4, inks: draft.inks, octos: draft.octos, items: draft.items, special: { k: "strokes", n: Math.max(1, draft.tries[0].length) } };
    if (rejected < 40 && play(base, []).status === "won") continue;
    const probe = new Sim(base);
    for (const solution of draft.tries) {
      if (solution.some((s) => s.points.some((p, i) => i > 0 && !probe.free(s.points[i - 1], p)))) continue;
      if (play(base, solution).status !== "won") continue;
      const cost = solution.reduce((s, k) => s + costOf(k), 0);
      const round = (v: number) => Math.round(v * 10) / 10;
      return { level: { ...base, ink: round(cost * (2.1 - d * 0.6) + 0.4), par: round(cost * (1.2 - d * 0.1) + 0.05) }, solution, rejected };
    }
    if (rejected > 60) throw new Error("판을 만들지 못했다");
  }
}
/** 날짜로 만드는 씨앗. 같은 날에는 모두 같은 판이다. */
export const daySeed = (day: string) => (Number(day.replaceAll("-", "")) * 31 + MAKER * 7919) % 1e9;
