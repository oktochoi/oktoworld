import { DIFFERENT_PEOPLE } from "./calibration.ts";
import { layoutDistance, regionDistances, type Pose, type Shape } from "./geometry.ts";
import type { RegionId } from "./landmarks.ts";
import { cosineSimilarity, type Vector } from "./math.ts";

/**
 * 계산한 값을 0~100 사이의 자리로 바꾼다. 코사인에 100을 곱하지 않는다.
 * 지수 80은 "서로 다른 두 사람 100쌍 가운데 80쌍보다 가깝다"는 뜻이다.
 */
export type PartId = RegionId | "layout";

export interface Similarity {
  /** 모델이 만든 두 벡터의 코사인 유사도(-1~1). */
  cosine: number;
  /** 닮음 지수(1~99). */
  index: number;
  /** 특징점으로 잰 부위별 지수. 고개가 많이 돌아가면 계산하지 않는다. */
  parts: Record<PartId, number> | null;
}

/** 이보다 더 돌아간 얼굴은 한쪽이 가려져 모양을 믿기 어렵다. */
export const MAX_SHAPE_YAW = 25;
export const MAX_SHAPE_PITCH = 25;

/** table에서 value보다 작은 값이 몇 %인지. 표 사이는 직선으로 잇는다. */
export function percentile(table: readonly number[], value: number): number {
  const last = table.length - 1;
  if (value <= table[0]) return 0;
  if (value >= table[last]) return 100;
  let low = 0;
  let high = last;
  while (high - low > 1) {
    const middle = (low + high) >> 1;
    if (table[middle] <= value) low = middle;
    else high = middle;
  }
  const width = table[high] - table[low];
  return ((low + (width ? (value - table[low]) / width : 0)) / last) * 100;
}

// 표본 2만 쌍으로 "절대 없다"거나 "완전히 같다"고 말할 수 없어 양 끝을 1과 99로 막는다.
const toIndex = (percent: number) => Math.min(99, Math.max(1, Math.round(percent)));

export const indexFromCosine = (cosine: number) =>
  toIndex(percentile(DIFFERENT_PEOPLE.embedding, cosine));

/** 거리는 작을수록 가까우므로 방향을 뒤집는다. */
export const indexFromDistance = (part: PartId, distance: number) =>
  toIndex(100 - percentile(DIFFERENT_PEOPLE[part], distance));

export const canCompareShape = ({ yaw, pitch }: Pose) =>
  Math.abs(yaw) <= MAX_SHAPE_YAW && Math.abs(pitch) <= MAX_SHAPE_PITCH;

export interface FaceFeatures {
  embedding: Vector;
  shape: Shape;
  pose: Pose;
}

export function compareFaces(a: FaceFeatures, b: FaceFeatures): Similarity {
  const cosine = cosineSimilarity(a.embedding, b.embedding);
  let parts: Similarity["parts"] = null;
  if (canCompareShape(a.pose) && canCompareShape(b.pose)) {
    const distances = {
      ...regionDistances(a.shape, b.shape),
      layout: layoutDistance(a.shape, b.shape),
    };
    parts = Object.fromEntries(
      (Object.keys(distances) as PartId[]).map((part) => [
        part,
        indexFromDistance(part, distances[part]),
      ]),
    ) as Record<PartId, number>;
  }
  return { cosine, index: indexFromCosine(cosine), parts };
}
