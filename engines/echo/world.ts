import { createRandom, type Random } from "../random.ts";
import { sweep } from "./collide.ts";
import { DASHING, Echo, Recording } from "./recording.ts";
import { ARENA, BODY, COMBO, DASH, DT, FORESEE, GEM, GRACE, HIT, ITEMS, LAST, MOVE, NEAR, PILLAR, PLAN, PROTECT, RULES, SLOW_RATE, SQUEEZE, ZONE, multiplier, seconds, type GemKind, type ItemKind, type Mode, type Rules, type Shape } from "./rules.ts";

export interface Input {
  /** 가고 싶은 쪽. 길이가 1을 넘으면 1로 줄인다. */
  x: number;
  y: number;
  dash: boolean;
}
export interface Gem {
  id: number;
  kind: GemKind;
  x: number;
  y: number;
  left: number;
  age: number;
}
export interface Item {
  kind: ItemKind;
  x: number;
  y: number;
  left: number;
  age: number;
}
export interface Pillar {
  x: number;
  y: number;
  /** 0이 되면 단단해진다. */
  warn: number;
}
export interface Zone {
  x: number;
  y: number;
  r: number;
  warn: number;
  live: number;
}
export interface Death {
  tick: number;
  cause: "echo" | "zone";
  echo: Echo | null;
  /** 부딪힌 모습이 몇 초 전의 나였는지. */
  ago: number;
  x: number;
  y: number;
  /** 한 걸음 안에서 닿은 순간. */
  t: number;
}
export type GameEvent =
  | { kind: "gem"; x: number; y: number; what: GemKind; score: number; combo: number }
  | { kind: "item"; x: number; y: number; what: ItemKind }
  | { kind: "near"; x: number; y: number; score: number; combo: number; gap: number }
  | { kind: "echo"; x: number; y: number; id: number }
  | { kind: "loop"; x: number; y: number; id: number; fromX: number; fromY: number }
  | { kind: "erase"; x: number; y: number; id: number }
  | { kind: "dash"; x: number; y: number }
  | { kind: "shield"; x: number; y: number }
  | { kind: "bump"; x: number; y: number; id: number }
  | { kind: "pillar" | "zone" | "blast"; x: number; y: number }
  | { kind: "squeeze" | "comboLost" }
  | { kind: "death"; x: number; y: number };

export interface Stats {
  gems: number;
  rare: number;
  items: number;
  near: number;
  dashes: number;
  distance: number;
  maxCombo: number;
  /** 구석에 머문 걸음 수. */
  corner: number;
  /** 연습에서 부딪힌 횟수. */
  bumps: number;
  echoes: number;
}

/** 게임의 모든 규칙. 화면도 시계도 모른다. 같은 씨앗과 같은 입력이면 언제나 같은 판이 된다. */
export class World {
  readonly mode: Mode;
  readonly seed: number;
  readonly shape: Shape;
  readonly rules: Rules;
  readonly width: number;
  readonly height: number;
  tick = 0;
  score = 0;
  combo = 0;
  comboLeft = 0;
  /** 콤보 시간이 줄지 않는 동안. */
  comboHold = 0;
  x: number;
  y: number;
  px: number;
  py: number;
  vx = 0;
  vy = 0;
  /** 마지막으로 움직인 방향. */
  hx = 0;
  hy = -1;
  dashLeft = 0;
  dashWait = 0;
  /** 분신을 통과하는 동안. */
  immune = 0;
  shield = false;
  readonly effects: Record<ItemKind, number> = { slow: 0, shield: 0, erase: 0, magnet: 0, ghost: 0, double: 0 };
  echoes: Echo[] = [];
  tape: Recording;
  gems: Gem[] = [];
  item: Item | null = null;
  pillars: Pillar[] = [];
  zones: Zone[] = [];
  /** 벽이 안으로 들어온 거리와 그 앞의 경고. */
  inset = 0;
  insetBefore = 0;
  squeezeWarn = 0;
  death: Death | null = null;
  /** 이번 걸음에 일어난 일. 다음 걸음에서 지운다. */
  readonly events: GameEvent[] = [];
  readonly stats: Stats = { gems: 0, rare: 0, items: 0, near: 0, dashes: 0, distance: 0, maxCombo: 0, corner: 0, bumps: 0, echoes: 0 };

