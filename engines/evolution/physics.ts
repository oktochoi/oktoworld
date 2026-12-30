import type { Creature } from "./creature.ts";
import { AMPLITUDE, FREQUENCY, GENES_PER_MUSCLE, PHASE, amplitudeOf, frequencyOf } from "./genome.ts";
import { wave } from "../random.ts";
import { CELL, cellOf, cellStart, type Terrain } from "./terrain.ts";

/** 한 번에 계산하는 시간. 배속을 올려도 이 값은 바뀌지 않는다. */
export const STEP = 1 / 480;
/** 근육 하나가 낼 수 있는 가장 큰 힘(N). */
export const MAX_FORCE = 110;
/** 근육은 이 시간(초)에 걸쳐 서서히 깨어난다. 출발하자마자 튕겨 나가는 것을 막는다. */
export const WAKE = 0.5;
/** 이보다 빨리 움직이는 관절이 있으면 계산이 깨진 것으로 본다(m/s). */
export const MAX_SPEED = 40;
/** 근육과 뼈의 감쇠(N·s/m). */
export const DAMPING = 35;
const AIR = 0.05;

export interface PhysicsOptions {
  gravity: number;
  /** 쓸 수 있는 에너지(J). 다 쓰면 근육이 멈춘다. */
  budget?: number;
  /** 글의 실험에서만 끈다. */
  wake?: boolean;
  maxForce?: number;
  damping?: number;
  /** 글의 실험에서만 바꾸는 계산 간격(초). */
  step?: number;
}

/**
 * 한 마리만 사는 세계. 다른 개체와 부딪히지 않는다.
 * 관절은 먼저 속도대로 움직이고, 뼈와 근육과 바닥이 틀어진 자리를 바로잡는다(XPBD).
 * 바로잡은 뒤의 자리에서 속도를 거꾸로 구한다.
 */
export class Body {
  readonly nodes: number;
  readonly muscles: number;
  readonly x: Float64Array;
  readonly y: Float64Array;
  readonly vx: Float64Array;
  readonly vy: Float64Array;
  /** 근육이 지금 줄어든 정도. -1은 가장 줄었고 1은 가장 늘었다. 그릴 때 쓴다. */
  readonly drive: Float64Array;
  /** 바닥에 닿은 관절은 1. */
  readonly touching: Uint8Array;
  time = 0;
  /** 근육이 한 일의 합(J). */
  energy = 0;
  /** 질량중심이 위아래로 움직인 길이의 합(m). */
  bounce = 0;
  /** 지금까지 가장 멀리 간 자리와 가장 뒤로 간 자리. */
  far = 0;
  back = 0;
  broken = false;
  centerX = 0;
  centerY = 0;
  startX = 0;
  readonly mass: number;
  readonly dt: number;

  private readonly terrain: Terrain;
  private readonly options: PhysicsOptions;
  private readonly px: Float64Array;
  private readonly py: Float64Array;
  private readonly w: Float64Array;
  private readonly m: Float64Array;
  private readonly r: Float64Array;
  private readonly mu: Float64Array;
  private readonly bounceBack: Float64Array;
  private readonly boneA: Uint8Array;
  private readonly boneB: Uint8Array;
  private readonly boneRest: Float64Array;
  private readonly boneSoft: Float64Array;
  private readonly muscleA: Uint8Array;
  private readonly muscleB: Uint8Array;
  private readonly muscleRest: Float64Array;
  private readonly muscleSoft: Float64Array;
  private readonly muscleLength: Float64Array;
  private readonly amplitude: Float64Array;
  private readonly frequency: Float64Array;
  private readonly phase: Float64Array;
  private readonly homeX: Float64Array;
  private readonly homeY: Float64Array;

