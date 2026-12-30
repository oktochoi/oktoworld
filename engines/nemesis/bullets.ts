export const KIND = { shot: 0, special: 1, missile: 2, blade: 3, drone: 4, returned: 5, foe: 10, heavy: 11, seeker: 12, bouncer: 13, orb: 14, pellet: 15 } as const;
export type Kind = (typeof KIND)[keyof typeof KIND];
export const CAPACITY = 3000;

export interface Shot {
  kind: Kind;
  damage: number;
  r: number;
  life: number;
  pierce?: number;
  bounce?: number;
  /** 0보다 크면 닿을 때 이 반경으로 터진다. */
  burst?: number;
  /** 이 탄환을 낳은 공격의 번호. 결과를 그 공격에 돌려준다. */
  cast?: number;
}
/**
 * 탄환을 미리 잡아 둔 배열에 넣고 되쓴다. 살아 있는 것은 언제나 앞쪽 count개에 모여 있고
 * 하나가 사라지면 맨 뒤의 것이 그 자리로 온다. 전투 중에는 새 객체를 만들지 않는다.
 */
export class Bullets {
  count = 0;
  readonly x = new Float32Array(CAPACITY);
  readonly y = new Float32Array(CAPACITY);
  readonly vx = new Float32Array(CAPACITY);
  readonly vy = new Float32Array(CAPACITY);
  readonly r = new Float32Array(CAPACITY);
  readonly life = new Float32Array(CAPACITY);
  readonly age = new Float32Array(CAPACITY);
  readonly damage = new Float32Array(CAPACITY);
  readonly kind = new Uint8Array(CAPACITY);
  readonly pierce = new Uint8Array(CAPACITY);
  readonly bounce = new Uint8Array(CAPACITY);
  readonly burst = new Float32Array(CAPACITY);
  readonly cast = new Int32Array(CAPACITY);
  /** 꿰뚫은 탄환이 같은 상대를 거듭 맞히지 않도록 마지막 상대를 적어 둔다. */
  readonly last = new Int32Array(CAPACITY);
  add(x: number, y: number, vx: number, vy: number, shot: Shot) {
    if (this.count >= CAPACITY) return -1;
    const i = this.count++;
    this.x[i] = x;
    this.y[i] = y;
    this.vx[i] = vx;
    this.vy[i] = vy;
    this.r[i] = shot.r;
    this.life[i] = shot.life;
    this.age[i] = 0;
    this.damage[i] = shot.damage;
    this.kind[i] = shot.kind;
    this.pierce[i] = shot.pierce ?? 0;
    this.bounce[i] = shot.bounce ?? 0;
    this.burst[i] = shot.burst ?? 0;
    this.cast[i] = shot.cast ?? -1;
    this.last[i] = -1;
    return i;
  }
  remove(i: number) {
    const j = --this.count;
    if (i === j) return;
    for (const list of [this.x, this.y, this.vx, this.vy, this.r, this.life, this.age, this.damage, this.kind, this.pierce, this.bounce, this.burst, this.cast, this.last]) list[i] = list[j];
  }
}
export const hostile = (kind: number) => kind >= 10;