  private readonly random: Random;
  /** 아이템은 따로 뽑아, 보석을 먹는 순서가 달라도 아이템의 차례가 같다. */
  private readonly luck: Random;
  private nextRare = seconds(PLAN.rare);
  private nextRainbow = seconds(PLAN.rainbow);
  private nextItem = seconds(PLAN.items);
  private nextZone = seconds(PLAN.zones);
  private lastItem: ItemKind | null = null;
  private wasDash = false;
  private gemId = 0;

  constructor({ mode, seed, shape = "wide" }: { mode: Mode; seed: number; shape?: Shape }) {
    this.mode = mode;
    this.seed = seed >>> 0;
    this.shape = shape;
    this.rules = RULES[mode];
    ({ width: this.width, height: this.height } = ARENA[shape]);
    this.x = this.px = this.width / 2;
    this.y = this.py = this.height / 2;
    this.random = createRandom(this.seed);
    this.luck = createRandom(this.seed ^ 0x5bd1e995);
    this.tape = new Recording(this.rules.loop, 1);
    for (let i = 0; i < 3; i++) this.addGem("gem");
  }

  get time() {
    return this.tick * DT;
  }
  /** 다음 분신까지 남은 걸음. */
  get untilEcho() {
    return this.rules.loop - (this.tick % this.rules.loop);
  }
  get rate() {
    return this.effects.slow > 0 ? SLOW_RATE : 1;
  }
  /** 지금 분신과 부딪히지 않는가. */
  get untouchable() {
    return this.immune > 0 || this.effects.ghost > 0;
  }

  step(input: Input) {
    this.events.length = 0;
    if (this.death) return;
    this.tick++;
    for (const kind of ITEMS) if (this.effects[kind] > 0) this.effects[kind]--;
    if (this.immune > 0) this.immune--;
    this.squeeze();
    this.move(input);
    this.record();
    this.replay();
    this.hazards();
    if (!this.collide()) {
      this.collect();
      this.supply();
    }
  }

  private move({ x, y, dash }: Input) {
    const length = Math.sqrt(x * x + y * y);
    // 대각선으로 눌러도 길이가 1을 넘지 않는다.
    const scale = length > 1 ? 1 / length : 1;
    const wx = x * scale;
    const wy = y * scale;
    if (length > 0.12) {
      this.hx = x / length;
      this.hy = y / length;
    }
    if (this.dashWait > 0) this.dashWait--;
    if (this.rules.dash && dash && !this.wasDash && this.dashWait === 0) {
      this.dashLeft = DASH.ticks;
      this.dashWait = DASH.cooldown;
      this.immune = Math.max(this.immune, DASH.ticks + DASH.immune);
      this.stats.dashes++;
      this.events.push({ kind: "dash", x: this.x, y: this.y });
    }
    this.wasDash = dash;
    if (this.dashLeft > 0) {
      this.dashLeft--;
      this.vx = this.hx * DASH.speed;
      this.vy = this.hy * DASH.speed;
      if (this.dashLeft === 0) {
        // 대시가 끝나면 걷는 속도로 돌아온다. 관성으로 더 미끄러지면 멈출 자리를 짐작할 수 없다.
        this.vx = this.hx * MOVE.speed;
        this.vy = this.hy * MOVE.speed;
      }
    } else {
      const gain = length > 0.12 ? MOVE.gain : MOVE.brake;
      this.vx += (wx * MOVE.speed - this.vx) * gain;
      this.vy += (wy * MOVE.speed - this.vy) * gain;
      if (length <= 0.12 && Math.abs(this.vx) + Math.abs(this.vy) < 1) this.vx = this.vy = 0;
    }
    this.px = this.x;
    this.py = this.y;
    this.x += this.vx * DT;
    this.y += this.vy * DT;
    for (const pillar of this.pillars) {
      if (pillar.warn > 0) continue;
      const dx = this.x - pillar.x;
      const dy = this.y - pillar.y;
      const reach = PILLAR + BODY - 4;
      const far = Math.sqrt(dx * dx + dy * dy);
      if (far >= reach) continue;
      const nx = far > 0.01 ? dx / far : 1;
      const ny = far > 0.01 ? dy / far : 0;
      this.x = pillar.x + nx * reach;
      this.y = pillar.y + ny * reach;
      const into = this.vx * nx + this.vy * ny;
      if (into < 0) {
        this.vx -= into * nx;
        this.vy -= into * ny;
      }
    }
    const edge = this.inset + BODY - 2;
    if (this.x < edge || this.x > this.width - edge) {
      this.x = this.x < edge ? edge : this.width - edge;
      this.vx = 0;
    }
    if (this.y < edge || this.y > this.height - edge) {
      this.y = this.y < edge ? edge : this.height - edge;
      this.vy = 0;
    }
    const dx = this.x - this.px;
    const dy = this.y - this.py;
    this.stats.distance += Math.sqrt(dx * dx + dy * dy);
    const reach = this.inset + 130;
    if ((this.x < reach || this.x > this.width - reach) && (this.y < reach || this.y > this.height - reach)) this.stats.corner++;
  }