  constructor(
    creature: Creature,
    terrain: Terrain,
    options: PhysicsOptions,
  ) {
    this.terrain = terrain;
    this.options = options;
    const { nodes, bones, muscles } = creature;
    const n = (this.nodes = nodes.length);
    const k = (this.muscles = muscles.length);
    const array = (size = n) => new Float64Array(size);
    this.x = array();
    this.y = array();
    this.vx = array();
    this.vy = array();
    this.px = array();
    this.py = array();
    this.touching = new Uint8Array(n);
    this.m = Float64Array.from(nodes, ({ mass }) => mass);
    this.w = Float64Array.from(nodes, ({ mass }) => 1 / mass);
    this.r = Float64Array.from(nodes, ({ radius }) => radius);
    this.mu = Float64Array.from(nodes, ({ friction }) => friction * terrain.friction);
    this.bounceBack = Float64Array.from(nodes, ({ restitution }) => restitution);
    this.mass = nodes.reduce((sum, { mass }) => sum + mass, 0);

    const length = (a: number, b: number) => {
      const dx = nodes[b].x - nodes[a].x;
      const dy = nodes[b].y - nodes[a].y;
      return Math.sqrt(dx * dx + dy * dy);
    };
    this.dt = options.step ?? STEP;
    const h2 = this.dt * this.dt;
    this.boneA = Uint8Array.from(bones, ({ a }) => a);
    this.boneB = Uint8Array.from(bones, ({ b }) => b);
    this.boneRest = Float64Array.from(bones, ({ a, b }) => length(a, b));
    this.boneSoft = Float64Array.from(bones, ({ stiffness }) => 1 / (stiffness * h2));
    this.muscleA = Uint8Array.from(muscles, ({ a }) => a);
    this.muscleB = Uint8Array.from(muscles, ({ b }) => b);
    this.muscleRest = Float64Array.from(muscles, ({ a, b }) => length(a, b));
    this.muscleSoft = Float64Array.from(muscles, ({ stiffness }) => 1 / (stiffness * h2));
    this.muscleLength = array(k);
    this.drive = array(k);
    this.amplitude = array(k);
    this.frequency = array(k);
    this.phase = array(k);

    // 질량중심을 x = 0에 두고, 가장 낮은 관절이 바닥에 막 닿도록 놓는다.
    let cx = 0;
    for (const { x, mass } of nodes) cx += x * mass;
    cx /= this.mass;
    let lift = -Infinity;
    for (const { x, y, radius } of nodes) lift = Math.max(lift, terrain.height(x - cx) + radius * Math.sqrt(1 + terrain.grade ** 2) - y);
    this.homeX = Float64Array.from(nodes, ({ x }) => x - cx);
    this.homeY = Float64Array.from(nodes, ({ y }) => y + lift);
    this.reset();
  }

  /** 모든 개체가 똑같은 자리에서 똑같이 멈춘 채로 시작한다. */
  reset(genes?: ArrayLike<number>, offset = 0) {
    this.x.set(this.homeX);
    this.y.set(this.homeY);
    this.vx.fill(0);
    this.vy.fill(0);
    this.touching.fill(0);
    this.drive.fill(0);
    this.muscleLength.set(this.muscleRest);
    this.time = this.energy = this.bounce = this.far = this.back = 0;
    this.broken = false;
    if (genes) {
      for (let i = 0; i < this.muscles; i++) {
        const at = offset + i * GENES_PER_MUSCLE;
        this.amplitude[i] = amplitudeOf(genes[at + AMPLITUDE]);
        this.frequency[i] = frequencyOf(genes[at + FREQUENCY]);
        this.phase[i] = genes[at + PHASE];
      }
    }
    this.findCenter();
    this.startX = this.centerX;
  }

  get distance() {
    return this.centerX - this.startX;
  }

  private findCenter() {
    let cx = 0;
    let cy = 0;
    for (let i = 0; i < this.nodes; i++) {
      cx += this.m[i] * this.x[i];
      cy += this.m[i] * this.y[i];
    }
    this.centerX = cx / this.mass;
    this.centerY = cy / this.mass;
  }

  /**
   * 근육과 뼈의 양 끝이 다가가거나 멀어지는 속도를 줄인다. 살이 있는 몸의 감쇠다.
   * 두 끝에 크기가 같고 방향이 반대인 충격을 주므로 몸 전체의 운동량은 바뀌지 않는다.
   */
  private damp(h: number) {
    const { x, y, vx, vy, w } = this;
    const c = this.options.damping ?? DAMPING;
    for (let pass = 0; pass < 2; pass++) {
      const from = pass ? this.boneA : this.muscleA;
      const to = pass ? this.boneB : this.muscleB;
      for (let k = 0; k < from.length; k++) {
        const a = from[k];
        const b = to[k];
        const dx = x[b] - x[a];
        const dy = y[b] - y[a];
        const d2 = dx * dx + dy * dy || 1e-9;
        const closing = ((vx[b] - vx[a]) * dx + (vy[b] - vy[a]) * dy) / d2;
        const j = (c * h * closing) / (1 + c * h * (w[a] + w[b]));
        vx[a] += w[a] * j * dx;
        vy[a] += w[a] * j * dy;
        vx[b] -= w[b] * j * dx;
        vy[b] -= w[b] * j * dy;
      }
    }
  }

