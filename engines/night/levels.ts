import type { Room } from "./anomalies.ts";

export type Level = "easy" | "normal" | "hard" | "endless";
export interface Rules {
  name: string;
  about: string;
  /** 자정부터 여섯 시까지가 현실에서 몇 초인지. 무한 근무는 한 바퀴의 길이다. */
  night: number;
  cameras: readonly Room[];
  /** 동시에 이만큼 쌓이면 경보가 울린다. */
  most: number;
  /** 경보가 울린 뒤 줄일 수 있는 시간. */
  grace: number;
  /** 사건 사이의 간격. 밤이 깊을수록 뒤쪽 값에 가까워진다. */
  gap: readonly [number, number];
  /** 이만큼은 아무 일도 없다. 정상 모습을 익히는 시간. */
  quiet: number;
  /** 틀린 신고 뒤 기다리는 시간. */
  penalty: number;
  /** 놓친 것이 되기까지의 시간을 늘리는 배수. 카메라가 적을수록 천천히 쌓이므로 더 오래 남긴다. */
  patience: number;
  specials: boolean;
  bonus: number;
}
const FOUR: Room[] = ["lobby", "hallway", "office", "entrance"];
const SIX: Room[] = ["lobby", "hallway", "office", "cafeteria", "parking", "entrance"];
const EIGHT: Room[] = ["lobby", "hallway", "office", "cafeteria", "parking", "laboratory", "storage", "entrance"];
export const LEVELS: Record<Level, Rules> = {
  easy: { name: "수습", about: "카메라 네 대, 6분", night: 360, cameras: FOUR, most: 5, grace: 30, gap: [34, 21], quiet: 28, penalty: 5, patience: 3, specials: false, bonus: 1 },
  normal: { name: "정식 근무", about: "카메라 여섯 대, 8분", night: 480, cameras: SIX, most: 4, grace: 25, gap: [30, 17], quiet: 26, penalty: 8, patience: 1.2, specials: true, bonus: 1.5 },
  hard: { name: "단독 근무", about: "카메라 여덟 대, 10분", night: 600, cameras: EIGHT, most: 3, grace: 25, gap: [33, 21], quiet: 24, penalty: 10, patience: 1.2, specials: true, bonus: 2.2 },
  endless: { name: "끝나지 않는 밤", about: "카메라 여덟 대, 무너질 때까지", night: 480, cameras: EIGHT, most: 4, grace: 20, gap: [26, 15], quiet: 24, penalty: 8, patience: 1.2, specials: true, bonus: 1.5 },
};
export const LEVEL_IDS = Object.keys(LEVELS) as Level[];

/** 신고를 보내고 결과가 오기까지. */
export const PROCESS = 2.4;
/** 막아 낸 뒤 화면이 돌아오는 동안의 잡음. */
export const RESTORE = 0.9;
export const LOCK = { hold: 7, wait: 22 };
export const CUT = { hold: 2.6, wait: 20 };
/** 문을 두드리기 시작한 뒤 잠글 수 있는 시간. */
export const BREACH = 24;
/** 짧은 사이에 틀린 신고가 이만큼 모이면 신고가 잠시 막힌다. */
export const SPAM = { count: 3, window: 60, hold: 20 };
/** 목록에 없는 카메라를 이만큼 보면 돌아올 수 없다. */
export const STARE = { notice: 2, someone: 5, closer: 9.5, end: 14 };
