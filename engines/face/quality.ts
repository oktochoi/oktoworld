import { alignmentFor, applySimilarity, warpFace, type PixelImage } from "./align.ts";
import { estimatePose, type Pose } from "./geometry.ts";
import type { Point } from "./landmarks.ts";

/**
 * 분석하기 전에 사진이 쓸 만한지 본다. 기준은 합성 얼굴로 잰 값이다.
 * 자세한 측정은 docs/FACE-MATCH.md에 있다.
 */
export type QualityIssue =
  | "too-small"
  | "small"
  | "too-dark"
  | "dark"
  | "blurry"
  | "turned"
  | "too-turned"
  | "covered-eyes"
  | "cut-off";

/** 여기에 걸리면 분석하지 않는다. 나머지는 알려 주고 계속한다. */
const BLOCKING: ReadonlySet<QualityIssue> = new Set([
  "too-small",
  "too-dark",
  "too-turned",
]);
export const isBlocking = (issue: QualityIssue) => BLOCKING.has(issue);

/** 얼굴 너비(px). 24px로 줄이면 같은 사진끼리도 코사인이 0.86으로 떨어진다. */
const MIN_WIDTH = 24;
const GOOD_WIDTH = 48;
/** 정렬한 얼굴의 평균 밝기(0~255). 7이면 같은 사진끼리 0.73, 22면 0.95였다. */
const MIN_LIGHT = 8;
const GOOD_LIGHT = 22;
/** 윤곽이 뭉개진 정도. 또렷한 합성 사진은 대부분 200을 넘고, 많이 흐리면 10 아래다. */
const MIN_SHARPNESS = 25;
const MAX_YAW = 60;
const GOOD_YAW = 25;
const GOOD_PITCH = 25;
/** 눈 자리 밝기를 볼 밝기로 나눈 값. 선글라스는 95%가 0.09 아래, 맨눈은 95%가 0.22 위다. */
const COVERED_EYES = 0.15;

export interface Quality {
  issues: QualityIssue[];
  pose: Pose;
  /** 사진에서 얼굴 너비가 차지하는 픽셀 수. */
  width: number;
}

const luminance = ({ data }: PixelImage): Float32Array => {
  const values = new Float32Array(data.length / 4);
  for (let i = 0; i < values.length; i++) {
    values[i] =
      0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2];
  }
  return values;
};

const mean = (values: ArrayLike<number>) => {
  let sum = 0;
  for (let i = 0; i < values.length; i++) sum += values[i];
  return values.length ? sum / values.length : 0;
};

/** 이웃한 픽셀과의 차이(라플라시안)가 얼마나 들쭉날쭉한지. */
function sharpness(light: Float32Array, size: number) {
  const edges: number[] = [];
  for (let y = 1; y < size - 1; y++) {
    for (let x = 1; x < size - 1; x++) {
      const i = y * size + x;
      edges.push(
        light[i - 1] + light[i + 1] + light[i - size] + light[i + size] - 4 * light[i],
      );
    }
  }
  const middle = mean(edges);
  return mean(edges.map((edge) => (edge - middle) ** 2));
}

export function checkQuality(image: PixelImage, landmarks: readonly Point[]): Quality {
  const pose = estimatePose(landmarks);
  const width = Math.hypot(
    landmarks[454].x - landmarks[234].x,
    landmarks[454].y - landmarks[234].y,
    landmarks[454].z - landmarks[234].z,
  );
  const issues: QualityIssue[] = [];

  if (width < MIN_WIDTH) issues.push("too-small");
  else if (width < GOOD_WIDTH) issues.push("small");

  const yaw = Math.abs(pose.yaw);
  if (yaw > MAX_YAW) issues.push("too-turned");
  else if (yaw > GOOD_YAW || Math.abs(pose.pitch) > GOOD_PITCH) issues.push("turned");

  const outside = landmarks.filter(
    ({ x, y }) => x < 0 || y < 0 || x > image.width || y > image.height,
  ).length;
  if (outside > landmarks.length * 0.05) issues.push("cut-off");

  const transform = alignmentFor(landmarks);
  const face = warpFace(image, transform);
  const size = face.width;
  const light = luminance(face);
  const average = mean(light);
  if (average < MIN_LIGHT) issues.push("too-dark");
  else if (average < GOOD_LIGHT) issues.push("dark");

  if (width >= GOOD_WIDTH && average >= GOOD_LIGHT) {
    if (sharpness(light, size) < MIN_SHARPNESS) issues.push("blurry");
  }

  const around = (index: number, dx: number, dy: number) => {
    const { x, y } = applySimilarity(transform, landmarks[index]);
    const values: number[] = [];
    for (let row = Math.round(y - dy); row <= y + dy; row++) {
      for (let column = Math.round(x - dx); column <= x + dx; column++) {
        if (row >= 0 && column >= 0 && row < size && column < size) {
          values.push(light[row * size + column]);
        }
      }
    }
    return mean(values);
  };
  // 눈의 양 끝에서 안쪽으로 이어지는 자리와, 광대 아래 볼.
  const eyes = (around(159, 7, 3) + around(145, 7, 3) + around(386, 7, 3) + around(374, 7, 3)) / 4;
  const cheeks = (around(205, 3, 3) + around(425, 3, 3)) / 2;
  if (average >= MIN_LIGHT && eyes / Math.max(1, cheeks) < COVERED_EYES) {
    issues.push("covered-eyes");
  }

  return { issues, pose, width };
}
