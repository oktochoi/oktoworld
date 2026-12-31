import { ACT_KEY, DASH_KEY, POWER_KEY, SNEAK_KEY, way, type Run, Log } from "./input.ts";
import { PIT } from "./level.ts";
import { search } from "./search.ts";
import type { Sim } from "./sim.ts";
import { D, G, PLAY, WON } from "./state.ts";

/**
 * 풀이를 사람이 읽는 말로 적어 두면 한 걸음씩의 입력으로 바꿔 준다.
 * 지도를 고쳐도 말은 그대로 두고 입력만 다시 뽑으면 된다. 시작 화면의 시범과 무한 모드의 검증도 이것이 한다.
 */
export type Order =
  | { go: string | [number, number]; sneak?: true; near?: number }
  /** 길찾기 없이 곧장. 움직이는 바닥 위를 걸을 때 쓴다. */
  | { to: string | [number, number]; sneak?: true }
  | { wait: number }
  /** 장치의 신호가 켜질(!면 꺼질) 때까지. */
  | { until: string }
  /** 레이저가 꺼진 직후까지. */
  | { gap: string }
  | { act: true }
  /** 신호가 켜질 때까지 거울을 돌린다. */
  | { spin: string }
  | { dash: string | [number, number] }
  | { power: true }
  | { back: number }
  /** 경비의 눈을 피해 가는 길을 직접 찾는다. */
  | { slip: string | [number, number]; alarm?: number; via?: string }
  | { when: (sim: Sim) => boolean };

export class Stuck extends Error {}
export class Pilot {
  readonly sim: Sim;
  readonly log = new Log();
  constructor(sim: Sim) {
    this.sim = sim;
  }
  spot(at: string | [number, number]): [number, number] {
    if (typeof at !== "string") return at;
    if (at === "X") return this.sim.plan.exit;
    const m = this.sim.plan.marks.get(at);
    if (!m) throw new Stuck(`자리 ${at}가 없어요`);
    const i = this.sim.plan.index.get(at);
    return i === undefined ? m : [this.sim.dev(i, D.x), this.sim.dev(i, D.y)];
  }
  press(code: number) {
    this.log.push(code);
    this.sim.apply(code);
  }
  /** 몸이 설 수 있는 칸만 밟는 너비 우선. */
  private map(tx: number, ty: number) {
    const { w, h, cells } = this.sim.plan;
    const out = new Float64Array(w * h).fill(Infinity);
    const start = Math.floor(ty) * w + Math.floor(tx);
    const queue = [start];
    out[start] = 0;
    for (let i = 0; i < queue.length; i++) {
      const at = queue[i];
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const [x, y] = [(at % w) + dx, Math.floor(at / w) + dy];
        const n = y * w + x;
        if (x < 0 || y < 0 || x >= w || y >= h || out[n] !== Infinity || cells[n] === PIT || !this.sim.free(x + 0.5, y + 0.5, false) || this.sim.crateAt(x + 0.5, y + 0.5, -1) >= 0) continue;
        out[n] = out[at] + 1;
        queue.push(n);
      }
    }
    return out;
  }
  run(orders: readonly Order[], limit = 1500): Run[] {
    for (const [n, o] of orders.entries()) {
      try {
        this.one(o, limit);
      } catch (e) {
        if (e instanceof Stuck) throw new Stuck(`${n}번째 ${JSON.stringify(o)}: ${e.message} (${this.sim.s[G.x].toFixed(1)}, ${this.sim.s[G.y].toFixed(1)}) 걸음 ${this.sim.tick}`);
        throw e;
      }
    }
    return this.log.runs;
  }
  private one(o: Order, limit: number) {
    const { sim } = this;
    const s = sim.s;
    const alive = () => {
      if (s[G.status] !== PLAY) throw new Stuck(s[G.status] === 1 ? `붙잡혔어요(${s[G.cause]})` : "이미 끝났어요");
    };
    if ("back" in o) return this.press(-o.back);
    alive();
    if ("act" in o) return this.press(ACT_KEY);
    if ("spin" in o) {
      for (let i = 0; !sim.holds(o.spin); i++) {
        if (i > 8) throw new Stuck("거울을 다 돌려도 켜지지 않아요");
        this.press(ACT_KEY);
        for (let k = 0; k < 6; k++) this.press(0);
      }
      return;
    }
    if ("power" in o) return this.press(POWER_KEY);
    if ("slip" in o) {
      const at = this.spot(o.slip);
      const found = search(sim, at, { weight: 2, alarm: o.alarm, via: o.via ? this.spot(o.via) : undefined });
      if (!found.codes) throw new Stuck(`길을 찾지 못했어요. 본 상태 ${found.seen}`);
      for (const c of found.codes) {
        if (s[G.status] === WON) return;
        this.press(c);
      }
      return;
    }
    if ("wait" in o) {
      for (let i = 0; i < o.wait; i++) {
        this.press(0);
        alive();
      }
      return;
    }
    if ("dash" in o) {
      const [x, y] = this.spot(o.dash);
      const d = way((x - s[G.x]) * 9, (y - s[G.y]) * 9);
      this.press(d | DASH_KEY);
      for (let i = 0; i < 10; i++) this.press(d);
      return alive();
    }
    if ("until" in o || "gap" in o || "when" in o) {
      const ok = () => ("when" in o ? o.when(sim) : "until" in o ? sim.holds(o.until) : sim.laser(sim.plan.index.get(o.gap)!) === 0);
      if ("gap" in o) for (let i = 0; ok() && i < limit; i++) this.press(0);
      for (let i = 0; !ok(); i++) {
        if (i > limit) throw new Stuck("기다려도 바뀌지 않아요");
        this.press(0);
        alive();
      }
      return;
    }
    const straight = "to" in o;
    const goal = straight ? o.to : o.go;
    const near = (!straight && o.near) || 0.16;
    const key = o.sneak ? SNEAK_KEY : 0;
    let held = 0;
    for (let i = 0; ; i++) {
      const [tx, ty] = this.spot(goal);
      const [x, y] = [s[G.x], s[G.y]];
      if (Math.hypot(tx - x, ty - y) < near || s[G.status] === 2) return;
      if (i > limit) throw new Stuck("닿지 못해요");
      let [gx, gy] = [tx, ty];
      if (!straight && (Math.floor(tx) !== Math.floor(x) || Math.floor(ty) !== Math.floor(y))) {
        const { w } = sim.plan;
        const f = this.map(tx, ty);
        const [cx, cy] = [Math.floor(x), Math.floor(y)];
        let best = f[cy * w + cx];
        if (best === Infinity) best = 1e9;
        const was = best;
        for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
          if (a && b && (f[cy * w + cx + a] === Infinity || f[(cy + b) * w + cx] === Infinity)) continue;
          const v = f[(cy + b) * w + cx + a] - (a && b ? 0.1 : 0);
          if (v < best) [best, gx, gy] = [v, cx + a + 0.5, cy + b + 0.5];
        }
        // 문이 열리는 중일 수 있으니 잠깐 기다려 본다.
        if (best === was) {
          if (++held > 90) throw new Stuck("길이 없어요");
          this.press(0);
          alive();
          continue;
        }
      }
      // 다 와서는 살금살금 걸어야 목표를 빙빙 돌지 않는다.
      this.press(way((gx - x) * 9, (gy - y) * 9) | (Math.hypot(tx - x, ty - y) < 0.4 ? SNEAK_KEY : key));
      if (s[G.status] === WON) return;
      alive();
    }
  }
}
