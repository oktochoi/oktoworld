import { SEEN, type Body } from "../../../engines/laser/body.ts";

const mean = (list: readonly number[]) => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : 0);
class Ring {
  readonly list: number[] = [];
  private readonly size: number;
  constructor(size: number) {
    this.size = size;
  }
  push(value: number) {
    this.list.push(value);
    if (this.list.length > this.size) this.list.shift();
  }
}
/** 디버그 화면의 수치. 최근 것만 기억하고 어디에도 보내지 않는다. */
export class Meter {
  private readonly frames = new Ring(120);
  private readonly samples = new Ring(60);
  private readonly cost = new Ring(120);
  private readonly wait = new Ring(120);
  private readonly rough = new Ring(60);
  private readonly smooth = new Ring(60);
  private before: { raw: number[]; body: number[] } | null = null;
  frame(now: number) {
    this.frames.push(now);
  }
  sample({ taken, ms }: { taken: number; ms: number }) {
    this.samples.push(taken);
    this.cost.push(ms);
  }
  /** 화면에 그린 순간 그 모습이 찍힌 지 얼마나 됐는가(ms). */
  shown(age: number) {
    if (age >= 0 && age < 1000) this.wait.push(age);
  }
  /** 한 장 사이에 코와 두 어깨가 움직인 거리의 평균. 가만히 있을 때의 이 값이 떨림이다. */
  jitter(raw: Body, body: Body) {
    const now = { raw: Array.from(raw.p.subarray(0, 10)), body: Array.from(body.p.subarray(0, 10)) };
    const { before } = this;
    this.before = now;
    if (!before) return;
    for (const [key, ring] of [["raw", this.rough], ["body", this.smooth]] as const) {
      let sum = 0;
      let n = 0;
      for (const i of [0, 3, 4]) {
        if (raw.c[i] <= SEEN) continue;
        sum += Math.hypot(now[key][i * 2] - before[key][i * 2], now[key][i * 2 + 1] - before[key][i * 2 + 1]);
        n++;
      }
      if (n) ring.push(sum / n);
    }
  }
  read() {
    const rate = ({ list }: Ring) => (list.length > 1 ? ((list.length - 1) * 1000) / (list.at(-1)! - list[0]) : 0);
    const sorted = [...this.cost.list].sort((a, b) => a - b);
    return {
      renderFps: rate(this.frames),
      poseFps: rate(this.samples),
      inferMean: mean(this.cost.list),
      inferP95: sorted[Math.floor(sorted.length * 0.95)] ?? 0,
      latency: mean(this.wait.list),
      jitterRaw: mean(this.rough.list),
      jitterFiltered: mean(this.smooth.list),
    };
  }
}
