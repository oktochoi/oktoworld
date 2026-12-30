import { headY, viewOf, type Fit } from "./body.ts";

export type ItemId = "shield" | "slow" | "ghost" | "double" | "freeze" | "recover" | "reflect" | "blast";
export const ITEMS: Record<ItemId, { name: string; note: string; seconds: number; color: string }> = {
  shield: { name: "보호막", note: "한 번 막아 줘요", seconds: 15, color: "#36D8FF" },
  slow: { name: "느린 시간", note: "레이저가 느려져요", seconds: 6, color: "#B271FF" },
  ghost: { name: "투명 인간", note: "모든 빛이 지나가요", seconds: 4, color: "#C9D6FF" },
  double: { name: "두 배 점수", note: "점수가 두 배", seconds: 10, color: "#D9FF72" },
  freeze: { name: "정지", note: "레이저가 멈춰요", seconds: 3, color: "#8FE9FF" },
  recover: { name: "회복", note: "생명 하나", seconds: 0, color: "#7CFFB2" },
  reflect: { name: "반사", note: "피한 빛을 되돌려요", seconds: 14, color: "#FFB020" },
  blast: { name: "에너지 폭발", note: "모든 레이저를 없애요", seconds: 0, color: "#FF7A3D" },
};
export const ITEM_IDS = Object.keys(ITEMS) as ItemId[];
/** 손을 대고 이만큼 머물러야 얻는다. 잠깐 튄 좌표로는 얻지 못한다. */
export const HOLD = 0.16;
export const LIFE = 7;
export const REACH = 0.36;

/** 손이 편하게 닿고 카메라에도 보이는 자리. 손을 못 보면 머리가 닿는 자리에 둔다. */
export function spot(fit: Fit, random: () => number, side = random() < 0.5 ? -1 : 1): [number, number] {
  if (!fit.hands) return [side * (0.55 + 0.35 * random()) * (side < 0 ? fit.left : fit.right), headY(fit)];
  const v = viewOf(fit);
  const x = side * (0.75 + 0.4 * random());
  const y = -0.25 - 0.75 * random();
  return [Math.max(v.left + 0.3, Math.min(v.right - 0.3, x)), Math.max(v.top + 0.3, Math.min(v.bottom - 0.3, y))];
}
