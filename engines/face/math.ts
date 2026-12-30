/** 벡터 계산. 화면이나 모델을 모르는 순수 함수만 둔다. */
export type Vector = ArrayLike<number>;

export function dot(a: Vector, b: Vector): number {
  if (a.length !== b.length) throw new RangeError("벡터의 길이가 다릅니다");
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += a[i] * b[i];
  return sum;
}

export const norm = (a: Vector): number => Math.sqrt(dot(a, a));

/** 방향은 그대로 두고 길이를 1로 맞춘다(L2 정규화). */
export function normalize(a: Vector): Float32Array {
  const length = norm(a);
  if (length === 0) throw new RangeError("길이가 0인 벡터는 방향이 없습니다");
  return Float32Array.from(a, (value) => value / length);
}

/** 두 벡터가 이루는 각의 코사인. -1(반대)부터 1(같은 방향)까지다. */
export function cosineSimilarity(a: Vector, b: Vector): number {
  const lengths = norm(a) * norm(b);
  if (lengths === 0) throw new RangeError("길이가 0인 벡터는 방향이 없습니다");
  // 반올림 오차로 1을 아주 조금 넘을 수 있다.
  return Math.min(1, Math.max(-1, dot(a, b) / lengths));
}

export function euclideanDistance(a: Vector, b: Vector): number {
  if (a.length !== b.length) throw new RangeError("벡터의 길이가 다릅니다");
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += (a[i] - b[i]) ** 2;
  return Math.sqrt(sum);
}