  private record() {
    this.tape.write((this.tick - 1) % this.rules.loop, this.x, this.y, this.dashLeft > 0 ? DASHING : 0);
  }

  private replay() {
    const { rate } = this;
    for (const echo of this.echoes) {
      if (echo.protect > 0) echo.protect--;
      const { x, y } = echo;
      if (echo.advance(rate, PROTECT)) this.events.push({ kind: "loop", id: echo.id, fromX: x, fromY: y, x: echo.x, y: echo.y });
    }
    if (this.tick % this.rules.loop) return;
    // 방금 다 찬 기록이 새 분신이 된다. 기록은 복사하지 않고 넘겨주고 새 것을 만든다.
    const echo = new Echo(++this.stats.echoes, this.tape, PROTECT);
    this.echoes.push(echo);
    this.tape = new Recording(this.rules.loop, this.tick + 1);
    this.events.push({ kind: "echo", id: echo.id, x: echo.x, y: echo.y });
  }

  private squeeze() {
    this.insetBefore = this.inset;
    if (!this.rules.hazards) return;
    const { warn, move, hold, rest, depth } = SQUEEZE;
    const at = this.tick - seconds(PLAN.squeeze);
    if (at < 0) return;
    const t = at % (warn + move + hold + move + rest);
    if (t === 0) this.events.push({ kind: "squeeze" });
    this.squeezeWarn = t < warn ? warn - t : 0;
    const closed = t < warn ? 0 : t < warn + move ? (t - warn) / move : t < warn + move + hold ? 1 : t < warn + 2 * move + hold ? 1 - (t - warn - move - hold) / move : 0;
    this.inset = depth * closed;
  }

  private hazards() {
    if (!this.rules.hazards) return;
    const { pillars } = PLAN;
    if (this.pillars.length < pillars.length && this.tick >= seconds(pillars[this.pillars.length])) {
      const spot = this.spot({ edge: SQUEEZE.depth + PILLAR + 62, player: 150, apart: 2 * PILLAR + 74 });
      if (spot) {
        this.pillars.push({ ...spot, warn: seconds(2) });
        this.events.push({ kind: "pillar", ...spot });
      }
    }
    for (const pillar of this.pillars) {
      if (pillar.warn === 0) continue;
      const dx = this.x - pillar.x;
      const dy = this.y - pillar.y;
      // 솟을 자리에 서 있으면 비킬 때까지 기다린다.
      if (pillar.warn > 1 || dx * dx + dy * dy > (PILLAR + BODY) ** 2) pillar.warn--;
      if (pillar.warn === 0) this.gems = this.gems.filter((gem) => (gem.x - pillar.x) ** 2 + (gem.y - pillar.y) ** 2 > (PILLAR + 30) ** 2);
    }
    for (const zone of this.zones) {
      if (zone.warn > 0) {
        zone.warn--;
        if (zone.warn === 0) this.events.push({ kind: "blast", x: zone.x, y: zone.y });
      } else zone.live--;
    }
    if (this.zones.some(({ live }) => live <= 0)) this.zones = this.zones.filter(({ live }) => live > 0);
    if (this.tick < this.nextZone) return;
    this.nextZone = this.tick + seconds(Math.max(4.5, 9 - this.time / 60) + this.luck() * 3);
    const r = 66 + this.luck() * 34;
    // 절반은 지금 서 있는 자리를 노려 한곳에 머물지 못하게 한다. 2초 앞서 보여 준다.
    const here = this.luck() < 0.5;
    const spot = here ? { x: this.x, y: this.y } : this.spot({ edge: SQUEEZE.depth + 40, player: 0, apart: 0 });
    if (spot) {
      this.zones.push({ ...spot, r, warn: ZONE.warn, live: ZONE.live });
      this.events.push({ kind: "zone", ...spot });
    }
  }

