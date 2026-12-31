import type { Sim } from "../../../engines/ink/sim.ts";
import { FACES, mix, type Face, type Mood } from "./scene/octo.ts";

export type Scene = "menu" | "draw" | "run" | "won" | "lost";
export interface Glance {
  x: number;
  y: number;
}
/** 옥토 한 마리의 마음. 물리에 손대지 않고 표정과 눈길, 말랑한 움직임만 정한다. */
export class Mind {
  face: Face = { ...FACES.calm };
  mood: Mood = "calm";
  lookX = 0;
  lookY = 0;
  squash = 0;
  lean = 0;
  phase = 0;
  gait = 0;
  float = 0;
  blink = 0;
  sway = 0;
  /** 나타나는 중이면 0에서 1로 커진다. */
  appear = 0;
  /** 이긴 뒤의 폴짝. */
  hop = 0;
  private spring = 0;
  private spin = 0;
  private nextBlink = 1.5;
  private idle = 0;
  private hold: { mood: Mood; left: number } | null = null;
  private fright = 0;
  private vy = 0;
  private clock = 0;
  /** 잠깐 다른 표정을 짓는다. 누르거나 특별한 그림을 그렸을 때다. */
  react(mood: Mood, seconds = 1.4) {
    this.hold = { mood, left: seconds };
    this.spring -= 3.2;
    this.idle = 0;
  }
  /** 판을 새로 시작했다. 원래 자리에 폴짝 나타난다. */
  arrive() {
    this.appear = 0;
    this.hold = null;
    this.fright = 0;
    this.squash = -0.3;
    this.spring = 0;
    this.idle = 0;
  }
  update(dt: number, scene: Scene, sim: Sim, index: number, eye: Glance | null, nudge: Glance | null) {
    const octo = sim.octos[index];
    const { body } = octo.thing;
    const p = body.getPosition();
    const v = body.getLinearVelocity();
    this.clock += dt;
    this.appear = Math.min(1, this.appear + dt * 3.2);
    // 가장 먼저 닿을 위험을 찾는다.
    let soon = Infinity;
    let risk: Glance | null = null;
    if (scene === "run")
      for (const t of sim.things) {
        if (t.kind !== "rock" && t.kind !== "hail" && t.kind !== "drop") continue;
        const [q, u] = [t.body.getPosition(), t.body.getLinearVelocity()];
        const [dx, dy] = [p.x - q.x, p.y - q.y];
        const d = Math.hypot(dx, dy);
        const near = ((u.x - v.x) * dx + (u.y - v.y) * dy) / (d || 1);
        const eta = near > 0.3 ? (d - t.r - 0.42) / near : d < 1.4 ? 2 : Infinity;
        if (eta < soon) [soon, risk] = [eta, { x: q.x, y: q.y }];
      }
    const [vx, vy] = [Number.isFinite(v.x) ? v.x : 0, Number.isFinite(v.y) ? v.y : 0];
    let mood: Mood = "calm";
    if (scene === "won") mood = "joy";
    else if (scene === "lost") mood = sim.cause === "crush" ? "deadpan" : sim.cause === "late" ? "sleepy" : sim.cause === "flew" ? "wow" : "cry";
    else if (scene === "run") {
      if (soon < 0.22) mood = "brace";
      else if (!octo.ground && vy < -4.5) mood = "panic";
      else if (soon < 0.9) mood = "panic";
      else if (soon < 2.4) mood = "uneasy";
      else if (octo.home) mood = "smile";
      else if (!octo.ground && vy > 1.5) mood = "wow";
      else mood = octo.walk ? "smile" : "calm";
      if (soon < 0.9) this.fright = 1;
      else {
        this.fright = Math.max(0, this.fright - dt * 0.9);
        if (this.fright > 0 && soon > 1.4) mood = "relief";
      }
    } else if (eye) {
      this.idle = 0;
      mood = "spot";
    } else {
      this.idle += dt;
      if (this.idle > 24) mood = "sleepy";
    }
    if (this.hold) {
      this.hold.left -= dt;
      if (scene !== "won" && scene !== "lost") mood = this.hold.mood;
      if (this.hold.left <= 0) this.hold = null;
    }
    this.mood = mood;
    this.face = mix(this.face, FACES[mood], 1 - Math.exp(-dt * (mood === "brace" || mood === "panic" ? 26 : 11)));

    // 눈길. 그림, 위험, 힌트 차례로 본다.
    const target = risk ?? eye ?? nudge;
    let [lx, ly] = [0, 0.05];
    if (target) {
      const [dx, dy] = [target.x - p.x, target.y - p.y];
      const d = Math.hypot(dx, dy) || 1;
      const k = Math.min(1, d / 1.2);
      [lx, ly] = [(dx / d) * k, (dy / d) * k];
    } else if (octo.walk && scene === "run" && !octo.home) [lx, ly] = [octo.walk * 0.8, -0.1];
    else if (this.idle > 5 || scene === "menu") [lx, ly] = [Math.sin(this.clock * 0.55) > 0.2 ? 0.8 : Math.sin(this.clock * 0.55) < -0.5 ? -0.8 : 0, Math.sin(this.clock * 0.31) * 0.4];
    const ease = 1 - Math.exp(-dt * 12);
    this.lookX += (lx - this.lookX) * ease;
    this.lookY += (ly - this.lookY) * ease;

    // 말랑함은 용수철이다. 착지하면 눌렸다가 되돌아온다.
    const jolt = vy - this.vy;
    if (scene === "run" && jolt > 1.6) this.spring += Math.min(5, jolt * 0.75);
    this.vy = vy;
    this.spring += (-this.squash * 190 - this.spring * 13) * dt;
    this.squash += this.spring * dt;
    const stretch = scene === "run" && !octo.ground ? -Math.min(0.2, Math.abs(vy) * 0.02) : 0;
    this.squash += (stretch - this.squash) * Math.min(1, dt * 3) * (stretch ? 1 : 0);
    this.squash = Math.max(-0.4, Math.min(0.5, this.squash));
    if (scene === "won") {
      this.hop = Math.abs(Math.sin(this.clock * 6.2)) * 0.42;
      if (this.hop < 0.05) this.spring += 1.4;
    } else this.hop *= Math.exp(-dt * 12);
    const lean = octo.ground ? -octo.slope * 0.85 : Math.max(-0.5, Math.min(0.5, vx * 0.05));
    this.lean += (lean - this.lean) * (1 - Math.exp(-dt * 9));
    const walking = octo.ground ? Math.min(1, Math.abs(vx) / 0.9) : 0;
    this.gait += (walking - this.gait) * (1 - Math.exp(-dt * 10));
    this.phase += dt * 13 * Math.sign(vx || 1);
    this.float += ((scene === "run" && !octo.ground ? Math.min(1, Math.abs(vy) * 0.16) : 0) - this.float) * (1 - Math.exp(-dt * 9));
    this.spin += (-this.sway * 90 - this.spin * 7 - (vx - 0) * 1.6 * dt * 60 * 0.02) * dt;
    this.sway += this.spin * dt + this.spring * dt * 0.05;
    this.nextBlink -= dt;
    if (this.nextBlink < 0) this.nextBlink = 1.8 + ((this.clock * 7.13) % 3.4);
    this.blink = this.nextBlink < 0.13 ? Math.sin((this.nextBlink / 0.13) * Math.PI) : 0;
  }
}
