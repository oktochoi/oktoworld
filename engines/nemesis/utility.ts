import type { AttackId } from "./attacks.ts";

export const ACTIONS = ["attack", "chase", "retreat", "flank", "predictive", "deny", "shield", "counter", "dash", "trap", "summon"] as const;
export type Action = (typeof ACTIONS)[number];
export const ACTION_NAME: Record<Action, string> = { attack: "사격", chase: "추격", retreat: "후퇴", flank: "측면 이동", predictive: "예측 사격", deny: "구역 봉쇄", shield: "방어막", counter: "반격", dash: "돌진", trap: "함정", summon: "소환" };
/** 행동마다 쓸 수 있는 공격. 비어 있으면 움직이거나 막기만 한다. */
export const USES: Record<Action, readonly AttackId[]> = {
  attack: ["straight", "fan", "ring", "spiral", "bounce"],
  chase: [],
  retreat: [],
  flank: [],
  predictive: ["snipe"],
  deny: ["blast", "sweep", "well"],
  shield: [],
  counter: ["beam", "bolt"],
  dash: ["charge"],
  trap: ["mine"],
  summon: ["drone", "missile"],
};

/** 0~1을 0~1로 휘는 반응 곡선. */
export const rise = (x: number) => Math.min(1, Math.max(0, x));
export const fall = (x: number) => 1 - rise(x);
/** middle에서 절반이고 slope가 클수록 문턱처럼 꺾인다. */
export const sigmoid = (x: number, middle: number, slope: number) => 1 / (1 + Math.exp(-slope * (x - middle)));
/** center 둘레에서만 높다. */
export const near = (x: number, center: number, width: number) => Math.exp(-(((x - center) / width) ** 2));

export interface Situation {
  /** 적의 남은 체력과 플레이어의 남은 체력. 0~1. */
  hp: number;
  prey: number;
  /** 거리 ÷ 1,000. */
  distance: number;
  /** 지금 지키려는 거리 ÷ 1,000. */
  keep: number;
  /** 최근 공격이 맞은 비율. */
  success: number;
  /** 다가오는 플레이어 탄환이 얼마나 많은가. 0~1. */
  danger: number;
  /** 사이가 가려 있는가. */
  hidden: boolean;
  /** 플레이어가 한자리에 머무는 정도. 0~1. */
  settled: number;
  /** 플레이어가 적을 끼고 도는 정도. 0~1. */
  circling: number;
  /** 방금 대시가 끝났는가. */
  landed: boolean;
  /** 대시 뒤에 멈춰 서는 버릇. 0~1. */
  rests: number;
  helpers: number;
  shieldReady: boolean;
  last: Action | null;
  /** 최근에 고른 횟수가 전체에서 차지하는 비율. */
  recent(action: Action): number;
  /** 그 행동에 지금 쓸 수 있는 공격의 기대 성적. 없으면 -1. */
  promise(action: Action): number;
}

/** 행동마다 0 이상의 점수를 낸다. 할 수 없는 행동은 0이다. */
export function scores(s: Situation, out = new Float64Array(ACTIONS.length)) {
  const far = rise((s.distance - s.keep) / 0.35);
  const close = rise((s.keep - s.distance) / 0.25);
  ACTIONS.forEach((action, i) => {
    let v = 0;
    switch (action) {
      case "attack": v = 0.62 * (s.hidden ? 0.45 : 1); break;
      case "chase": v = 0.95 * far * (0.55 + 0.45 * fall(s.prey)) + (s.hidden ? 0.4 : 0); break;
      case "retreat": v = 0.8 * close * (0.4 + 0.6 * sigmoid(1 - s.hp, 0.55, 9)) + 0.25 * s.danger; break;
      case "flank": v = 0.3 + (s.hidden ? 0.55 : 0) + 0.3 * s.danger; break;
      case "predictive": v = (0.4 + 0.4 * s.circling + 0.2 * near(s.distance, 0.42, 0.25)) * (s.hidden ? 0.1 : 1); break;
      case "deny": v = 0.35 + 0.55 * s.settled + (s.hidden ? 0.35 : 0); break;
      case "shield": v = s.shieldReady ? 0.2 + 0.8 * s.danger * sigmoid(1 - s.hp, 0.35, 8) : 0; break;
      case "counter": v = (0.3 + (s.landed ? 0.5 + 0.6 * s.rests : 0)) * (s.hidden ? 0.2 : 1); break;
      case "dash": v = (0.32 + 0.45 * near(s.distance, 0.3, 0.18) + 0.2 * fall(s.prey)) * (s.hidden ? 0.1 : 1); break;
      case "trap": v = 0.28 + 0.45 * s.settled + 0.2 * close; break;
      case "summon": v = 0.55 * fall(s.helpers / 4) + 0.2 * fall(s.hp); break;
    }
    if (USES[action].length) {
      const p = s.promise(action);
      // 배운 성적은 점수를 0.5~1.8배로 바꾼다. 상황을 무시할 만큼 커지지는 않는다.
      v = p < 0 ? 0 : v * (0.5 + 1.3 * p);
    }
    // 방금 했거나 요즘 자주 한 행동은 덜 고른다.
    out[i] = v * (s.last === action ? 0.5 : 1) * (1 - 0.6 * s.recent(action));
  });
  return out;
}
/** 점수를 확률로 바꾼다. 온도가 낮을수록 가장 높은 것만 고른다. */
export function softmax(values: ArrayLike<number>, temperature: number) {
  const top = Math.max(...Array.from(values));
  const out = Array.from(values, (v) => (v > 0 ? Math.exp((v - top) / temperature) : 0));
  const sum = out.reduce((a, b) => a + b, 0);
  return sum ? out.map((v) => v / sum) : out;
}
export function draw(chances: readonly number[], random: () => number) {
  let left = random();
  for (let i = 0; i < chances.length; i++) if ((left -= chances[i]) < 0) return i;
  return chances.length - 1;
}
