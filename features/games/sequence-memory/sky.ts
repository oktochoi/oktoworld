/** 별의 위치, 소리, 별자리 이름. 화면과 상관없는 계산만 둔다. */

export const STAR_COUNT = 9;
export const SKY_SIZE = 400;

export interface Star {
  x: number;
  y: number;
  radius: number;
}

/** 3×3 구역마다 하나씩, 구역 안에서 흩뜨린다. 별끼리 겹치지 않아 손가락으로 누를 수 있다. */
export function createSky(random: () => number): Star[] {
  const cell = SKY_SIZE / 3;
  const jitter = 30;
  return Array.from({ length: STAR_COUNT }, (_, index) => ({
    x: Math.round((index % 3) * cell + cell / 2 + (random() * 2 - 1) * jitter),
    y: Math.round(
      Math.floor(index / 3) * cell + cell / 2 + (random() * 2 - 1) * jitter,
    ),
    radius: 5 + Math.round(random() * 3),
  }));
}

/** 시드가 같으면 같은 값이 나오는 생성기. 서버와 브라우저의 첫 화면을 맞춘다. */
export function seededRandom(seed: number) {
  let value = seed;
  return () => {
    value = (value * 1664525 + 1013904223) % 4294967296;
    return value / 4294967296;
  };
}

/** 어떤 순서로 눌러도 어울리는 5음 음계. 위에 있는 별일수록 높은 소리가 난다. */
const SCALE = [
  261.63, 293.66, 329.63, 392, 440, 523.25, 587.33, 659.25, 783.99,
];

export function starTone(star: number): number {
  const rowFromBottom = 2 - Math.floor(star / 3);
  return SCALE[rowFromBottom * 3 + (star % 3)];
}

/** 바로 앞의 별을 뺀 나머지에서 고르게 뽑는다. */
export function pickNextStar(
  previous: number | undefined,
  random: () => number,
): number {
  if (previous === undefined) return Math.floor(random() * STAR_COUNT);
  const step = 1 + Math.floor(random() * (STAR_COUNT - 1));
  return (previous + step) % STAR_COUNT;
}

const MOODS = [
  "졸린", "수줍은", "배고픈", "용감한", "느긋한", "들뜬",
  "꿈꾸는", "엉뚱한", "부지런한", "길 잃은", "노래하는", "심심한",
];
const FIGURES = [
  "고래", "문어", "여우", "주전자", "우산", "고양이",
  "로봇", "달팽이", "기린", "자전거", "펭귄", "선인장",
];

/** 순서가 같으면 이름도 같다. */
export function constellationName(sequence: readonly number[]): string {
  const hash = sequence.reduce(
    (value, star) => (value * 31 + star + 1) % 1_000_003,
    7,
  );
  const mood = MOODS[hash % MOODS.length];
  const figure = FIGURES[Math.floor(hash / MOODS.length) % FIGURES.length];
  return `${mood} ${figure}자리`;
}
