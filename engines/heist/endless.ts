import { createRandom } from "../random.ts";
import type { GuardSpec, Level, Thing } from "./level.ts";
import { Pilot, Stuck, type Order } from "./pilot.ts";
import { Sim } from "./sim.ts";
import { WON } from "./state.ts";
import { ENERGY, KIT, REWIND, type Ability, type Kit } from "./tuning.ts";

/** 방 하나. 왼쪽 가운데로 들어와 오른쪽 가운데로 나간다. 풀이를 함께 적어 두어 붙인 뒤에도 정말 풀리는지 돌려 본다. */
export interface Room {
  id: string;
  /** 이 방을 지나는 데 되감기가 드는가. */
  time: boolean;
  from: number;
  map: readonly string[];
  things: Readonly<Record<string, Thing>>;
  guards?: readonly GuardSpec[];
  route: readonly Order[];
}
const plate: Thing = { type: "plate" };
const mark: Thing = { type: "mark" };
const gem: Thing = { type: "gem" };
const beam = (dir: number, on: number, off: number, phase = 0): Thing => ({ type: "laser", dir, on, off, phase });
export const TALL = 9;
/** 방의 문턱. 풀이의 마지막은 늘 여기를 넘는다. */
export const ROOMS: readonly Room[] = [
  {
    id: "plates", time: true, from: 1,
    map: ["##########", ".a...o...#", ".......g.#", "...%.....#", "..,,,,,,,D", "...=.....#", ".........#", ".b...o...#", "##########"],
    things: { a: plate, b: plate, g: gem, D: { type: "door", need: "ab", latch: true } },
    route: [{ go: "a" }, { wait: 90 }, { back: 150 }, { go: "b" }, { until: "ab" }, { go: "g" }],
  },
  {
    id: "beams", time: false, from: 1,
    map: ["##A###B##C##", "...........#", "....o...o..#", "...........#", "..,,,,,,,,,.", "...........#", "....o...o..#", "..........g#", "############"],
    things: { A: beam(2, 1.3, 1.3), B: beam(2, 1.3, 1.3, 1.1), C: beam(2, 1.1, 1.4, 0.4), g: gem },
    route: [{ go: [1.4, 4.5] }, { gap: "A" }, { go: [4.5, 4.5] }, { gap: "B" }, { go: [7.8, 5.5] }, { gap: "C" }, { go: "g" }, { gap: "C" }],
  },
  {
    id: "timer", time: true, from: 2,
    map: ["#############", "s....o......#", ".......o....#", "...=........#", "..,,,,,,,,,,D", "...=........#", ".......o..g.#", ".....o......#", "#############"],
    things: { s: { type: "switch", secs: 1.5 }, g: gem, D: { type: "door", need: "s", latch: true } },
    route: [{ go: "s" }, { act: true }, { wait: 20 }, { back: 90 }, { go: "g" }],
  },
  {
    id: "patrol", time: false, from: 2,
    map: ["#####c#####", "....,.....#", ".p..,.....#", "....o...g.#", "..,,,,,,,,.", "....o.....#", "....,...q.#", "....,.....#", "#####c#####"],
    things: { p: mark, q: mark, g: gem },
    guards: [{ kind: "watcher", path: "pq", pause: 0.8 }],
    route: [{ slip: "!", via: "g" }],
  },
  {
    id: "shade", time: true, from: 3,
    map: ["######A#####", "...........#", "...........#", ".p....#..g.#", "..,,,,,,,,,.", "...o..#....#", "...........#", "...........#", "############"],
    things: { A: { type: "laser", dir: 2, need: "!p", floor: true }, p: plate, g: gem },
    route: [{ go: "p" }, { wait: 170 }, { back: 200 }, { go: [4.8, 1.8] }, { until: "p" }, { go: "g" }],
  },
  {
    id: "ferry", time: true, from: 3,
    map: ["#############", "....~~~~~...#", "....~~~~~...#", "....~~~~~.g.#", "...P~~~~Q,,,.", "....~~~~~...#", ".a..~~~~~...#", "....~~~~~...#", "#############"],
    things: { P: { type: "platform", to: "Q", secs: 1.6, wait: 0.8, need: "a" }, Q: mark, a: plate, g: gem },
    route: [{ go: "a" }, { wait: 210 }, { back: 240 }, { to: "P" }, { when: (s) => s.s[5] > 8.3 + s.shift }, { to: "g" }],
  },
  {
    id: "crate", time: false, from: 1,
    map: ["##########", ".....o...#", ".........#", "....q..g.#", "..,,,,,,,D", "....B....#", ".........#", ".....o...#", "##########"],
    things: { B: { type: "crate" }, q: plate, g: gem, D: { type: "door", need: "q", latch: true } },
    route: [{ go: [4.5, 6.6] }, { to: [4.5, 4.45] }, { until: "q" }, { go: "g" }],
  },
  {
    id: "mirror", time: false, from: 2,
    map: ["##########", "....o....#", ".........#", ".........#", "..,,,,,,,D", ".........#", ".........#", "J...m..g.#", "####v#####"],
    things: { J: { type: "laser", dir: 0, light: true }, m: { type: "mirror", dir: 0 }, v: { type: "receiver" }, g: gem, D: { type: "door", need: "v", latch: true } },
    route: [{ go: [4.5, 6.5] }, { spin: "v" }, { go: "g" }],
  },
  {
    id: "drone", time: false, from: 4,
    map: ["#####c######", "....,......#", ".p..,....q.#", "....,......#", "..,,,,,,,,,.", "...=.o.=...#", "....,....g.#", "....,....r.#", "#####c######"],
    things: { p: mark, q: mark, r: mark, g: gem },
    guards: [{ kind: "seeker", path: "pqr", pause: 1 }],
    route: [{ slip: "!", via: "g" }],
  },
  {
    id: "warden", time: false, from: 5,
    map: ["#############", "......o.....#", "............#", "...o.....o..#", "..,,,,w,,,,,.", "...o.....o..#", "............#", "......o...g.#", "#############"],
    things: { w: mark, g: gem },
    guards: [{ kind: "sentinel", path: "w", face: 6, scan: 200, zone: 5 }],
    route: [{ slip: "!", via: "g" }],
  },
];