  /** 이번 걸음에 끝났으면 true. */
  private collide() {
    const mx = this.x - this.px;
    const my = this.y - this.py;
    const reach = HIT * 2;
    const free = this.untouchable;
    let first = 2;
    let hit: Echo | null = null;
    for (const echo of this.echoes) {
      const x = this.px - echo.px;
      const y = this.py - echo.py;
      const now = (this.x - echo.x) ** 2 + (this.y - echo.y) ** 2;
      if (free || echo.protect > 0) {
        echo.armed = false;
        echo.near = false;
        echo.grace = GRACE;
        continue;
      }
      if (!echo.armed) {
        // 보호가 끝난 순간 겹쳐 있었다면 떨어질 때까지, 길어도 GRACE만큼 기다린다.
        if (now > (reach + 3) ** 2 || echo.grace-- <= 0) echo.armed = true;
        else continue;
      }
      const dx = mx - (echo.x - echo.px);
      const dy = my - (echo.y - echo.py);
      const t = sweep(x, y, dx, dy, reach);
      if (t >= 0 && t < first) {
        first = t;
        hit = echo;
        continue;
      }
      this.brush(echo, Math.sqrt(now) - reach, Math.sqrt(dx * dx + dy * dy) / DT);
    }
    if (hit) {
      const x = this.px + mx * first;
      const y = this.py + my * first;
      if (this.rules.safe) {
        this.stats.bumps++;
        this.immune = seconds(1);
        this.loseCombo();
        this.events.push({ kind: "bump", x, y, id: hit.id });
        return false;
      }
      return this.hurt("echo", hit, x, y, first);
    }
    if (this.immune === 0)
      for (const zone of this.zones) {
        if (zone.warn > 0) continue;
        const dx = this.x - zone.x;
        const dy = this.y - zone.y;
        if (dx * dx + dy * dy < (zone.r + HIT - 9) ** 2) return this.hurt("zone", null, this.x, this.y, 1);
      }
    return false;
  }

  private hurt(cause: Death["cause"], echo: Echo | null, x: number, y: number, t: number) {
    if (this.shield) {
      this.shield = false;
      this.immune = seconds(1.2);
      this.events.push({ kind: "shield", x, y });
      return false;
    }
    this.death = { tick: this.tick, cause, echo, ago: echo ? (this.tick - echo.recordedAt) * DT : 0, x, y, t };
    this.events.push({ kind: "death", x, y });
    return true;
  }

  /** 다가왔다가 벗어날 때까지를 한 번으로 센다. */
  private brush(echo: Echo, gap: number, speed: number) {
    if (!echo.near) {
      if (gap < NEAR.enter && speed > NEAR.speed) {
        echo.near = true;
        echo.gap = gap;
      }
      return;
    }
    if (gap < echo.gap) echo.gap = gap;
    if (gap < NEAR.leave) return;
    echo.near = false;
    this.stats.near++;
    this.raise();
    const score = this.earn(NEAR.score);
    this.events.push({ kind: "near", x: (this.x + echo.x) / 2, y: (this.y + echo.y) / 2, score, combo: this.combo, gap: echo.gap });
  }

  private raise() {
    this.combo++;
    this.comboLeft = COMBO.ticks;
    if (this.combo > this.stats.maxCombo) this.stats.maxCombo = this.combo;
  }
  private loseCombo() {
    if (this.combo >= COMBO.step) this.events.push({ kind: "comboLost" });
    this.combo = 0;
    this.comboLeft = 0;
  }
  private earn(score: number) {
    const got = score * multiplier(this.combo) * (this.effects.double > 0 ? 2 : 1);
    this.score += got;
    return got;
  }

  private collect() {
    if (this.comboHold > 0) this.comboHold--;
    else if (this.comboLeft > 0 && --this.comboLeft === 0) this.loseCombo();
    let gone = false;
    for (const gem of this.gems) {
      gem.age++;
      gem.left--;
      const dx = this.x - gem.x;
      const dy = this.y - gem.y;
      const far = Math.sqrt(dx * dx + dy * dy);
      if (this.effects.magnet > 0 && far < 210 && far > 1) {
        const pull = Math.min(far, 460 * DT);
        gem.x += (dx / far) * pull;
        gem.y += (dy / far) * pull;
      }
      if (far < BODY + GEM[gem.kind].radius) {
        gem.left = 0;
        this.stats.gems++;
        if (gem.kind !== "gem") this.stats.rare++;
        this.raise();
        if (gem.kind === "rainbow") this.comboHold = seconds(5);
        const score = this.earn(GEM[gem.kind].score);
        this.events.push({ kind: "gem", what: gem.kind, x: gem.x, y: gem.y, score, combo: this.combo });
      }
      if (gem.left <= 0) gone = true;
    }
    if (gone) this.gems = this.gems.filter(({ left }) => left > 0);
    const { item } = this;
    if (!item) return;
    item.age++;
    item.left--;
    if ((this.x - item.x) ** 2 + (this.y - item.y) ** 2 < (BODY + 20) ** 2) {
      this.item = null;
      this.use(item);
    } else if (item.left <= 0) this.item = null;
  }

