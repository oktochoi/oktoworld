import type { Random } from "../random.ts";

/** 대기행렬의 이론값과 시뮬레이션. 글의 비교에 쓰며 게임의 줄은 shift.ts가 따로 움직인다. */
export interface Theory {
  /** 창구 하나가 일하는 시간의 비율. 1 이상이면 줄이 끝없이 길어진다. */
  busy: number;
  /** 도착한 사람이 기다려야 할 확률. */
  wait: number;
  /** 줄의 평균 길이와 줄에서 기다리는 평균 시간. */
  line: number;
  time: number;
}
/** M/M/c. rate는 초당 도착, serve는 창구 하나의 초당 처리, c는 창구의 수. */
export function theory(rate: number, serve: number, c: number): Theory {
  const load = rate / serve;
  const busy = load / c;
  if (busy >= 1) return { busy, wait: 1, line: Infinity, time: Infinity };
  // 얼랑 C. 계승을 따로 셈하지 않고 앞 항에 곱해 나간다.
  let term = 1;
  let sum = 1;
  for (let k = 1; k < c; k++) sum += term *= load / k;
  const last = (term * load) / c / (1 - busy);
  const wait = last / (sum + last);
  const line = (wait * busy) / (1 - busy);
  return { busy, wait, line, time: line / rate };
}
export const exponential = (random: Random, mean: number) => -Math.log(1 - random()) * mean;
export interface Run {
  busy: number;
  wait: number;
  line: number;
  time: number;
  /** 기다린 시간들을 작은 것부터. */
  times: number[];
}
/** 한 줄로 서서 먼저 비는 창구로 간다. split이면 창구마다 줄을 따로 서고 무작위로 고른다. */
export function simulate(random: Random, rate: number, serve: number, c: number, people: number, { split = false, fixed = false, warm = 0.1 } = {}): Run {
  const free = new Float64Array(c);
  const times: number[] = [];
  let now = 0;
  let work = 0;
  let start = 0;
  const skip = Math.floor(people * warm);
  for (let i = 0; i < people; i++) {
    now += exponential(random, 1 / rate);
    let at = 0;
    if (split) at = random.int(c);
    else for (let k = 1; k < c; k++) if (free[k] < free[at]) at = k;
    const begin = Math.max(now, free[at]);
    const service = fixed ? 1 / serve : exponential(random, 1 / serve);
    free[at] = begin + service;
    if (i === skip) start = now;
    if (i < skip) continue;
    times.push(begin - now);
    work += service;
  }
  times.sort((a, b) => a - b);
  const time = times.reduce((a, b) => a + b, 0) / times.length;
  const span = now - start;
  return { busy: work / span / c, wait: times.filter((t) => t > 1e-9).length / times.length, line: (time * times.length) / span, time, times };
}