/** 아래위를 뒤집는다. 방향도 함께 뒤집어야 빛이 벽 속으로 들어가지 않는다. */
const flipWay = (d: number) => (8 - d) % 8;
export interface Stage {
  level: Level;
  route: Order[];
  rooms: string[];
}
/** 방을 골라 이어 붙인다. 되감기가 드는 방은 가진 힘으로 풀 수 있는 만큼만 넣는다. */
export function compose(seed: number, depth: number, kit: Kit, energy: number): Stage {
  const random = createRandom(seed * 7919 + depth * 104729);
  const pool = ROOMS.filter((r) => r.from <= depth);
  const count = Math.min(4, 2 + Math.floor((depth - 1) / 3));
  const picks: Room[] = [];
  let time = Math.max(1, Math.floor(energy / 5));
  while (picks.length < count) {
    const r = pool[random.int(pool.length)];
    if (picks.includes(r) || (r.time && time < 1)) continue;
    if (r.time) time--;
    picks.push(r);
  }
  // 과거의 나와 함께할 방이 하나는 있어야 이 게임이다.
  if (!picks.some((r) => r.time)) picks[random.int(count)] = pool.filter((r) => r.time)[random.int(pool.filter((r) => r.time).length)];
  const rows = ["#####", "#...#", "#...#", "#...#", "#@,,.", "#...#", "#...#", "#...#", "#####"];
  const things: Record<string, Thing> = {};
  const guards: GuardSpec[] = [];
  const route: Order[] = [];
  let next = 0xe000;
  picks.forEach((room) => {
    const flip = random() < 0.5;
    const names = new Map(Object.keys(room.things).map((k) => [k, String.fromCharCode(next++)]));
    const re = (text: string) => [...text].map((c) => names.get(c) ?? c).join("");
    const dx = rows[0].length;
    const map = flip ? [...room.map].reverse() : room.map;
    map.forEach((line, y) => (rows[y] += re(line)));
    for (const [k, t] of Object.entries(room.things)) {
      let thing = t;
      if ("need" in thing && thing.need) thing = { ...thing, need: re(thing.need) } as Thing;
      if (thing.type === "platform") thing = { ...thing, to: re(thing.to) };
      if (flip && (thing.type === "laser" || thing.type === "mirror")) thing = { ...thing, dir: flipWay(thing.dir) } as Thing;
      things[names.get(k)!] = thing;
    }
    for (const g of room.guards ?? []) guards.push({ ...g, path: re(g.path), face: flip && g.face !== undefined ? (flipWay(g.face) as GuardSpec["face"]) : g.face });
    const move = (at: string | [number, number]): string | [number, number] =>
      typeof at !== "string" ? [at[0] + dx, flip ? TALL - at[1] : at[1]] : at === "!" ? [dx + room.map[0].length + 0.5, 4.5] : re(at);
    for (const o of room.route) {
      if ("go" in o) route.push({ ...o, go: move(o.go) });
      else if ("to" in o) route.push({ ...o, to: move(o.to) });
      else if ("slip" in o) route.push({ ...o, slip: move(o.slip), via: o.via && re(o.via) });
      else if ("until" in o) route.push({ until: re(o.until) });
      else if ("spin" in o) route.push({ spin: re(o.spin) });
      else if ("gap" in o) route.push({ gap: re(o.gap) });
      else if ("when" in o) {
        const { when } = o;
        route.push({ when: (s) => ((s.shift = dx), when(s)) });
      } else route.push(o);
    }
    route.push({ go: move("!") });
  });
  ["#####", "....#", "....#", "..%.#", ",,X.#", "....#", "....#", "....#", "#####"].forEach((line, y) => (rows[y] += line));
  const crystal = String.fromCharCode(next++);
  things[crystal] = { type: "crystal" };
  rows[1] = `#..${crystal}${rows[1].slice(4)}`;
  route.push({ go: "X" });
  const themes = ["gallery", "hall", "vault", "clock"] as const;
  return {
    level: {
      id: `e${seed}-${depth}`, name: `${depth}번째 방문`, goal: "보석을 모두 챙겨 달빛 문으로 나가요",
      map: rows, things, guards, slots: kit.slots, energy, par: 14 + picks.length * 7, rewinds: picks.filter((r) => r.time).length, theme: themes[(depth - 1) % 4],
    },
    route,
    rooms: picks.map((r) => r.id),
  };
}
export interface Proof {
  ok: boolean;
  why?: string;
  ticks: number;
}
/** 고른 능력을 하나도 쓰지 않고 처음 가진 힘만으로 풀어 본다. */
export function prove(stage: Stage): Proof {
  const sim = new Sim(stage.level, KIT);
  try {
    new Pilot(sim).run(stage.route);
  } catch (e) {
    if (!(e instanceof Stuck)) throw e;
    return { ok: false, why: e.message, ticks: sim.tick };
  }
  return { ok: sim.status === WON, ticks: sim.tick };
}
/** 풀리는 판이 나올 때까지 씨앗을 옮긴다. 같은 씨앗은 누구에게나 같은 판이다. */
export function stage(seed: number, depth: number, kit: Kit = KIT, energy = ENERGY): Stage & { tries: number } {
  for (let i = 0; ; i++) {
    const made = compose(seed + i * 9973, depth, kit, energy);
    if (i > 20) throw new Error("풀리는 판을 만들지 못했어요");
    if (prove({ ...made, level: { ...made.level, energy: ENERGY } }).ok) return { ...made, tries: i + 1 };
  }
}

