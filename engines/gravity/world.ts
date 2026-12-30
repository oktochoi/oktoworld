/**
 * 천체들의 상태. 같은 종류의 값을 한 줄로 늘어놓은 TypedArray(구조체의 배열이 아니라 배열의 구조체)다.
 * 힘 계산이 메모리를 순서대로 읽고, 매 단계 새 객체를 만들지 않는다.
 */
export const KINDS = [
  "rocky",
  "earth",
  "gas",
  "ice",
  "star",
  "dwarf",
  "neutron",
  "blackhole",
  "asteroid",
] as const;
export type BodyKind = (typeof KINDS)[number];

/** 천체 하나를 만들 때 넘기는 값. */
export interface BodyInput {
  kind: BodyKind;
  mass: number;
  radius: number;
  x: number;
  y: number;
  vx?: number;
  vy?: number;
  name?: string;
  /** 표면 무늬를 정하는 씨앗 0~1. */
  seed?: number;
  /** 색조 -1~1. 종류마다 뜻이 다르다. */
  hue?: number;
  /** 자전 속도(라디안/초). */
  spin?: number;
  angle?: number;
  /** 고리가 있는지. */
  ring?: boolean;
}

export interface Body extends Required<BodyInput> {
  id: number;
  ax: number;
  ay: number;
}

export class World {
  count = 0;
  /** 지난 시간(초). */
  time = 0;
  capacity: number;

  x!: Float64Array;
  y!: Float64Array;
  vx!: Float64Array;
  vy!: Float64Array;
  ax!: Float64Array;
  ay!: Float64Array;
  mass!: Float64Array;
  radius!: Float64Array;
  angle!: Float64Array;
  spin!: Float64Array;
  seed!: Float64Array;
  hue!: Float64Array;
  id!: Int32Array;
  kind!: Uint8Array;
  ring!: Uint8Array;
  /** 힘 계산이 끝난 상태인지. 천체를 바꾸면 다시 계산해야 한다. */
  dirty = true;

  readonly names = new Map<number, string>();
  private nextId = 1;

  constructor(capacity = 64) {
    this.capacity = capacity;
    this.allocate(capacity);
  }

  private allocate(capacity: number) {
    const grow = <T extends Float64Array | Int32Array | Uint8Array>(
      old: T | undefined,
      Type: new (length: number) => T,
    ) => {
      const next = new Type(capacity);
      if (old) next.set(old as never);
      return next;
    };
    this.capacity = capacity;
    for (const key of FLOATS) this[key] = grow(this[key], Float64Array);
    this.id = grow(this.id, Int32Array);
    this.kind = grow(this.kind, Uint8Array);
    this.ring = grow(this.ring, Uint8Array);
  }

  /** 값이 숫자가 아니거나 질량과 크기가 양수가 아니면 받지 않는다. */
  add(body: BodyInput): number {
    const { x, y, vx = 0, vy = 0, mass, radius } = body;
    if (![x, y, vx, vy, mass, radius].every(Number.isFinite) || mass <= 0 || radius <= 0) {
      throw new RangeError("천체의 값이 올바르지 않다");
    }
    if (this.count === this.capacity) this.allocate(this.capacity * 2);
    const i = this.count++;
    this.x[i] = x;
    this.y[i] = y;
    this.vx[i] = vx;
    this.vy[i] = vy;
    this.ax[i] = this.ay[i] = 0;
    this.mass[i] = mass;
    this.radius[i] = radius;
    this.angle[i] = body.angle ?? 0;
    this.spin[i] = body.spin ?? 0;
    this.seed[i] = body.seed ?? 0.5;
    this.hue[i] = body.hue ?? 0;
    this.kind[i] = KINDS.indexOf(body.kind);
    this.ring[i] = body.ring ? 1 : 0;
    this.id[i] = this.nextId++;
    if (body.name) this.names.set(this.id[i], body.name);
    this.dirty = true;
    return this.id[i];
  }

  /** 뒤의 천체를 한 칸씩 당긴다. 순서가 유지되어 먼저 만든 것이 앞에 온다. */
  removeAt(index: number) {
    this.names.delete(this.id[index]);
    for (const key of ALL) this[key].copyWithin(index, index + 1, this.count);
    this.count--;
    this.dirty = true;
  }

  indexOf(id: number) {
    for (let i = 0; i < this.count; i++) if (this.id[i] === id) return i;
    return -1;
  }

  kindAt(index: number): BodyKind {
    return KINDS[this.kind[index]];
  }

  read(index: number): Body {
    return {
      id: this.id[index],
      kind: this.kindAt(index),
      mass: this.mass[index],
      radius: this.radius[index],
      x: this.x[index],
      y: this.y[index],
      vx: this.vx[index],
      vy: this.vy[index],
      ax: this.ax[index],
      ay: this.ay[index],
      angle: this.angle[index],
      spin: this.spin[index],
      seed: this.seed[index],
      hue: this.hue[index],
      ring: this.ring[index] === 1,
      name: this.names.get(this.id[index]) ?? "",
    };
  }

  /** 다른 세계의 상태를 그대로 옮긴다. 예측과 실행 취소에 쓴다. */
  copyFrom(other: World) {
    if (this.capacity < other.count) this.allocate(other.capacity);
    for (const key of ALL) {
      this[key].set(other[key].subarray(0, other.count) as never);
    }
    this.count = other.count;
    this.time = other.time;
    this.dirty = other.dirty;
    this.nextId = Math.max(this.nextId, other.nextId);
    this.names.clear();
    other.names.forEach((name, id) => this.names.set(id, name));
    return this;
  }

  clone() {
    return new World(Math.max(1, this.count)).copyFrom(this);
  }

  clear() {
    this.count = 0;
    this.time = 0;
    this.names.clear();
    this.dirty = true;
  }

  /** 좌표나 속도가 하나라도 숫자가 아니면 false. */
  isFinite() {
    for (let i = 0; i < this.count; i++) {
      if (!Number.isFinite(this.x[i] + this.y[i] + this.vx[i] + this.vy[i])) return false;
    }
    return true;
  }
}

const FLOATS = [
  "x",
  "y",
  "vx",
  "vy",
  "ax",
  "ay",
  "mass",
  "radius",
  "angle",
  "spin",
  "seed",
  "hue",
] as const;
const ALL = [...FLOATS, "id", "kind", "ring"] as const;
