/**
 * 유전자. 근육마다 진폭, 주파수, 위상 셋이고 모두 0~1로 적는다.
 * 크기가 같아야 돌연변이의 세기를 한 숫자로 정할 수 있다. 위상은 1을 넘으면 0으로 돌아온다.
 * 몸의 구조도 함께 진화시키려면 여기에 염색체를 하나 더 붙인다(지금은 고정이다).
 */
export const GENES_PER_MUSCLE = 3;
export const AMPLITUDE = 0;
export const FREQUENCY = 1;
export const PHASE = 2;

export const RANGE = {
  /** 쉬는 길이에서 늘고 주는 비율. 더 크면 걷지 않고 튀어 올라 구른다. */
  amplitude: [0, 0.3],
  /** 1초에 줄었다 늘어나는 횟수. */
  frequency: [0.3, 1.8],
} as const;

export const isPhase = (gene: number) => gene % GENES_PER_MUSCLE === PHASE;
export const amplitudeOf = (gene: number) => RANGE.amplitude[0] + gene * (RANGE.amplitude[1] - RANGE.amplitude[0]);
export const frequencyOf = (gene: number) => RANGE.frequency[0] + gene * (RANGE.frequency[1] - RANGE.frequency[0]);

export const wrap = (value: number) => value - Math.floor(value);
/** 끝을 넘으면 거울처럼 되돌린다. 잘라 내면 0과 1에 유전자가 몰린다. */
export const reflect = (value: number) => {
  const t = value - 2 * Math.floor(value / 2);
  return t > 1 ? 2 - t : t;
};
/** 고리 위에서 a에서 b로 가는 짧은 쪽 거리. -0.5~0.5. */
export const around = (a: number, b: number) => {
  const d = b - a;
  return d - Math.round(d);
};
