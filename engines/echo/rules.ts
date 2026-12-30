/** 1초에 60번 계산한다. 화면이 몇 번 그려지든 이 수는 바뀌지 않는다. */
export const RATE = 60;
export const DT = 1 / RATE;
export const seconds = (value: number) => Math.round(value * RATE);

/** 가로로 넓은 화면과 세로로 긴 화면은 넓이가 같은 경기장을 돌려 쓴다. */
export type Shape = "wide" | "tall";
export const ARENA: Record<Shape, { width: number; height: number }> = {
  wide: { width: 1040, height: 660 },
  tall: { width: 660, height: 1040 },
};

/** 보이는 몸의 반지름과 부딪히는 반지름. 스친 것처럼 보이면 살아야 억울하지 않다. */
export const BODY = 25;
export const HIT = 17;

export const MOVE = {
  /** 1초에 가는 거리. */
  speed: 330,
  /** 한 걸음(1/60초)마다 원하는 속도와의 차이를 줄이는 비율. */
  gain: 0.24,
  brake: 0.2,
};
export const DASH = { ticks: 9, speed: 1080, cooldown: seconds(3), immune: 4 };

export const MODES = ["classic", "chaos", "pure", "daily", "practice"] as const;
export type Mode = (typeof MODES)[number];
export interface Rules {
  /** 분신 하나가 담는 길이. 이 간격으로 새 분신이 생긴다. */
  loop: number;
  items: boolean;
  dash: boolean;
  hazards: boolean;
  /** 부딪혀도 끝나지 않는다. */
  safe: boolean;
}
const base: Rules = { loop: seconds(10), items: true, dash: true, hazards: true, safe: false };
export const RULES: Record<Mode, Rules> = {
  classic: base,
  daily: base,
  chaos: { ...base, loop: seconds(5) },
  pure: { ...base, items: false, dash: false, hazards: false },
  practice: { ...base, hazards: false, safe: true },
};

/** 분신이 처음 나타나거나 처음으로 돌아갔을 때 부딪히지 않는 시간. */
export const PROTECT = seconds(0.8);
/** 나타날 자리를 미리 보여 주는 시간. */
export const FORESEE = seconds(1.2);
/** 보호가 끝났는데 아직 겹쳐 있으면 이만큼 더 봐준다. */
export const GRACE = seconds(0.5);
/** 분신이 대시하기 전에 번쩍이는 시간. */
export const TELL = seconds(0.35);

export const NEAR = { enter: 17, leave: 30, speed: 90, score: 50 };
export const COMBO = { ticks: seconds(3.5), step: 4, max: 5 };
export const multiplier = (combo: number) => Math.min(COMBO.max, 1 + Math.floor(combo / COMBO.step));

export type GemKind = "gem" | "rare" | "rainbow";
export const GEM: Record<GemKind, { score: number; life: number; radius: number }> = {
  gem: { score: 100, life: Infinity, radius: 15 },
  rare: { score: 500, life: seconds(6), radius: 18 },
  rainbow: { score: 1000, life: seconds(7), radius: 20 },
};
export const ITEMS = ["slow", "shield", "erase", "magnet", "ghost", "double"] as const;
export type ItemKind = (typeof ITEMS)[number];
export const LAST: Record<ItemKind, number> = {
  slow: seconds(5),
  shield: 0,
  erase: 0,
  magnet: seconds(7),
  ghost: seconds(3),
  double: seconds(8),
};
export const SLOW_RATE = 0.45;

/** 위험이 더해지는 시각(초). 모두 나타나기 전에 자리를 먼저 보여 준다. */
export const PLAN = { rare: 14, items: 20, rainbow: 30, pillars: [30, 42, 75], zones: 45, squeeze: 60 };
export const PILLAR = 34;
export const ZONE = { warn: seconds(2), live: seconds(2.6) };
export const SQUEEZE = { depth: 80, warn: seconds(3), move: seconds(2), hold: seconds(12), rest: seconds(13) };
