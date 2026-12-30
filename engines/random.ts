/**
 * 씨앗으로 시작하는 난수. 지금 상태를 숫자 하나로 꺼내고 되돌릴 수 있어서
 * 진화를 저장했다가 이어도 저장하지 않았을 때와 똑같이 흘러간다.
 * 브라우저마다 끝자리가 다를 수 있는 Math.log, Math.cos는 쓰지 않는다.
 */
export interface Random {
  (): number;
  state: number;
  /** 평균 0, 표준편차 1. 균등 난수 12개를 더한 근사라 ±6을 넘지 않는다. */
  gauss(): number;
  /** 0 이상 n 미만의 정수. */
  int(n: number): number;
}

export function createRandom(seed: number): Random {
  // mulberry32
  const random = (() => {
    random.state = (random.state + 0x6d2b79f5) >>> 0;
    const s = random.state;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }) as Random;
  random.state = seed >>> 0;
  random.gauss = () => {
    let sum = -6;
    for (let i = 0; i < 12; i++) sum += random();
    return sum;
  };
  random.int = (n) => Math.floor(random() * n);
  return random;
}

/**
 * sin(2π·turns). 더하기와 곱하기만으로 구해 어느 기기에서나 끝자리까지 같다.
 * 한 바퀴를 -¼~¼로 접은 뒤 11차 테일러 다항식을 쓴다. 가장 큰 오차는 약 6e-8이다.
 */
export function wave(turns: number) {
  let u = turns - Math.floor(turns);
  if (u > 0.75) u -= 1;
  else if (u > 0.25) u = 0.5 - u;
  const x = u * 6.283185307179586;
  const s = x * x;
  return x * (1 - (s / 6) * (1 - (s / 20) * (1 - (s / 42) * (1 - (s / 72) * (1 - s / 110)))));
}