  /** STEP만큼 한 번 나아간다. */
  step() {
    if (this.broken) return;
    const { nodes: n, x, y, vx, vy, px, py, w, options, terrain } = this;
    const h = this.dt;
    const h2 = h * h;
    const keep = 1 - AIR * h;
    const fall = options.gravity * h;
    this.damp(h);
    for (let i = 0; i < n; i++) {
      vx[i] *= keep;
      vy[i] = vy[i] * keep - fall;
      px[i] = x[i];
      py[i] = y[i];
      x[i] += vx[i] * h;
      y[i] += vy[i] * h;
    }

    // 근육: 목표 길이 L(t) = L0 (1 + A sin(2πft + φ))을 따라가는 용수철.
    const t = this.time;
    const awake = options.wake === false ? 1 : Math.min(1, t / WAKE);
    const spent = options.budget !== undefined && this.energy >= options.budget;
    const limit = (options.maxForce ?? MAX_FORCE) * h2;
    const { muscleA, muscleB, muscleRest, muscleSoft, muscleLength, amplitude, frequency, phase, drive } = this;
    for (let k = 0; k < muscleA.length; k++) {
      const a = muscleA[k];
      const b = muscleB[k];
      const pull = spent ? 0 : wave(frequency[k] * t + phase[k]) * awake;
      drive[k] = pull * amplitude[k];
      const dx = x[b] - x[a];
      const dy = y[b] - y[a];
      const length = Math.sqrt(dx * dx + dy * dy) || 1e-9;
      let push = (length - muscleRest[k] * (1 + drive[k])) / (w[a] + w[b] + muscleSoft[k]);
      if (push > limit) push = limit;
      else if (push < -limit) push = -limit;
      const s = push / length;
      x[a] += w[a] * s * dx;
      y[a] += w[a] * s * dy;
      x[b] -= w[b] * s * dx;
      y[b] -= w[b] * s * dy;
      // 일 = 당기는 힘 × 줄어든 길이. 버티거나 끌려가며 잃는 일은 돌려받지 않는다.
      const now = length - push * (w[a] + w[b]);
      const work = (push / h2) * (muscleLength[k] - now);
      if (work > 0 && !spent) this.energy += work;
      muscleLength[k] = now;
    }

    const { boneA, boneB, boneRest, boneSoft } = this;
    for (let k = 0; k < boneA.length; k++) {
      const a = boneA[k];
      const b = boneB[k];
      const dx = x[b] - x[a];
      const dy = y[b] - y[a];
      const length = Math.sqrt(dx * dx + dy * dy) || 1e-9;
      const s = (length - boneRest[k]) / ((w[a] + w[b] + boneSoft[k]) * length);
      x[a] += w[a] * s * dx;
      y[a] += w[a] * s * dy;
      x[b] -= w[b] * s * dx;
      y[b] -= w[b] * s * dy;
    }

    const { heights } = terrain;
    const { r, mu, bounceBack, touching } = this;
    let cx = 0;
    let cy = 0;
    let fastest = 0;
    for (let i = 0; i < n; i++) {
      let slope = terrain.grade;
      let ground = slope * x[i];
      if (heights) {
        const c = cellOf(x[i]);
        slope = (heights[c + 1] - heights[c]) / CELL;
        ground = heights[c] + slope * (x[i] - cellStart(c));
      }
      const ny = slope === 0 ? 1 : 1 / Math.sqrt(1 + slope * slope);
      const nx = -slope * ny;
      const depth = r[i] - (y[i] - ground) * ny;
      const falling = vx[i] * nx + vy[i] * ny;
      touching[i] = 0;
      if (depth > 0) {
        touching[i] = 1;
        x[i] += nx * depth;
        y[i] += ny * depth;
        // 쿨롱 마찰: 미끄러진 만큼 되돌리되, 바닥이 떠받친 양의 mu배까지만.
        const slid = (x[i] - px[i]) * ny - (y[i] - py[i]) * nx;
        const most = mu[i] * depth;
        const undo = slid > most ? most : slid < -most ? -most : slid;
        x[i] -= ny * undo;
        y[i] += nx * undo;
      }
      vx[i] = (x[i] - px[i]) / h;
      vy[i] = (y[i] - py[i]) / h;
      if (depth > 0) {
        const after = vx[i] * nx + vy[i] * ny;
        // 바닥이 밀어 올린 자리 이동을 그대로 속도로 두면 파묻힌 관절이 튀어 오른다.
        const want = falling < -0.5 ? -falling * bounceBack[i] : 0;
        if (after > want || falling < -0.5) {
          vx[i] += (want - after) * nx;
          vy[i] += (want - after) * ny;
        }
      }
      const speed = vx[i] * vx[i] + vy[i] * vy[i];
      if (!(speed <= fastest)) fastest = speed;
      cx += this.m[i] * x[i];
      cy += this.m[i] * y[i];
    }
    cx /= this.mass;
    cy /= this.mass;
    this.bounce += Math.abs(cy - this.centerY - terrain.grade * (cx - this.centerX));
    this.centerX = cx;
    this.centerY = cy;
    if (cx - this.startX > this.far) this.far = cx - this.startX;
    if (cx - this.startX < this.back) this.back = cx - this.startX;
    this.time += h;
    // NaN은 어떤 비교도 거짓이 되므로 '안쪽이 아니면'으로 묻는다.
    if (!(fastest < MAX_SPEED * MAX_SPEED)) this.broken = true;
  }

  /** 뼈가 원래 길이에서 가장 많이 어긋난 비율. */
  strain() {
    let worst = 0;
    for (let k = 0; k < this.boneA.length; k++) {
      const dx = this.x[this.boneB[k]] - this.x[this.boneA[k]];
      const dy = this.y[this.boneB[k]] - this.y[this.boneA[k]];
      worst = Math.max(worst, Math.abs(Math.sqrt(dx * dx + dy * dy) / this.boneRest[k] - 1));
    }
    return worst;
  }
}
