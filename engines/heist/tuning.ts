import type { GuardKind } from "./level.ts";
import type { Eye } from "./sight.ts";

export const RUN = 3.1;
export const SNEAK = 1.45;
export const BODY = 0.26;
export const DASH_SPEED = 9.5;
/** 걸음 수. */
export const DASH_TICKS = 10;
export const DASH_COOL = 66;
export const REACH = 1.05;
export const TOUCH = 0.52;
export const PUSH = 1.3;
/** 되감을 수 있는 가장 긴 걸음 수와 처음 가진 힘(초). */
export const REWIND = 300;
export const ENERGY = 10;
export const CRYSTAL = 3;

export type Ability = "freeze" | "swap" | "decoy" | "overclock" | "phase" | "anchor";
export const ABILITIES: Record<Ability, { name: string; cost: number; ticks: number; note: string }> = {
  freeze: { name: "멈춤", cost: 2, ticks: 120, note: "2초 동안 경비와 장치가 멈춰요" },
  swap: { name: "자리 바꾸기", cost: 1, ticks: 0, note: "가장 가까운 분신과 자리를 바꿔요" },
  decoy: { name: "잔상", cost: 1, ticks: 240, note: "서 있던 자리에 4초짜리 잔상을 남겨요" },
  overclock: { name: "가속", cost: 1, ticks: 180, note: "3초 동안 1.5배로 달려요" },
  phase: { name: "위상", cost: 1, ticks: 90, note: "1.5초 동안 보라색 시간 장벽을 지나요" },
  anchor: { name: "시간 닻", cost: 2, ticks: 0, note: "닻을 내린 순간으로 한 번 돌아와요" },
};
export interface Build extends Eye {
  speed: number;
  chase: number;
  /** 소리를 듣는 배율. */
  ear: number;
  /** 다 알아채기까지 가까이에서 걸리는 초. */
  notice: number;
  turn: number;
  fly: boolean;
}
const eye = (range: number, degrees: number) => ({ range, half: (degrees * Math.PI) / 360, cos: Math.cos((degrees * Math.PI) / 360) });
export const GUARDS: Record<GuardKind, Build> = {
  watcher: { ...eye(4.6, 62), speed: 1.25, chase: 3.35, ear: 1, notice: 0.5, turn: 3.4, fly: false },
  seeker: { ...eye(3.4, 80), speed: 1.7, chase: 3.5, ear: 2.2, notice: 0.55, turn: 4.4, fly: true },
  sentinel: { ...eye(5.6, 100), speed: 0.7, chase: 2.5, ear: 0.8, notice: 0.7, turn: 1.9, fly: false },
  mirror: { ...eye(4.8, 66), speed: 1.3, chase: 3.4, ear: 1, notice: 0.5, turn: 3.6, fly: false },
  chronos: { ...eye(0, 10), speed: 0, chase: 0, ear: 0, notice: 9, turn: 1.1, fly: false },
};
/** 한 판에 가지고 들어가는 힘. 무한 모드에서 자란다. */
export interface Kit {
  rewind: number;
  slots: number;
  linger: number;
  dashes: number;
  speed: number;
  notice: number;
  magnet: number;
  regen: number;
  ability: Ability | null;
}
export const KIT: Kit = { rewind: REWIND, slots: 1, linger: 0, dashes: 1, speed: 1, notice: 1, magnet: 0, regen: 0, ability: null };