  private use({ kind, x, y }: Item) {
    this.stats.items++;
    this.events.push({ kind: "item", what: kind, x, y });
    if (kind === "shield") this.shield = true;
    else if (kind === "erase") {
      const oldest = this.echoes.shift();
      if (oldest) this.events.push({ kind: "erase", id: oldest.id, x: oldest.x, y: oldest.y });
    } else this.effects[kind] = LAST[kind];
  }

  private supply() {
    let common = 0;
    for (const { kind } of this.gems) if (kind === "gem") common++;
    if (common < 3) this.addGem("gem");
    if (this.tick >= this.nextRare) {
      this.nextRare = this.tick + seconds(7 + this.luck() * 4);
      this.addGem("rare");
    }
    if (this.tick >= this.nextRainbow) {
      this.nextRainbow = this.tick + seconds(18 + this.luck() * 14);
      this.addGem("rainbow");
    }
    if (!this.rules.items || this.item || this.tick < this.nextItem) return;
    this.nextItem = this.tick + seconds(12 + this.luck() * 6);
    const spot = this.spot({ edge: SQUEEZE.depth + 30, player: 200, apart: 60 });
    if (!spot) return;
    // 방금 나온 것과 지금 쓸모없는 것은 빼고 뽑는다.
    const choices = ITEMS.filter((kind) => kind !== this.lastItem && !(kind === "erase" && this.echoes.length < 3) && !(kind === "shield" && this.shield));
    const kind = choices[this.luck.int(choices.length)];
    this.lastItem = kind;
    this.item = { kind, ...spot, left: seconds(9), age: 0 };
  }

  private addGem(kind: GemKind) {
    const edge = this.time > PLAN.squeeze - 6 && this.rules.hazards ? SQUEEZE.depth + 34 : 52;
    let spot = null;
    // 값비싼 보석은 분신이 지나는 길 위에 둔다.
    if (kind !== "gem" && this.echoes.length) {
      const { tape } = this.echoes[this.random.int(this.echoes.length)];
      for (let i = 0; i < 6 && !spot; i++) {
        const at = this.random.int(tape.length);
        spot = this.fits(tape.x[at], tape.y[at], { edge, player: 170, apart: 60 });
      }
    }
    spot ??= this.spot({ edge, player: 130, apart: 90 });
    if (spot) this.gems.push({ id: this.gemId++, kind, ...spot, left: GEM[kind].life, age: 0 });
  }

  private spot(rule: { edge: number; player: number; apart: number }) {
    for (let i = 0; i < 24; i++) {
      const x = rule.edge + this.random() * (this.width - rule.edge * 2);
      const y = rule.edge + this.random() * (this.height - rule.edge * 2);
      const found = this.fits(x, y, rule);
      if (found) return found;
    }
    return null;
  }
  /** 벽에서 떨어져 있고, 기둥 속이 아니고, 바로 눈앞이 아닌 자리만 돌려준다. */
  private fits(x: number, y: number, { edge, player, apart }: { edge: number; player: number; apart: number }) {
    if (x < edge || y < edge || x > this.width - edge || y > this.height - edge) return null;
    const near = (other: { x: number; y: number }, r: number) => (other.x - x) ** 2 + (other.y - y) ** 2 < r * r;
    if (near(this, player)) return null;
    for (const pillar of this.pillars) if (near(pillar, Math.max(PILLAR + 34, apart))) return null;
    if (apart) for (const gem of this.gems) if (near(gem, apart)) return null;
    if (this.item && near(this.item, apart)) return null;
    return { x, y };
  }
}

/** 새 분신이 나타날 자리. 나타나기 직전에만 있다. */
export function upcoming(world: World) {
  const left = world.untilEcho;
  return left <= FORESEE && world.tick >= world.rules.loop - FORESEE ? { x: world.tape.x[0], y: world.tape.y[0], t: 1 - left / FORESEE } : null;
}