export interface Perk {
  id: string;
  name: string;
  note: string;
  most: number;
  take: (run: Kit & { energy: number }) => void;
}
const ability = (a: Ability, name: string, note: string): Perk => ({ id: a, name, note, most: 1, take: (r) => void (r.ability = a) });
export const PERKS: readonly Perk[] = [
  { id: "rewind", name: "긴 되감기", note: "한 번에 1초 더 되감아요", most: 3, take: (r) => void (r.rewind += 60) },
  { id: "energy", name: "깊은 태엽", note: "시간 에너지를 3초 더 가져가요", most: 4, take: (r) => void (r.energy += 3) },
  { id: "linger", name: "긴 여운", note: "분신이 1.5초 더 머물러요", most: 3, take: (r) => void (r.linger += 1.5) },
  { id: "slot", name: "역설", note: "분신을 하나 더 둘 수 있어요", most: 2, take: (r) => void r.slots++ },
  { id: "dash", name: "두 번째 도약", note: "대시를 한 번 더 모아 둬요", most: 2, take: (r) => void r.dashes++ },
  { id: "speed", name: "가벼운 발", note: "8% 빨리 걸어요", most: 3, take: (r) => void (r.speed += 0.08) },
  { id: "magnet", name: "보석 자석", note: "보석이 멀리서 끌려와요", most: 2, take: (r) => void (r.magnet += 0.9) },
  { id: "shadow", name: "옅은 그림자", note: "경비가 25% 늦게 알아채요", most: 3, take: (r) => void (r.notice *= 1.25) },
  { id: "regen", name: "되감기는 태엽", note: "에너지가 10초마다 1초씩 차올라요", most: 2, take: (r) => void (r.regen += 0.1) },
  ability("freeze", "멈춤", "Q로 2초 동안 경비와 장치를 멈춰요"),
  ability("swap", "자리 바꾸기", "Q로 가까운 분신과 자리를 바꿔요"),
  ability("anchor", "시간 닻", "Q로 지금을 저장하고, 다시 누르면 돌아와요"),
  ability("decoy", "잔상", "Q로 경비를 끄는 잔상을 남겨요"),
  ability("overclock", "가속", "Q로 3초 동안 1.5배로 달려요"),
];
/** 고른 순서만으로 지금의 힘을 다시 계산한다. 저장할 것이 이름의 줄뿐이다. */
export function build(ids: readonly string[]) {
  const run = { ...KIT, energy: ENERGY, rewind: REWIND };
  for (const id of ids) PERKS.find((p) => p.id === id)?.take(run);
  run.slots = Math.min(3, run.slots);
  return run;
}
export function offer(seed: number, depth: number, have: readonly string[]): Perk[] {
  const random = createRandom(seed * 31 + depth * 977 + have.length);
  const left = PERKS.filter((p) => have.filter((h) => h === p.id).length < p.most);
  const out: Perk[] = [];
  while (out.length < 3 && left.length) out.push(left.splice(random.int(left.length), 1)[0]);
  return out;
}
