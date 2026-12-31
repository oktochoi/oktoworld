import type { Random } from "../random.ts";
import { HIDES, PROPS, facility, cellOf, roomAt } from "./map.ts";
import type { Game } from "./game.ts";

/** 놀라게 하는 일. 게임을 끝내는 일은 하나도 없다. */
export type ScareId = "shadow" | "blink" | "steps" | "knock" | "slam" | "rumble" | "vanish" | "radio" | "vent" | "corner" | "announce" | "blackout" | "phone" | "breath";
export interface Scare {
  id: ScareId;
  /** 다시 나오기까지의 시간(초). */
  rest: number;
  weight: number;
  /** 이보다 무서움 설정이 낮으면 나오지 않는다. 1이 가장 약하다. */
  level: 1 | 2 | 3;
  when(g: Game): boolean;
  /** 일어난 자리. 없으면 플레이어 둘레. */
  spot?(g: Game, random: Random): [number, number] | null;
  /** 괴물도 듣는 소리라면 그 크기. */
  noise?: number;
}
const ahead = (g: Game, near: number, far: number, random: Random): [number, number] | null => {
  for (let i = 0; i < 14; i++) {
    const a = g.player.yaw + (random() - 0.5) * 0.5;
    const d = near + random() * (far - near);
    const [x, y] = [g.player.x + Math.sin(a) * d, g.player.y - Math.cos(a) * d];
    if (x > 0 && y > 0 && !facility.wall[cellOf(x, y)] && !facility.blocked[cellOf(x, y)] && g.clear(x, y)) return [x, y];
  }
  return null;
};
const behind = (g: Game, random: Random): [number, number] | null => {
  for (let i = 0; i < 14; i++) {
    const a = g.player.yaw + Math.PI + (random() - 0.5) * 1.6;
    const d = 3 + random() * 6;
    const [x, y] = [g.player.x + Math.sin(a) * d, g.player.y - Math.cos(a) * d];
    if (x > 0 && y > 0 && !facility.wall[cellOf(x, y)]) return [x, y];
  }
  return null;
};
const far = (g: Game) => Math.hypot(g.creature.x - g.player.x, g.creature.y - g.player.y) > 9;
const hall = (g: Game) => ["west", "east", "north", "south", "pipes", "shaft"].includes(roomAt(g.player.x, g.player.y)?.id ?? "");
export const SCARES: readonly Scare[] = [
  { id: "shadow", rest: 110, weight: 1.3, level: 2, when: (g) => hall(g) && far(g), spot: (g, r) => ahead(g, 7, 13, r) },
  { id: "blink", rest: 45, weight: 1.4, level: 1, when: (g) => g.player.lit },
  { id: "steps", rest: 50, weight: 1.2, level: 1, when: far, spot: behind },
  { id: "knock", rest: 60, weight: 1.1, level: 1, when: (g) => !hall(g), spot: behind, noise: 46 },
  { id: "slam", rest: 90, weight: 1.1, level: 2, when: (g) => g.doors.some((d, i) => d.want && !d.locked && g.passed(i)), noise: 50 },
  { id: "rumble", rest: 100, weight: 0.8, level: 1, when: (g) => g.lift.state === "idle", spot: () => [18.5, 2], noise: 42 },
  { id: "vanish", rest: 80, weight: 0.8, level: 2, when: (g) => PROPS.some((p, i) => p.loose && !g.gone.has(i) && Math.hypot(p.x - g.player.x, p.y - g.player.y) > 6) },
  { id: "radio", rest: 75, weight: 1, level: 1, when: () => true, spot: behind, noise: 38 },
  { id: "vent", rest: 85, weight: 1, level: 1, when: hall, spot: (g, r) => ahead(g, 3, 7, r), noise: 48 },
  { id: "corner", rest: 95, weight: 1, level: 3, when: (g) => far(g) && g.player.lit, spot: (g, r) => ahead(g, 5, 9, r) },
  { id: "announce", rest: 130, weight: 0.8, level: 1, when: (g) => g.time > 40 },
  { id: "blackout", rest: 150, weight: 0.7, level: 2, when: (g) => g.power },
  { id: "phone", rest: 160, weight: 0.7, level: 2, when: (g) => Math.hypot(g.player.x - 5, g.player.y - 3) > 6, spot: () => [4.4, 2.6], noise: 44 },
  { id: "breath", rest: 100, weight: 0.8, level: 3, when: (g) => g.player.hidden !== null && HIDES.length > 0 && far(g), spot: (g) => [g.player.x, g.player.y] },
];

/** 잔잔함과 긴장을 번갈아 둔다. 괴물이 가까우면 끼어들지 않는다. */
export class Director {
  wait = 22;
  readonly last = new Map<ScareId, number>();
  private before: ScareId | null = null;
  private readonly random: Random;
  /** 0이면 끈다. */
  strength: number;
  constructor(random: Random, strength: number) {
    this.random = random;
    this.strength = strength;
  }
  step(dt: number, g: Game): { scare: Scare; x: number; y: number } | null {
    if (!this.strength || (this.wait -= dt) > 0) return null;
    this.wait = 3;
    if (g.creature.alert > 45 || g.creature.mood === "CHASE") return null;
    const open = SCARES.filter((s) => s.level <= this.strength && s.id !== this.before && g.time - (this.last.get(s.id) ?? -1e3) > s.rest && s.when(g));
    if (!open.length) return null;
    let at = this.random() * open.reduce((s, o) => s + o.weight, 0);
    const scare = open.find((o) => (at -= o.weight) <= 0) ?? open[0];
    const spot = scare.spot ? scare.spot(g, this.random) : ([g.player.x, g.player.y] as [number, number]);
    if (!spot) return null;
    this.last.set(scare.id, g.time);
    this.before = scare.id;
    this.wait = 16 + this.random() * 20 - this.strength * 3;
    return { scare, x: spot[0], y: spot[1] };
  }
}
