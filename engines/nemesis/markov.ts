/** 움직임의 열 가지 상태. 0은 오른쪽이고 화면에서 시계 방향으로 45도씩 돈다. */
export const STATES = ["RIGHT", "DOWN_RIGHT", "DOWN", "DOWN_LEFT", "LEFT", "UP_LEFT", "UP", "UP_RIGHT", "IDLE", "DASH"] as const;
export const N = STATES.length;
export const IDLE = 8;
export const DASH = 9;

/** 실제로 움직인 빠르기에서 상태를 읽는다. 키를 눌렀는지는 묻지 않는다. */
export function classify(vx: number, vy: number, dashing: boolean) {
  if (dashing) return DASH;
  if (vx * vx + vy * vy < 40 * 40) return IDLE;
  return (Math.round(Math.atan2(vy, vx) / (Math.PI / 4)) + 8) % 8;
}
const DX = Array.from({ length: 8 }, (_, i) => Math.cos((i * Math.PI) / 4));
const DY = Array.from({ length: 8 }, (_, i) => Math.sin((i * Math.PI) / 4));

/**
 * 상태 전이의 횟수를 세어 다음 상태의 확률을 낸다.
 * 본 적 없는 전이도 0이 되지 않게 모든 칸에 alpha를 더하고(라플라스 평활),
 * 새로 셀 때마다 같은 줄의 옛 횟수를 keep만큼 줄여 버릇이 바뀌면 따라간다.
 */
export class Markov {
  readonly order: 1 | 2;
  readonly counts: Float64Array;
  readonly alpha: number;
  readonly keep: number;
  /** 하던 움직임을 이어 갈 것이라는 처음의 믿음. 이만큼 본 것으로 치고 시작한다. */
  readonly stay: number;
  constructor({ order = 1, alpha = 0.4, keep = 0.97, stay = 0 }: { order?: 1 | 2; alpha?: number; keep?: number; stay?: number } = {}) {
    this.stay = stay;
    this.order = order;
    this.alpha = alpha;
    this.keep = keep;
    this.counts = new Float64Array(N ** (order + 1));
  }
  private row(before: number, now: number) {
    return (this.order === 2 ? before * N + now : now) * N;
  }
  observe(before: number, now: number, next: number) {
    const at = this.row(before, now);
    for (let j = 0; j < N; j++) this.counts[at + j] *= this.keep;
    this.counts[at + next]++;
  }
  /** 이 줄에 쌓인 표본의 무게. */
  mass(before: number, now: number) {
    const at = this.row(before, now);
    let sum = 0;
    for (let j = 0; j < N; j++) sum += this.counts[at + j];
    return sum;
  }
  probability(before: number, now: number, next: number) {
    return (this.counts[this.row(before, now) + next] + this.alpha + (next === now ? this.stay : 0)) / (this.mass(before, now) + this.alpha * N + this.stay);
  }
  /** 가장 그럴듯한 다음 상태. */
  guess(before: number, now: number) {
    let best = 0;
    for (let j = 1; j < N; j++) if (this.probability(before, now, j) > this.probability(before, now, best)) best = j;
    return best;
  }
  /**
   * 표본 한 칸을 step초로 보고 seconds 뒤까지 옮겨 갈 평균 거리.
   * 한 칸마다 확률 벡터에 전이 행렬을 곱하고, 방향마다 확률 × 빠르기를 더한다.
   */
  drift(before: number, now: number, seconds: number, step: number, speed: number, dash: number): [number, number] {
    let x = 0;
    let y = 0;
    let p = new Float64Array(N);
    if (this.order === 2) for (let j = 0; j < N; j++) p[j] = this.probability(before, now, j);
    else p[now] = 1;
    let left = seconds;
    for (let k = 0; left > 1e-6 && k < 24; k++) {
      if (this.order === 1 || k) {
        const next = new Float64Array(N);
        for (let i = 0; i < N; i++) {
          if (p[i] < 1e-4) continue;
          for (let j = 0; j < N; j++) next[j] += p[i] * this.probability(i, i, j);
        }
        p = next;
      }
      const dt = Math.min(step, left);
      left -= dt;
      for (let j = 0; j < 8; j++) {
        x += p[j] * DX[j] * speed * dt;
        y += p[j] * DY[j] * speed * dt;
      }
      // 대시는 방향을 따로 세지 않으므로 지금 가던 쪽으로 본다.
      if (now < 8) {
        x += p[DASH] * DX[now] * dash * dt;
        y += p[DASH] * DY[now] * dash * dt;
      }
    }
    return [x, y];
  }
  /** 오래 기억할 때 한 줄의 무게가 most를 넘지 않게 줄인다. */
  fade(share: number, most: number) {
    for (let at = 0; at < this.counts.length; at += N) {
      let sum = 0;
      for (let j = 0; j < N; j++) sum += this.counts[at + j];
      const scale = Math.min(share, sum ? most / sum : 0);
      for (let j = 0; j < N; j++) this.counts[at + j] *= scale;
    }
  }
}
