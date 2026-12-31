/**
 * 한 걸음의 입력을 정수 하나로 적는다. 아래 여섯 자리는 방향(0은 가만히, 1~32는 한 바퀴를 32로 나눈 쪽), 그 위는 단추다.
 * 음수 -n은 n걸음을 되감으라는 명령이다. 기록이 정수의 줄이므로 정답 풀이와 다시 보기가 같은 길을 쓴다.
 */
export const TURNS = 32;
export const SNEAK_KEY = 64;
export const DASH_KEY = 128;
export const ACT_KEY = 256;
export const POWER_KEY = 512;
export const way = (x: number, y: number) => (x * x + y * y < 0.04 ? 0 : 1 + ((Math.round((Math.atan2(y, x) / (2 * Math.PI)) * TURNS) + TURNS) % TURNS));

/** [입력, 되풀이한 걸음 수]의 줄. 되감기는 [-n, 1]. */
export type Run = [number, number];
export class Log {
  runs: Run[] = [];
  push(code: number) {
    const last = this.runs[this.runs.length - 1];
    if (last && last[0] === code && code >= 0) last[1]++;
    else this.runs.push([code, 1]);
  }
  clear() {
    this.runs = [];
  }
}
