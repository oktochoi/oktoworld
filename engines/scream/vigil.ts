/**
 * 장면을 보며 조용히 버티는 규칙. 비명이나 웃음을 알아듣지 않는다. 게이지가 선을 넘은 채 이어진 시간만 잰다.
 */
export const LIVES = 3;
/** 선을 이만큼 이어서 넘어야 한 번으로 친다. */
export const HOLD = 0.35;
const GRACE = 2;
export class Vigil {
  /** 지금까지 버틴 장면. */
  round = 0;
  time = 0;
  lives = LIVES;
  over = 0;
  grace = 1;
  peak = 0;
  sum = 0;
  loud = 0;
  readonly trace: number[] = [];
  worst = { at: 0, value: 0 };
  private wait = 0;
  /** 장면이 넘어갈수록 선이 내려온다. */
  get limit() {
    return Math.max(24, 62 - this.round * 2.2);
  }
  get done() {
    return this.lives <= 0;
  }
  /** 목숨을 하나 잃었으면 true. */
  step(dt: number, mic: number): boolean {
    if (this.done) return false;
    this.time += dt;
    this.peak = Math.max(this.peak, mic);
    this.sum += mic * dt;
    if (mic > this.worst.value) this.worst = { at: this.time, value: mic };
    if ((this.wait -= dt) <= 0) {
      this.wait += 0.25;
      this.trace.push(Math.round(mic));
    }
    this.grace = Math.max(0, this.grace - dt);
    this.over = mic > this.limit && !this.grace ? this.over + dt : 0;
    if (this.over < HOLD) return false;
    this.over = 0;
    this.grace = GRACE;
    this.lives--;
    this.loud++;
    return true;
  }
}
export interface Ranked {
  name: string;
  round: number;
  time: number;
}
/** 버틴 장면이 많은 사람이 앞. 같으면 오래 버틴 쪽, 그래도 같으면 같은 등수다. */
export function rank<T extends Ranked>(players: readonly T[]): (T & { place: number })[] {
  const list = [...players].sort((a, b) => b.round - a.round || b.time - a.time);
  let place = 1;
  return list.map((p, i) => {
    const before = list[i - 1];
    if (before && (before.round !== p.round || Math.abs(before.time - p.time) > 1e-6)) place = i + 1;
    return { ...p, place };
  });
}
/** 방금 본 장면이 바로 다시 나오지 않게 섞는다. 다 보면 다시 섞어 끝없이 이어진다. */
export function shuffler(count: number, random: () => number) {
  let bag: number[] = [];
  let last = -1;
  return () => {
    if (!bag.length) {
      bag = Array.from({ length: count }, (_, i) => i);
      for (let i = count - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [bag[i], bag[j]] = [bag[j], bag[i]];
      }
      if (bag.at(-1) === last && count > 1) bag.unshift(bag.pop()!);
    }
    return (last = bag.pop()!);
  };
}
