/** 다섯 번의 기록을 요약한다. 다른 사람과의 비교나 순위는 만들지 않는다. */
export interface ReactionReport {
  average: number;
  fastest: number;
  slowest: number;
  /** 가장 빠른 기록과 느린 기록의 차이. */
  spread: number;
  /** 평균 시간 동안 시속 100km인 차가 가는 거리(m). */
  carMeters: number;
}

export function summarize(records: readonly number[]): ReactionReport {
  const average =
    records.reduce((sum, record) => sum + record, 0) / records.length;
  const fastest = Math.min(...records);
  const slowest = Math.max(...records);
  return {
    average,
    fastest,
    slowest,
    spread: slowest - fastest,
    carMeters: (100_000 / 3_600_000) * average,
  };
}
