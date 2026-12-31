import type { Gear } from "./upgrades.ts";
import { upkeep } from "./upgrades.ts";

/** 직급과 기본급. 게임 속 돈이며 실제 급여와 관계없다. */
export interface Rank {
  name: string;
  pay: number;
  /** 지금 직급에서 채워야 하는 평가. 마지막 직급에는 없다. */
  need: Need | null;
}
export interface Need {
  handled: number;
  accuracy: number;
  trust: number;
  satisfaction: number;
  /** 이 직급에서 푼 특별 사건. */
  events: number;
}
const need = (handled: number, accuracy: number, trust: number, satisfaction: number, events: number): Need => ({ handled, accuracy, trust, satisfaction, events });
export const RANKS: readonly Rank[] = [
  { name: "수습사원", pay: 80_000, need: need(12, 0.7, 50, 40, 0) },
  { name: "신입사원", pay: 120_000, need: need(26, 0.75, 55, 45, 1) },
  { name: "주임", pay: 180_000, need: need(34, 0.78, 60, 50, 2) },
  { name: "대리", pay: 250_000, need: need(42, 0.8, 62, 50, 3) },
  { name: "과장", pay: 350_000, need: need(50, 0.82, 65, 55, 3) },
  { name: "차장", pay: 500_000, need: need(56, 0.84, 68, 55, 4) },
  { name: "부장", pay: 750_000, need: need(62, 0.85, 70, 60, 4) },
  { name: "보안실장", pay: 1_000_000, need: need(70, 0.86, 72, 60, 5) },
  { name: "공항장", pay: 2_000_000, need: null },
];
/** 지금 직급에 오른 뒤의 성과. */
export interface Record {
  handled: number;
  correct: number;
  events: number;
}
export interface Check {
  id: keyof Need;
  name: string;
  have: number;
  want: number;
  percent?: boolean;
}
export function review(rank: number, record: Record, trust: number, satisfaction: number): Check[] {
  const n = RANKS[rank].need;
  if (!n) return [];
  const out: Check[] = [
    { id: "handled", name: "처리한 승객", have: record.handled, want: n.handled },
    { id: "accuracy", name: "정확도", have: record.handled ? record.correct / record.handled : 0, want: n.accuracy, percent: true },
    { id: "trust", name: "관리자 신뢰도", have: Math.round(trust), want: n.trust },
    { id: "satisfaction", name: "승객 만족도", have: Math.round(satisfaction), want: n.satisfaction },
  ];
  if (n.events) out.push({ id: "events", name: "해결한 사건", have: record.events, want: n.events });
  return out;
}
export const promotable = (checks: readonly Check[]) => checks.length > 0 && checks.every((c) => c.have >= c.want);

/** 한 근무의 성적. */
export interface Work {
  handled: number;
  correct: number;
  /** 놓친 것과 억울하게 막은 것. */
  missed: number;
  blamed: number;
  streak: number;
  complaints: number;
  /** 사건에서 받은 돈. */
  bonus: number;
  tips: number;
  waited: number;
}
export interface PayLine {
  id: "base" | "piece" | "accuracy" | "streak" | "events" | "complaints" | "mistakes" | "upkeep" | "ops" | "floor";
  name: string;
  note: string;
  amount: number;
}
const round = (n: number) => Math.round(n / 100) * 100;
/** 비율은 모두 기본급에 곱한다. 승진하면 모든 줄이 함께 커져 옛 장비 값이 싸게 느껴진다. */
export const RATE = { piece: 0.022, accuracy: 0.5, floor: 0.7, streak: 0.02, mistake: 0.05, complaint: 0.03, least: 0.4 };
export function payslip(rank: number, work: Work, gear: Gear, ops = 0): PayLine[] {
  const base = RANKS[rank].pay;
  const accuracy = work.handled ? work.correct / work.handled : 0;
  const lines: PayLine[] = [
    { id: "base", name: "기본급", note: RANKS[rank].name, amount: base },
    { id: "piece", name: "처리 수당", note: `${work.handled}명`, amount: round(base * RATE.piece * work.handled) },
    { id: "accuracy", name: "정확도 보너스", note: `${Math.round(accuracy * 100)}%`, amount: work.handled >= 5 ? round(base * RATE.accuracy * Math.max(0, (accuracy - RATE.floor) / (1 - RATE.floor))) : 0 },
    { id: "streak", name: "연속 정답 보너스", note: `최고 ${work.streak}번`, amount: round(base * RATE.streak * Math.max(0, work.streak - 2)) },
    { id: "events", name: "사건과 팁", note: "", amount: round(work.bonus + work.tips) },
    { id: "mistakes", name: "오판", note: `${work.missed + work.blamed}번`, amount: -round(base * RATE.mistake * (work.missed + work.blamed)) },
    { id: "complaints", name: "민원", note: `${work.complaints}건`, amount: -round(base * RATE.complaint * work.complaints) },
    { id: "upkeep", name: "장비 유지비", note: "", amount: -upkeep(gear) },
  ];
  if (ops) lines.push({ id: "ops", name: "검색대 운영", note: "수입에서 비용을 뺀 값", amount: round(ops) });
  // 서툰 날에도 다음 장비에 조금은 가까워진다.
  const total = lines.reduce((s, l) => s + l.amount, 0);
  const least = round(base * RATE.least);
  if (total < least) lines.push({ id: "floor", name: "최저 보장", note: "", amount: least - total });
  return lines.filter((l) => l.amount || l.id === "base");
}
export const total = (lines: readonly PayLine[]) => lines.reduce((s, l) => s + l.amount, 0);
export const won = (n: number) => `${n < 0 ? "-" : ""}₩${Math.abs(Math.round(n)).toLocaleString("ko-KR")}`;
