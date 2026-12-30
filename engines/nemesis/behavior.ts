import { Heat } from "./heat.ts";
import { DASH, IDLE, Markov, classify } from "./markov.ts";
import { DT, H, W } from "./rules.ts";

/** 적이 볼 수 있는 플레이어의 모습. 누른 키는 들어 있지 않다. */
export interface Sight {
  x: number;
  y: number;
  vx: number;
  vy: number;
  dashing: boolean;
  /** 0~1. */
  hp: number;
}
/** 적은 언제나 이만큼 지난 모습만 본다(0.2초). */
export const LAG = 12;
/** 움직임의 상태를 이만큼마다 한 번 센다(0.2초). */
export const EVERY = 12;
export const STEP = EVERY * DT;

/** 피한 쪽. 적이 플레이어를 바라보는 눈으로 나눈다. */
export const DODGES = ["왼쪽", "오른쪽", "뒤", "앞", "제자리"] as const;
/** 플레이어가 적을 마주 볼 때의 왼쪽과 오른쪽으로 바꾼 이름. */
export const FACING = ["오른쪽", "왼쪽", "뒤", "앞", "제자리"] as const;

/** 최근 LAG걸음의 모습을 담아 두고 가장 오래된 것만 내어 준다. */
export class Eye {
  private readonly past: Sight[] = Array.from({ length: LAG }, () => ({ x: 0, y: 0, vx: 0, vy: 0, dashing: false, hp: 1 }));
  private at = 0;
  reset(now: Sight) {
    for (const p of this.past) Object.assign(p, now);
  }
  /** 지금 모습을 넣고 LAG걸음 전의 모습을 out에 옮긴다. */
  pass(now: Sight, out: Sight) {
    Object.assign(out, this.past[this.at]);
    Object.assign(this.past[this.at], now);
    this.at = (this.at + 1) % LAG;
  }
}
interface Threat {
  tick: number;
  x: number;
  y: number;
  ax: number;
  ay: number;
  state: number;
  reacted: boolean;
}
/** 최근 것일수록 무거운 평균. */
class Mean {
  n = 0;
  sum = 0;
  readonly keep: number;
  constructor(keep = 0.99) {
    this.keep = keep;
  }
  add(v: number) {
    this.n = this.n * this.keep + 1;
    this.sum = this.sum * this.keep + v;
  }
  get value() {
    return this.n ? this.sum / this.n : 0;
  }
}

/** 플레이어의 버릇. 전투 중에 본 것만으로 채운다. */
export class Behavior {
  /** 평상시와 공격받을 때를 따로 센다. */
  readonly calm = new Markov({ stay: 4 });
  readonly pressed = new Markov({ stay: 4 });
  readonly heat = new Heat();
  readonly dodge = new Float64Array(5);
  readonly distance = new Mean();
  readonly wounded = new Mean();
  readonly reaction = new Mean(0.96);
  readonly speed = new Mean();
  readonly turning = new Mean();
  /** 적을 가운데 두고 도는 쪽. 시계 방향이 양수. */
  readonly circling = new Mean(0.985);
  /** 대시 뒤에 멈춰 섰는가. */
  readonly rests = new Mean(0.95);
  readonly landing = new Heat(60);
  /** 다음 상태를 맞힌 횟수. naive는 '지금 그대로'라고만 했을 때. */
  guesses = 0;
  right = 0;
  naive = 0;
  dodges = 0;
  private before = IDLE;
  private now = IDLE;
  private clock = 0;
  private dashed = -1;
  private threats: Threat[] = [];

  get state(): readonly [number, number] {
    return [this.before, this.now];
  }
  /** 피하는 쪽의 비율. */
  share(i: number) {
    const sum = this.dodge.reduce((a, b) => a + b, 0);
    return sum ? this.dodge[i] / sum : 0;
  }
  get side() {
    // 본 것이 없으면 제자리에 있을 것으로 본다.
    let best = 4;
    for (let i = 0; i < 4; i++) if (this.dodge[i] > this.dodge[best]) best = i;
    return best;
  }
  /** 새 스테이지에서 자리가 바뀌므로 이어지던 관찰을 끊는다. */
  cut() {
    this.threats = [];
    this.dashed = -1;
    this.clock = 0;
    this.before = this.now = IDLE;
  }
  threat(tick: number, seen: Sight, fx: number, fy: number) {
    const d = Math.hypot(seen.x - fx, seen.y - fy) || 1;
    if (this.threats.length < 4) this.threats.push({ tick, x: seen.x, y: seen.y, ax: (seen.x - fx) / d, ay: (seen.y - fy) / d, state: classify(seen.vx, seen.vy, seen.dashing), reacted: false });
  }
  see(tick: number, seen: Sight, fx: number, fy: number, pressed: boolean) {
    const state = classify(seen.vx, seen.vy, seen.dashing);
    for (const t of this.threats) {
      if (!t.reacted && state !== t.state) {
        t.reacted = true;
        this.reaction.add((tick - t.tick) * DT);
      }
    }
    while (this.threats.length && tick - this.threats[0].tick >= 45) {
      const t = this.threats.shift()!;
      const dx = seen.x - t.x;
      const dy = seen.y - t.y;
      const along = dx * t.ax + dy * t.ay;
      const across = dx * -t.ay + dy * t.ax;
      const kind = Math.hypot(dx, dy) < 40 ? 4 : Math.abs(across) >= Math.abs(along) ? (across < 0 ? 0 : 1) : along > 0 ? 2 : 3;
      for (let i = 0; i < 5; i++) this.dodge[i] *= 0.95;
      this.dodge[kind]++;
      this.dodges++;
    }
    if (++this.clock < EVERY) return;
    this.clock = 0;
    const model = pressed ? this.pressed : this.calm;
    // 배우기 전에 먼저 맞혀 본다. 이미 센 답으로 맞힌 척하지 않는다.
    this.guesses++;
    if (model.guess(this.before, this.now) === state) this.right++;
    if (this.now === state) this.naive++;
    model.observe(this.before, this.now, state);

    const d = Math.hypot(seen.x - fx, seen.y - fy);
    this.heat.add(seen.x / W, seen.y / H, STEP);
    this.distance.add(d);
    if (seen.hp < 0.35) this.wounded.add(d);
    const v = Math.hypot(seen.vx, seen.vy);
    if (state < 8) this.speed.add(v);
    this.turning.add(state !== this.now && state < 8 && this.now < 8 ? 1 : 0);
    if (v > 60 && d > 1) this.circling.add(((seen.x - fx) * seen.vy - (seen.y - fy) * seen.vx) / (d * v));
    if (state === DASH) this.dashed = 0;
    else if (this.dashed >= 0 && ++this.dashed >= 2) {
      this.rests.add(state === IDLE ? 1 : 0);
      this.landing.add(seen.x / W, seen.y / H, 1);
      this.dashed = -1;
    }
    this.before = this.now;
    this.now = state;
  }
}
