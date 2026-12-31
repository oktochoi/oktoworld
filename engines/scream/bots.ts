import { DOORS, HIDES, facility } from "./map.ts";
import { STILL, type Controls, type Game } from "./game.ts";
import { route } from "./nav.ts";

/**
 * 가상의 사람. 물건이 어디 있는지 알고 있다는 점이 사람과 다르다. 풀 수 있는 판인지와 난이도의 흐름을 볼 때만 쓴다.
 */
export class Bot {
  readonly c: Controls = { ...STILL };
  private path: number[] = [];
  private to: [number, number] | null = null;
  private wait = 0;
  private hiding = 0;
  /** 웅크리고 다니는지, 괴물을 보면 숨는지. */
  readonly careful: boolean;
  constructor(careful = true) {
    this.careful = careful;
  }
  private target(g: Game): [number, number] | null {
    const { goal } = g;
    if (goal.at) return goal.id === "engine" ? [31.8, 21.4] : goal.id === "gate" ? [18.5, 8.6] : goal.at;
    const want = g.loot.find((l) => !l.taken && l.item === goal.id);
    return want ? [want.x, want.y] : null;
  }
  step(g: Game): Controls {
    const { c } = this;
    const { player: p, creature: k } = g;
    c.x = c.y = 0;
    c.hold = false;
    const d = Math.hypot(k.x - p.x, k.y - p.y);
    c.crouch = this.careful && d < 9;
    c.run = false;
    if (p.hidden) {
      this.hiding -= 1 / 60;
      if (this.hiding < 0 && d > 5) g.act();
      return c;
    }
    if (this.careful && d < 7 && (k.mood === "CHASE" || k.mood === "INVESTIGATE" || d < 4)) {
      const h = HIDES.map((one) => ({ one, r: Math.hypot(one.x - p.x, one.y - p.y) })).sort((a, b) => a.r - b.r)[0];
      if (h.r < 1.7) {
        this.turn(h.one.x, h.one.y, g);
        if (g.focus?.kind === "hide") {
          g.act();
          this.hiding = 8;
        }
        return c;
      }
      // 숨을 곳이 없으면 멈춰 선다.
      if (d < 3 && k.mood !== "CHASE") return c;
    }
    const to = this.target(g);
    if (!to) return c;
    const near = Math.hypot(to[0] - p.x, to[1] - p.y);
    const { focus } = g;
    if (near < 2.6) {
      this.turn(to[0], to[1], g);
      const hit = focus && (focus.kind === "loot" ? focus.loot.item === g.goal.id : focus.kind === "engine" || focus.kind === "call" || focus.kind === "ride" || focus.kind === "radio" || (focus.kind === "door" && g.goal.id === "gate" && DOORS[focus.door].id === "gate"));
      if (hit) {
        if (focus.kind === "engine") c.hold = true;
        else if ((this.wait -= 1 / 60) < 0) {
          g.act();
          this.wait = 0.4;
        }
        if (focus.kind !== "ride") return c;
        return c;
      }
    }
    if (!this.to || this.to[0] !== to[0] || this.to[1] !== to[1] || !this.path.length || Math.hypot((this.path[0] % 40) + 0.5 - p.x, Math.floor(this.path[0] / 40) + 0.5 - p.y) > 2.5) {
      this.to = to;
      this.path = route(p.x, p.y, to[0], to[1], (i) => !g.doors[i].locked || (DOORS[i].lock === "card" && g.has("card")), g.shut) ?? [];
    }
    while (this.path.length && Math.hypot((this.path[0] % 40) + 0.5 - p.x, Math.floor(this.path[0] / 40) + 0.5 - p.y) < 0.35) this.path.shift();
    const next = this.path[0];
    if (next === undefined) {
      this.turn(to[0], to[1], g);
      c.y = near > 0.9 ? 0.6 : 0;
      return c;
    }
    const gate = facility.door[next];
    const [x, y] = [(next % 40) + 0.5, Math.floor(next / 40) + 0.5];
    this.turn(x, y, g);
    if (gate >= 0 && g.shut(gate)) {
      if (!g.doors[gate].want && focus?.kind === "door" && focus.door === gate) g.act();
      c.y = Math.hypot(x - p.x, y - p.y) > 1.2 ? 1 : 0;
      return c;
    }
    c.y = 1;
    c.run = k.mood === "CHASE" && d < 6;
    if (c.run) c.crouch = false;
    return c;
  }
  private turn(x: number, y: number, g: Game) {
    this.c.yaw = Math.atan2(x - g.player.x, -(y - g.player.y));
    this.c.pitch = -0.25;
  }
}
