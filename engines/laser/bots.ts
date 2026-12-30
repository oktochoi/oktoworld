import { ceaseAt, isTask, refuge, type Attack } from "./attacks.ts";
import { makeBody, pose, type Arms, type Body, type Fit } from "./body.ts";
import type { Game } from "./game.ts";
import { REACTION } from "./solver.ts";
import type { Random } from "../random.ts";

/** 카메라 없는 조작과 가상의 사람이 함께 쓰는 몸. 목표로 천천히 따라간다. */
export class Puppet {
  lean = 0;
  duck = 0;
  toLean = 0;
  toDuck = 0;
  arms: Arms = "rest";
  /** 손을 뻗을 자리. NaN이면 내린 손이다. */
  readonly hands: [number, number, number, number] = [NaN, NaN, NaN, NaN];
  private readonly now: [number, number, number, number] = [NaN, NaN, NaN, NaN];
  readonly body = makeBody();
  step(fit: Fit, dt: number, at: number): Body {
    // 한쪽 끝에서 다른 쪽 끝까지 0.6초쯤 걸리는 부드러운 따라가기.
    const k = 1 - Math.exp(-dt * 9);
    this.lean += (this.toLean - this.lean) * k;
    this.duck += (this.toDuck - this.duck) * k;
    pose(fit, this.lean, this.duck, this.arms, this.body);
    const rest = [7, 8].flatMap((i) => [this.body.p[i * 2], this.body.p[i * 2 + 1]]);
    let busy = false;
    for (let i = 0; i < 4; i++) {
      const goal = Number.isNaN(this.hands[i]) ? rest[i] : this.hands[i];
      const from = Number.isNaN(this.now[i]) ? rest[i] : this.now[i];
      this.now[i] = from + (goal - from) * (1 - Math.exp(-dt * 11));
      if (Math.abs(this.now[i] - rest[i]) > 0.02) busy = true;
    }
    if (busy) pose(fit, this.lean, this.duck, this.now, this.body);
    else this.now.fill(NaN);
    this.body.at = at;
    return this.body;
  }
}

/** 실험에 쓰는 가상의 사람. 경고를 보고 반응 시간 뒤에 움직인다. 사람의 기록이 아니다. */
export class Dodger {
  readonly puppet = new Puppet();
  private readonly plans = new Map<number, { at: number; miss: boolean }>();
  readonly random: Random;
  /** 반응 시간의 평균(초)과 엉뚱하게 움직일 확률. */
  readonly delay: number;
  readonly slip: number;
  constructor(random: Random, delay = REACTION, slip = 0.05) {
    this.random = random;
    this.delay = delay;
    this.slip = slip;
  }
  step(game: Game, dt: number): Body {
    const { puppet: p, random } = this;
    const now = game.time;
    const open = game.watches.filter((w) => !w.settled && !w.attack.fake).map((w) => w.attack).sort((a, b) => ceaseAt(a) - ceaseAt(b));
    const ready = open.filter((a) => {
      let plan = this.plans.get(a.id);
      if (!plan) this.plans.set(a.id, (plan = { at: a.born + (a.kind === "lock" ? a.warn : 0) + this.delay * (0.75 + 0.5 * random()) * (a.kind === "lock" ? 0.6 : 1), miss: random() < this.slip }));
      return now >= plan.at && !plan.miss;
    });
    p.toLean = 0;
    p.toDuck = 0;
    p.arms = "rest";
    p.hands.fill(NaN);
    if (ready.length) this.answer(ready[0], ready[1]);
    const orb = game.orbs[0];
    if (orb && !open.some((a) => isTask(a.kind))) this.point(orb.x, orb.y);
    return p.step(game.fit, dt, now);
  }
  private point(x: number, y: number) {
    const k = x < 0 ? 0 : 2;
    this.puppet.hands[k] = x * 0.9;
    this.puppet.hands[k + 1] = y;
  }
  private answer(a: Attack, then?: Attack) {
    const p = this.puppet;
    const spare = 1.12;
    switch (a.kind) {
      case "over":
      case "barrier":
        p.toDuck = Math.min(1, a.need * spare);
        if (then && !["over", "barrier"].includes(then.kind) && !isTask(then.kind)) p.toLean = then.side * Math.min(1, then.need * spare);
        break;
      case "lock":
      case "echo":
        p.toLean = (a.aim > 0 ? -1 : 1) * (a.fit.stand ? 0.95 : 0.6);
        break;
      case "gate":
      case "zone":
        p.toLean = a.side * a.need;
        break;
      case "hands":
        for (const [x, y] of a.pads!) this.point(x, y);
        break;
      case "pose":
        p.toLean = a.goal!.lean;
        p.toDuck = a.goal!.duck;
        p.arms = a.goal!.arms;
        break;
      case "low":
        p.arms = "up";
        break;
      default:
        p.toLean = Math.max(-1, Math.min(1, (refuge(a)[0] * spare) / (a.side < 0 ? a.fit.left : a.fit.right)));
        if (then && (then.kind === "over" || then.kind === "barrier")) p.toDuck = Math.min(1, then.need * spare);
    }
  }
}
