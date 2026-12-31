import { createRandom, type Random } from "../random.ts";
import type { Looks } from "./people.ts";

/** 공항 경영. 플레이어의 검색대 옆에서 다른 검색대가 함께 돌아간다. */
export type Slot = 0 | 1 | 2;
export const SLOTS = ["오전", "오후", "저녁"] as const;
export interface Worker {
  id: number;
  name: string;
  looks: Looks;
  /** 1~5. 빠르기와 꼼꼼함. */
  speed: number;
  care: number;
  trait: string;
}
export type Facility = "lounge" | "shop" | "gate";
export const FACILITIES: Record<Facility, { name: string; gains: string; costs: readonly number[] }> = {
  lounge: { name: "대기 라운지", gains: "승객이 더 오래 기다려 줘요", costs: [1_500_000, 3_500_000, 7_000_000] },
  shop: { name: "면세점", gains: "승객 한 명의 수입이 늘어요", costs: [2_000_000, 4_500_000, 9_000_000] },
  gate: { name: "새 탑승구", gains: "찾아오는 승객이 늘어요", costs: [2_500_000, 5_500_000, 11_000_000] },
};
export interface Ops {
  /** 내 자리를 뺀 검색대의 수. */
  lanes: number;
  staff: Worker[];
  /** 검색대마다, 시간대마다 일하는 직원. */
  roster: (number | null)[][];
  levels: Record<Facility, number>;
  /** 0~100. 찾아오는 승객의 수를 움직인다. */
  fame: number;
}
export const newOps = (): Ops => ({ lanes: 0, staff: [], roster: [], levels: { lounge: 0, shop: 0, gate: 0 }, fame: 50 });
export const LANE_COST = [1_200_000, 4_000_000, 9_000_000] as const;
/** 직급이 열어 주는 것. */
export const opsLimit = (rank: number) => ({ lanes: rank < 4 ? 0 : rank < 6 ? 1 : rank < 8 ? 2 : 3, train: rank >= 5, facility: rank >= 8 });
export const wage = (w: Worker) => 24_000 + (w.speed + w.care) * 9_000;
export const hireCost = (w: Worker) => wage(w) * 3;
export const trainCost = (w: Worker) => (w.speed + w.care) * 60_000;
export const serviceTime = (w: Worker) => 15 / (0.55 + w.speed * 0.16);
export const accuracyOf = (w: Worker) => 0.78 + w.care * 0.04;
const TRAITS = ["콧노래를 불러요", "도장을 반듯하게 찍어요", "승객 이름을 다 외워요", "간식을 숨겨 둬요", "벨트 소리를 흉내 내요", "눈이 아주 좋아요", "늘 물을 권해요", "농담이 재미없어요"];
const NAMES = ["하진", "소율", "태오", "연두", "우주", "나린", "지우", "마음", "솔비", "강산", "여름", "겨울"];
/** 날마다 바뀌는 지원자 셋. */
export function candidates(seed: number, day: number, taken: readonly Worker[]): Worker[] {
  const r = createRandom((seed + day * 977) >>> 0);
  const names = NAMES.filter((n) => !taken.some((t) => t.name === n));
  return [0, 1, 2].map((i) => ({
    id: day * 10 + i, name: names.splice(r.int(names.length), 1)[0] ?? "새내기",
    looks: { skin: r(), hair: r(), style: r.int(6), outfit: 0, tall: 0.95 + r() * 0.1, wide: 0.95 + r() * 0.12 },
    speed: 1 + r.int(3), care: 1 + r.int(3), trait: TRAITS[r.int(TRAITS.length)],
  }));
}

