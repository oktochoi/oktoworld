export type InkId = "normal" | "rubber" | "steel" | "balloon" | "ice" | "glass";
export interface Material {
  name: string;
  note: string;
  /** 넓이당 질량(kg/m²). */
  density: number;
  friction: number;
  /** 튀는 정도. 재질의 이름이 아니라 이 게임이 고른 값이다. */
  bounce: number;
  /** 1m를 그릴 때 쓰는 잉크. */
  cost: number;
  /** 1m마다 위로 미는 힘(N). */
  lift: number;
  /** 한 번에 이보다 큰 충격량(N·s)을 받으면 깨진다. */
  brittle: number;
}
/** 선의 두께(m). */
export const THICK = 0.18;
export const INKS: Record<InkId, Material> = {
  normal: { name: "먹 잉크", note: "무엇이든 되는 기본 잉크", density: 1, friction: 0.55, bounce: 0.08, cost: 1, lift: 0, brittle: Infinity },
  rubber: { name: "고무 잉크", note: "부딪힌 것을 튕겨 내요", density: 0.9, friction: 0.8, bounce: 0.86, cost: 1.5, lift: 0, brittle: Infinity },
  steel: { name: "강철 잉크", note: "네 배 무겁고 튀지 않아요", density: 4, friction: 0.45, bounce: 0.02, cost: 1.6, lift: 0, brittle: Infinity },
  balloon: { name: "풍선 잉크", note: "위로 떠올라요. 다른 획이나 고리에 이어 보세요", density: 0.25, friction: 0.5, bounce: 0.3, cost: 1.4, lift: 3.4, brittle: Infinity },
  ice: { name: "얼음 잉크", note: "무엇이든 미끄러져요", density: 0.9, friction: 0, bounce: 0.03, cost: 1.2, lift: 0, brittle: Infinity },
  glass: { name: "유리 잉크", note: "값이 싸지만 세게 맞으면 깨져요", density: 0.7, friction: 0.35, bounce: 0.05, cost: 0.5, lift: 0, brittle: 1.4 },
};
export const INK_IDS = Object.keys(INKS) as InkId[];
