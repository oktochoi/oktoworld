/** 튀는 값에 끌려가지 않는 통계. 개인별 기준을 정할 때 쓴다. */
export const mean = (values: readonly number[]) =>
  values.reduce((sum, value) => sum + value, 0) / values.length;

export function standardDeviation(values: readonly number[]) {
  const middle = mean(values);
  return Math.sqrt(mean(values.map((value) => (value - middle) ** 2)));
}

export function percentile(values: readonly number[], p: number) {
  const sorted = [...values].sort((a, b) => a - b);
  const position = (sorted.length - 1) * p;
  const low = Math.floor(position);
  const high = Math.ceil(position);
  return sorted[low] + (sorted[high] - sorted[low]) * (position - low);
}

export const median = (values: readonly number[]) => percentile(values, 0.5);

/** 중앙값에서 벗어난 거리의 중앙값. 정규분포라면 1.4826을 곱해 표준편차와 맞춘다. */
export function mad(values: readonly number[]) {
  const middle = median(values);
  return median(values.map((value) => Math.abs(value - middle)));
}
