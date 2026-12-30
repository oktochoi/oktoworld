import { keypoints, type Point } from "./landmarks.ts";

/** RGBA 픽셀. 캔버스 없이도 다룰 수 있게 배열만 쓴다. */
export interface PixelImage {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}

/** 모델이 받는 얼굴 사진의 한 변. */
export const FACE_SIZE = 128;

/**
 * 모델이 기대하는 다섯 점의 자리(0~1). Intel의 모델 문서에 적힌 값이다.
 * 학습할 때 모든 얼굴을 이 자리에 맞췄으므로 분석할 때도 똑같이 맞춰야 한다.
 */
export const REFERENCE: readonly (readonly [number, number])[] = [
  [0.31556875, 0.4615741071428571],
  [0.6826229166666667, 0.4615741071428571],
  [0.5002625, 0.6405053571428571],
  [0.349471875, 0.8246919642857142],
  [0.6534364583333333, 0.8246919642857142],
];

/** x' = a·x − b·y + tx, y' = b·x + a·y + ty. 회전·크기·이동만 있고 찌그러뜨리지 않는다. */
export interface Similarity {
  a: number;
  b: number;
  tx: number;
  ty: number;
}

/** from의 점들을 to에 가장 가깝게 옮기는 변환을 최소제곱으로 구한다. */
export function fitSimilarity(
  from: readonly { x: number; y: number }[],
  to: readonly { x: number; y: number }[],
): Similarity {
  const n = from.length;
  let fx = 0;
  let fy = 0;
  let gx = 0;
  let gy = 0;
  for (let i = 0; i < n; i++) {
    fx += from[i].x / n;
    fy += from[i].y / n;
    gx += to[i].x / n;
    gy += to[i].y / n;
  }
  let along = 0;
  let across = 0;
  let spread = 0;
  for (let i = 0; i < n; i++) {
    const x = from[i].x - fx;
    const y = from[i].y - fy;
    const u = to[i].x - gx;
    const v = to[i].y - gy;
    along += x * u + y * v;
    across += x * v - y * u;
    spread += x * x + y * y;
  }
  const a = along / spread;
  const b = across / spread;
  return { a, b, tx: gx - a * fx + b * fy, ty: gy - b * fx - a * fy };
}

export function invert({ a, b, tx, ty }: Similarity): Similarity {
  const scale = a * a + b * b;
  const ia = a / scale;
  const ib = -b / scale;
  return { a: ia, b: ib, tx: -ia * tx + ib * ty, ty: -ib * tx - ia * ty };
}

export const applySimilarity = (
  { a, b, tx, ty }: Similarity,
  { x, y }: { x: number; y: number },
) => ({ x: a * x - b * y + tx, y: b * x + a * y + ty });

export function alignmentFor(landmarks: readonly Point[], size = FACE_SIZE) {
  return fitSimilarity(
    keypoints(landmarks),
    REFERENCE.map(([x, y]) => ({ x: x * size, y: y * size })),
  );
}

/**
 * 얼굴을 기준 자리에 맞춰 잘라 낸다. 결과의 픽셀마다 원본의 어디였는지 거꾸로
 * 찾는다. 큰 사진을 줄일 때 톱니가 생기지 않게 픽셀 하나에 여러 점을 섞는다.
 */
export function warpFace(
  image: PixelImage,
  transform: Similarity,
  size = FACE_SIZE,
): PixelImage {
  const back = invert(transform);
  const step = Math.hypot(back.a, back.b);
  const samples = Math.min(6, Math.max(1, Math.ceil(step)));
  const output = new Uint8ClampedArray(size * size * 4);
  const { data, width, height } = image;

  for (let row = 0; row < size; row++) {
    for (let column = 0; column < size; column++) {
      let red = 0;
      let green = 0;
      let blue = 0;
      for (let j = 0; j < samples; j++) {
        for (let i = 0; i < samples; i++) {
          const u = column + (i + 0.5) / samples;
          const v = row + (j + 0.5) / samples;
          const x = back.a * u - back.b * v + back.tx - 0.5;
          const y = back.b * u + back.a * v + back.ty - 0.5;
          const left = Math.floor(x);
          const top = Math.floor(y);
          const wx = x - left;
          const wy = y - top;
          for (let k = 0; k < 4; k++) {
            const px = left + (k & 1);
            const py = top + (k >> 1);
            // 사진 밖은 검은색으로 둔다.
            if (px < 0 || py < 0 || px >= width || py >= height) continue;
            const weight = (k & 1 ? wx : 1 - wx) * (k >> 1 ? wy : 1 - wy);
            const at = (py * width + px) * 4;
            red += data[at] * weight;
            green += data[at + 1] * weight;
            blue += data[at + 2] * weight;
          }
        }
      }
      const at = (row * size + column) * 4;
      const count = samples * samples;
      output[at] = red / count;
      output[at + 1] = green / count;
      output[at + 2] = blue / count;
      output[at + 3] = 255;
    }
  }
  return { data: output, width: size, height: size };
}

/** 모델 입력: 파랑·초록·빨강 순서의 0~255 값을 색깔별로 늘어놓는다. */
export function toModelInput(
  { data, width, height }: PixelImage,
  mirrored = false,
): Float32Array {
  const pixels = width * height;
  const input = new Float32Array(pixels * 3);
  for (let row = 0; row < height; row++) {
    for (let column = 0; column < width; column++) {
      const from = (row * width + (mirrored ? width - 1 - column : column)) * 4;
      const to = row * width + column;
      input[to] = data[from + 2];
      input[to + pixels] = data[from + 1];
      input[to + pixels * 2] = data[from];
    }
  }
  return input;
}
