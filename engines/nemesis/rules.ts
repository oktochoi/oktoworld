/** 한 걸음은 1/60초. 화면이 몇 Hz든 계산은 이 걸음으로만 나아간다. */
export const RATE = 60;
export const DT = 1 / RATE;
export const W = 1280;
export const H = 800;

export const PLAYER = {
  /** 맞는 크기는 보이는 몸보다 작다. */
  hit: 10,
  body: 17,
  accel: 14,
  dashTime: 0.17,
  dashSpeed: 1050,
  /** 대시가 끝난 뒤에도 잠깐 더 맞지 않는다. */
  dashSafe: 0.07,
  /** 한 번 맞으면 이만큼은 다시 맞지 않는다. */
  hurtSafe: 0.55,
  specialCooldown: 6,
  altCooldown: 14,
} as const;

/** 한 번에 잃는 체력의 상한. 어떤 공격도 한 방에 쓰러뜨리지 못한다. */
export const HARDEST = 0.35;

export const FORMS = [
  { id: "core", name: "CORE", from: 1, r: 26, speed: 95, about: "작은 핵 하나. 곧게 쏘고 천천히 다가온다" },
  { id: "hunter", name: "HUNTER", from: 5, r: 34, speed: 135, about: "날개를 펼치고 미사일을 쏘며 달려든다" },
  { id: "sentinel", name: "SENTINEL", from: 10, r: 44, speed: 85, about: "장갑 여섯 장과 도는 포탑. 뒤가 비어 있지 않다" },
  { id: "phantom", name: "PHANTOM", from: 15, r: 34, speed: 165, about: "당신처럼 움직이는 분신을 세우고 자리를 옮긴다" },
  { id: "nemesis", name: "NEMESIS", from: 20, r: 46, speed: 140, about: "당신이 고른 능력을 베껴 쓴다" },
  { id: "omega", name: "OMEGA", from: 30, r: 54, speed: 120, about: "전장을 바꾸며 공격을 이어 붙인다" },
] as const;
export const formOf = (stage: number) => FORMS.reduce((best, form, i) => (stage >= form.from ? i : best), 0);
export const isBoss = (stage: number) => stage % 5 === 0;

/**
 * 스테이지가 올리는 것은 이 다섯뿐이고, 배운 것과는 섞이지 않는다.
 * 새로 시작하면 모두 1스테이지 값으로 돌아간다.
 */
export function tier(stage: number) {
  const n = stage - 1;
  return {
    hp: Math.round(640 * (1 + 0.15 * n) * 1.022 ** n * (isBoss(stage) ? 1.3 : 1)),
    damage: Math.min(3.2, 1 + 0.045 * n),
    bullet: Math.min(1.55, 0.92 + 0.022 * n),
    /** 한 공격이 끝나고 다음을 고르기까지의 쉼. */
    rest: Math.max(0.2, 0.7 - 0.03 * n),
    /** 탄환 수와 되풀이 횟수를 늘리는 단계. */
    power: Math.min(6, Math.floor(stage / 5)),
  };
}
