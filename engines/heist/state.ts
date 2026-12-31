/**
 * 변하는 모든 것을 숫자 배열 하나에 담는다. 객체를 가리키는 값이 없으므로 배열을 베끼면 그 순간이 통째로 남고,
 * 도로 베끼면 통째로 돌아온다. 아래는 배열의 몇 번째에 무엇이 있는지 적은 표다.
 */
export const G = {
  tick: 0, status: 1, cause: 2, rng: 3, frozen: 4,
  x: 5, y: 6, vx: 7, vy: 8, dir: 9, dash: 10, cool: 11, dx: 12, dy: 13,
  gems: 14, keys: 15, hidden: 16, phase: 17, over: 18, sneak: 19, walked: 20, seen: 21,
  decoyX: 22, decoyY: 23, decoy: 24, act: 25, push: 26, relic: 27, phaseNo: 28, still: 29, by: 30, charges: 31,
  size: 32,
} as const;
/** 장치 하나의 칸. on은 켜짐, t는 남은 시간이나 진행, x·y는 자리, v는 방향이나 모양, n은 신호. */
export const D = { on: 0, t: 1, x: 2, y: 3, v: 4, n: 5, size: 6 } as const;
export const A = { x: 0, y: 1, dir: 2, state: 3, t: 4, gauge: 5, leg: 6, tx: 7, ty: 8, prey: 9, lost: 10, walk: 11, look: 12, size: 13 } as const;
export const E = { id: 0, x: 1, y: 2, dir: 3, off: 4, live: 5, act: 6, sneak: 7, size: 8 } as const;
export const SLOTS = 3;

export const PLAY = 0;
export const CAUGHT = 1;
export const WON = 2;
/** 잡힌 까닭. */
export const BY_GUARD = 1;
export const BY_LASER = 2;

export const IDLE = 0;
export const PATROL = 1;
export const SUSPICIOUS = 2;
export const INVESTIGATE = 3;
export const DETECTING = 4;
export const CHASE = 5;
export const SEARCH = 6;
export const RETURN = 7;
export const STUNNED = 8;
export const STATE_NAME = ["가만히", "순찰", "의심", "조사", "발견 중", "추격", "수색", "복귀", "멈칫"] as const;

export const HZ = 60;
export const STEP = 1 / HZ;
/** 분신의 기록 한 걸음에 적는 것. 자리, 보는 쪽, 한 일. */
export const TAPE = 4;
export const DID_ACT = 1;
export const DID_SNEAK = 2;
export const DID_DASH = 4;
export const DID_NOISE = 8;

/** 걸음마다의 상태를 되돌아갈 만큼만 간직하는 고리. 처음에 잡은 자리만 되쓴다. */
export class Ring {
  readonly data: Float64Array;
  readonly room: number;
  readonly width: number;
  private readonly ticks: Float64Array;
  constructor(width: number, room: number) {
    this.width = width;
    this.room = room;
    this.data = new Float64Array(width * room);
    this.ticks = new Float64Array(room).fill(-1);
  }
  save(tick: number, state: Float64Array) {
    const at = tick % this.room;
    this.ticks[at] = tick;
    this.data.set(state, at * this.width);
  }
  has(tick: number) {
    return tick >= 0 && this.ticks[tick % this.room] === tick;
  }
  load(tick: number, state: Float64Array) {
    if (!this.has(tick)) return false;
    const at = (tick % this.room) * this.width;
    state.set(this.data.subarray(at, at + this.width));
    return true;
  }
  /** 저장된 순간의 값 하나를 꺼낸다. 시간줄을 그릴 때 쓴다. */
  peek(tick: number, field: number) {
    return this.data[(tick % this.room) * this.width + field];
  }
  /** 지금부터 거슬러 끊기지 않고 남은 가장 오래된 순간. */
  oldest(now: number) {
    let t = now;
    while (this.has(t - 1) && now - t < this.room - 1) t--;
    return t;
  }
  /** 돌아간 시점보다 뒤의 기록은 버려진 미래다. */
  forget(after: number) {
    for (let i = 0; i < this.room; i++) if (this.ticks[i] > after) this.ticks[i] = -1;
  }
  clear() {
    this.ticks.fill(-1);
  }
}
