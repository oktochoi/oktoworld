import type { InkId } from "./materials.ts";
import type { P } from "./geometry.ts";

/** 그릴 수 있는 종이의 크기(m). */
export const W = 10;
export const H = 11;
export type Look = "earth" | "stone" | "wood" | "cloud";
export type Theme = "meadow" | "dusk" | "sky" | "storm" | "dream";
/** 비구름이 떨어뜨리는 것. */
export type Fall = "drop" | "hail" | "rock";
export type Item =
  | { t: "land"; p: readonly P[]; look: Look }
  | { t: "rock"; x: number; y: number; r: number; at?: number; vx?: number }
  | { t: "ball"; x: number; y: number; r: number; at?: number; vx?: number }
  | { t: "crate"; x: number; y: number; w: number; h: number; dense?: number }
  | { t: "domino"; x: number; y: number; h: number }
  | { t: "plank"; x: number; y: number; w: number; a?: number; pin?: boolean; stiff?: number; limit?: number }
  | { t: "bridge"; x1: number; x2: number; y: number; n: number; holes: readonly number[] }
  | { t: "cloud"; x: number; y: number; w: number; fall: Fall; from: number; to: number; every: number; r?: number }
  | { t: "cannon"; x: number; y: number; a: number; v: number; at: readonly number[]; r: number }
  | { t: "thorn"; x: number; y: number; w: number; down?: boolean }
  | { t: "bell"; x: number; y: number; opens: string }
  | { t: "button"; x: number; y: number; w: number; opens: string }
  | { t: "gate"; x: number; y: number; h: number; id: string }
  | { t: "cage"; x: number; y: number; id: string }
  | { t: "basket"; x: number; y: number }
  | { t: "star"; x: number; y: number }
  | { t: "gem"; x: number; y: number }
  | { t: "nest"; x: number; y: number }
  | { t: "wind"; x: number; y: number; w: number; h: number; push: number; from: number; to: number }
  | { t: "bolt"; x: number | "octo"; at: number }
  | { t: "sea"; y: number };
/** 별 셋째의 조건. */
export type Special =
  | { k: "strokes"; n: number }
  | { k: "still" }
  | { k: "gem" }
  | { k: "clash" }
  | { k: "aloft" }
  | { k: "time"; n: number }
  | { k: "bounce"; n: number }
  | { k: "ink"; n: number };
export interface Level {
  id: string;
  name: string;
  theme: Theme;
  /** 화면 위의 한 줄 목표. */
  goal: string;
  /** 퍼즐에 든 물리 원리. 두 번째 힌트로 보인다. */
  idea: string;
  /** survive는 time초를 버티고, 나머지는 time초 안에 이룬다. */
  aim: "survive" | "reach" | "collect" | "free";
  time: number;
  ink: number;
  par: number;
  strokes: number;
  inks: readonly InkId[];
  octos: readonly { x: number; y: number; walk?: 1 | -1 }[];
  items: readonly Item[];
  special: Special;
  /** 진행하는 동안에도 그릴 수 있다. */
  live?: boolean;
  gravity?: number;
}
export const box = (x: number, y: number, w: number, h: number, look: Look = "earth"): Item => ({ t: "land", look, p: [[x, y], [x + w, y], [x + w, y + h], [x, y + h]] });
export const specialText = (s: Special) =>
  s.k === "strokes" ? (s.n === 1 ? "한 획으로 해결" : `${s.n}획 안에 해결`)
  : s.k === "still" ? "옥토를 제자리에 지키기"
  : s.k === "gem" ? "조개 진주 얻기"
  : s.k === "clash" ? "위험한 것끼리 부딪치게 하기"
  : s.k === "aloft" ? "그림이 땅에 닿지 않기"
  : s.k === "time" ? `${s.n}초 안에 도착`
  : s.k === "bounce" ? `고무로 ${s.n}번 튕기기`
  : `잉크 ${s.n} 이하`;
/** 첫 번째 힌트. 무엇을 보아야 하는지만 말한다. */
export const STAR_HINT: Record<Level["aim"], string> = {
  survive: "옥토가 보는 쪽에서 위험이 와요. 무엇이 어디로 움직일지 먼저 지켜보세요",
  reach: "옥토는 앞으로만 걸어요. 길이 끊기거나 막힌 곳을 찾아보세요",
  collect: "별이 있는 높이까지 옥토를 보낼 방법을 생각해 보세요",
  free: "옥토가 보는 것이 새장을 여는 열쇠예요. 무엇을 움직여야 닿을까요",
};