export interface LaneReport {
  handled: number;
  wrong: number;
  busy: number;
  waited: number;
  wages: number;
}
interface Lane {
  queue: { at: number; hard: boolean }[];
  /** 지금 손님의 남은 시간. */
  left: number;
  report: LaneReport;
}
export interface OpsReport {
  lanes: LaneReport[];
  /** 열두 구간으로 나눈 시간대별 도착과 처리. */
  arrived: number[];
  handled: number[];
  lost: number;
  income: number;
  cost: number;
  fame: number;
}
/** 근무 동안 다른 검색대를 움직인다. 온 승객은 가장 짧은 줄에 선다. */
export class Floor {
  readonly lanes: Lane[];
  readonly arrived = new Array<number>(12).fill(0);
  readonly handled = new Array<number>(12).fill(0);
  lost = 0;
  income = 0;
  private next = 2;
  private readonly random: Random;
  private readonly ops: Ops;
  private readonly length: number;
  private readonly fare: number;
  constructor(ops: Ops, seed: number, length: number, pay: number) {
    this.ops = ops;
    this.random = createRandom(seed);
    this.length = length;
    this.fare = pay * (0.011 + ops.levels.shop * 0.003);
    this.lanes = Array.from({ length: ops.lanes }, () => ({ queue: [], left: 0, report: { handled: 0, wrong: 0, busy: 0, waited: 0, wages: 0 } }));
  }
  workerAt(lane: number, time: number): Worker | null {
    const slot = Math.min(2, Math.floor((time / this.length) * 3));
    return this.ops.staff.find((w) => w.id === this.ops.roster[lane]?.[slot]) ?? null;
  }
  /** 초당 도착. 검색대가 늘어도 손님이 저절로 늘지는 않는다. 평판과 탑승구가 늘린다. */
  rate(time: number) {
    const u = time / this.length;
    return (0.1 + this.ops.levels.gate * 0.035) * (0.5 + this.ops.fame / 100) * (0.7 + 0.6 * Math.sin(u * Math.PI) ** 2 + 0.25 * Math.sin(u * 12));
  }
  /** 어려운 손님을 만난 직원이 도움을 부르면 그 검색대를 돌려준다. */
  update(dt: number, time: number): { lane: number; worker: Worker }[] {
    const calls: { lane: number; worker: Worker }[] = [];
    if (!this.lanes.length) return calls;
    const bin = Math.min(11, Math.floor((time / this.length) * 12));
    const open = this.lanes.filter((_, i) => this.workerAt(i, time));
    if ((this.next -= dt) <= 0) {
      this.next = -Math.log(1 - this.random()) / Math.max(0.01, this.rate(time));
      this.arrived[bin]++;
      const short = open.sort((a, b) => a.queue.length - b.queue.length)[0];
      if (!short || short.queue.length >= 6 + this.ops.levels.lounge * 2) this.lost++;
      else short.queue.push({ at: time, hard: this.random() < 0.09 });
    }
    this.lanes.forEach((lane, i) => {
      const worker = this.workerAt(i, time);
      if (!worker) return;
      lane.report.wages += (wage(worker) / (this.length / 3)) * dt;
      if (lane.left > 0) {
        lane.report.busy += dt;
        if ((lane.left -= dt) > 0) return;
        lane.report.handled++;
        this.handled[bin]++;
        this.income += this.fare;
        if (this.random() > accuracyOf(worker)) lane.report.wrong++;
      }
      const now = lane.queue.shift();
      if (!now) return;
      lane.report.waited += time - now.at;
      if (now.hard) return void calls.push({ lane: i, worker });
      lane.left = -Math.log(1 - this.random()) * serviceTime(worker) * 0.6 + serviceTime(worker) * 0.4;
    });
    return calls;
  }
  close(): OpsReport {
    const lanes = this.lanes.map((l) => l.report);
    const handled = lanes.reduce((s, l) => s + l.handled, 0);
    const wrong = lanes.reduce((s, l) => s + l.wrong, 0);
    const wages = lanes.reduce((s, l) => s + l.wages, 0);
    const care = Object.values(this.ops.levels).reduce((a, b) => a + b, 0) * 40_000;
    const change = handled ? 6 * (1 - (wrong / handled) * 5) - (this.lost / Math.max(1, handled + this.lost)) * 16 : 0;
    return { lanes, arrived: this.arrived, handled: this.handled, lost: this.lost, income: Math.round(this.income), cost: Math.round(wages + care), fame: Math.max(0, Math.min(100, this.ops.fame + change)) };
  }
}
