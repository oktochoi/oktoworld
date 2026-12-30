import { REGIONS, type Point, type RegionId } from "./landmarks.ts";

/**
 * 특징점으로 얼굴의 생김새를 비교한다. 모델이 만든 벡터(임베딩)와는 다른 방법이다.
 * 사진마다 다른 위치·크기·고개 방향을 먼저 없애고, 남은 모양의 차이만 잰다.
 */
type Matrix3 = [Vec3, Vec3, Vec3];
type Vec3 = [number, number, number];

const sub = (a: Point, b: Point): Vec3 => [a.x - b.x, a.y - b.y, a.z - b.z];
const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const unit = (a: Vec3): Vec3 => {
  const length = Math.hypot(...a) || 1;
  return [a[0] / length, a[1] / length, a[2] / length];
};

/** 얼굴이 향한 방향. 관자놀이를 잇는 축과 이마에서 턱으로 가는 축으로 정한다. */
function faceAxes(landmarks: readonly Point[]): Matrix3 {
  const right = unit(sub(landmarks[454], landmarks[234]));
  const roughDown = sub(landmarks[152], landmarks[10]);
  const forward = unit(cross(right, roughDown));
  const down = cross(forward, right);
  return [right, down, forward];
}

export interface Pose {
  /** 좌우로 돌린 각도(도). */
  yaw: number;
  /** 위아래로 숙이거나 든 각도. */
  pitch: number;
  /** 옆으로 기울인 각도. */
  roll: number;
}

export function estimatePose(landmarks: readonly Point[]): Pose {
  const [right, down, forward] = faceAxes(landmarks);
  const degrees = (radians: number) => (radians * 180) / Math.PI;
  return {
    yaw: degrees(Math.asin(Math.max(-1, Math.min(1, forward[0])))),
    pitch: degrees(Math.atan2(down[2], forward[2])),
    roll: degrees(Math.atan2(right[1], right[0])),
  };
}

export type Shape = [number, number][];

/** 고개를 정면으로 돌려 놓고 깊이를 버린다. 한 변이 1쯤 되게 크기도 맞춘다. */
export function frontalShape(landmarks: readonly Point[]): Shape {
  const [right, down] = faceAxes(landmarks);
  const center = landmarks[1];
  const turned = landmarks.map((point): [number, number] => {
    const p = sub(point, center);
    return [
      p[0] * right[0] + p[1] * right[1] + p[2] * right[2],
      p[0] * down[0] + p[1] * down[1] + p[2] * down[2],
    ];
  });
  return standardize(turned);
}

/** 가운데를 원점으로, 퍼진 정도를 1로 맞춘다. */
export function standardize(shape: Shape): Shape {
  const n = shape.length;
  const cx = shape.reduce((sum, [x]) => sum + x, 0) / n;
  const cy = shape.reduce((sum, [, y]) => sum + y, 0) / n;
  const size = Math.sqrt(
    shape.reduce((sum, [x, y]) => sum + (x - cx) ** 2 + (y - cy) ** 2, 0) / n,
  );
  return shape.map(([x, y]) => [(x - cx) / size, (y - cy) / size]);
}

/** b를 옮기고 키우고 돌려 a에 가장 잘 겹친다. 둘 다 크기를 1로 맞춘 모양이다. */
export function superimpose(a: Shape, b: Shape): [Shape, Shape] {
  const p = standardize(a);
  const q = standardize(b);
  let along = 0;
  let across = 0;
  for (let i = 0; i < p.length; i++) {
    along += q[i][0] * p[i][0] + q[i][1] * p[i][1];
    across += q[i][0] * p[i][1] - q[i][1] * p[i][0];
  }
  const length = Math.hypot(along, across) || 1;
  const cos = along / length;
  const sin = across / length;
  return [p, q.map(([x, y]) => [cos * x - sin * y, sin * x + cos * y])];
}

/**
 * 두 모양의 프로크루스테스 거리. 가장 잘 겹친 뒤 점끼리 떨어진 거리의
 * 제곱평균제곱근이다. 0이면 같은 모양이다.
 */
export function shapeDistance(a: Shape, b: Shape): number {
  const [p, q] = superimpose(a, b);
  const sum = p.reduce(
    (total, [x, y], i) => total + (q[i][0] - x) ** 2 + (q[i][1] - y) ** 2,
    0,
  );
  return Math.sqrt(sum / p.length);
}

const REGION_IDS = Object.keys(REGIONS) as RegionId[];

/** 부위 안의 모양만 비교한다. 부위의 크기와 위치는 layout에서 따로 본다. */
export function regionDistances(a: Shape, b: Shape): Record<RegionId, number> {
  return Object.fromEntries(
    REGION_IDS.map((id) => {
      const { points } = REGIONS[id];
      return [
        id,
        shapeDistance(
          points.map((index) => a[index]),
          points.map((index) => b[index]),
        ),
      ];
    }),
  ) as Record<RegionId, number>;
}

/** 이목구비가 놓인 자리와 간격의 차이. 부위마다 중심 하나씩만 써서 비교한다. */
export function layoutDistance(a: Shape, b: Shape): number {
  const centers = (shape: Shape): Shape =>
    LAYOUT_POINTS.map((points) => {
      const x = points.reduce((sum, index) => sum + shape[index][0], 0);
      const y = points.reduce((sum, index) => sum + shape[index][1], 0);
      return [x / points.length, y / points.length];
    });
  return shapeDistance(centers(a), centers(b));
}

/** 두 눈의 양 끝, 두 눈썹, 코끝, 콧볼, 입꼬리, 이마 끝, 턱끝, 광대. */
const LAYOUT_POINTS = [
  [33], [133], [362], [263], [105], [334], [1], [48], [278], [61], [291],
  [10], [152], [234], [454],
];
