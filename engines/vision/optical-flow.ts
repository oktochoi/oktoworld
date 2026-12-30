/**
 * 루카스-카나데 방식의 Optical Flow. 점마다 작은 창 안의 밝기 변화를 모아
 * 최소제곱으로 이동량 (u, v)를 구한다. 게임 판정에는 쓰지 않고, 글의 실험과
 * 프레임 차이 방식과의 비교에 쓴다.
 */
export interface FlowVector {
  x: number;
  y: number;
  u: number;
  v: number;
  /** 구조 텐서의 작은 고윳값(픽셀 평균). 작으면 방향을 믿을 수 없다. */
  confidence: number;
}

export interface FlowOptions {
  /** 창의 반지름. 5면 11×11 픽셀을 본다. */
  radius?: number;
  iterations?: number;
  /** 작은 그림부터 차례로 맞추는 단계 수. 큰 움직임을 따라가게 한다. */
  levels?: number;
}

interface Level {
  a: Float32Array;
  b: Float32Array;
  width: number;
  height: number;
}

function halve(source: Float32Array, width: number, height: number) {
  const w = width >> 1;
  const h = height >> 1;
  const output = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * 2 * width + x * 2;
      output[y * w + x] =
        (source[i] + source[i + 1] + source[i + width] + source[i + width + 1]) / 4;
    }
  }
  return output;
}

function sample(image: Float32Array, width: number, height: number, x: number, y: number) {
  const cx = Math.min(width - 1.001, Math.max(0, x));
  const cy = Math.min(height - 1.001, Math.max(0, y));
  const x0 = Math.floor(cx);
  const y0 = Math.floor(cy);
  const fx = cx - x0;
  const fy = cy - y0;
  const i = y0 * width + x0;
  return (
    (image[i] * (1 - fx) + image[i + 1] * fx) * (1 - fy) +
    (image[i + width] * (1 - fx) + image[i + width + 1] * fx) * fy
  );
}

/** 구조 텐서 [a b; b c]의 두 고윳값. 큰 것부터. */
export function eigenvalues(a: number, b: number, c: number): [number, number] {
  const middle = (a + c) / 2;
  const spread = Math.sqrt(((a - c) / 2) ** 2 + b * b);
  return [middle + spread, middle - spread];
}

function solve(
  { a, b, width, height }: Level,
  px: number,
  py: number,
  startU: number,
  startV: number,
  radius: number,
  iterations: number,
) {
  let xx = 0;
  let xy = 0;
  let yy = 0;
  const side = radius * 2 + 1;
  const gx = new Float32Array(side * side);
  const gy = new Float32Array(side * side);
  const base = new Float32Array(side * side);
  for (let dy = -radius, k = 0; dy <= radius; dy++) {
    for (let dx = -radius; dx <= radius; dx++, k++) {
      const x = px + dx;
      const y = py + dy;
      const ix =
        (sample(a, width, height, x + 1, y) - sample(a, width, height, x - 1, y)) / 2;
      const iy =
        (sample(a, width, height, x, y + 1) - sample(a, width, height, x, y - 1)) / 2;
      gx[k] = ix;
      gy[k] = iy;
      base[k] = sample(a, width, height, x, y);
      xx += ix * ix;
      xy += ix * iy;
      yy += iy * iy;
    }
  }
  const [, small] = eigenvalues(xx, xy, yy);
  const determinant = xx * yy - xy * xy;
  let u = startU;
  let v = startV;
  const confidence = small / (side * side);
  if (determinant < 1e-3 || confidence < 1e-3) return { u, v, confidence };

  for (let step = 0; step < iterations; step++) {
    let bx = 0;
    let by = 0;
    for (let dy = -radius, k = 0; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++, k++) {
        const it = sample(b, width, height, px + dx + u, py + dy + v) - base[k];
        bx -= gx[k] * it;
        by -= gy[k] * it;
      }
    }
    const du = (yy * bx - xy * by) / determinant;
    const dv = (xx * by - xy * bx) / determinant;
    u += du;
    v += dv;
    if (du * du + dv * dv < 1e-4) break;
  }
  return { u, v, confidence };
}

export function lucasKanade(
  before: Float32Array,
  after: Float32Array,
  width: number,
  height: number,
  points: readonly { x: number; y: number }[],
  { radius = 5, iterations = 8, levels = 3 }: FlowOptions = {},
): FlowVector[] {
  const pyramid: Level[] = [{ a: before, b: after, width, height }];
  while (pyramid.length < levels) {
    const { a, b, width: w, height: h } = pyramid[pyramid.length - 1];
    if (w < 24 || h < 24) break;
    pyramid.push({
      a: halve(a, w, h),
      b: halve(b, w, h),
      width: w >> 1,
      height: h >> 1,
    });
  }
  return points.map(({ x, y }) => {
    let u = 0;
    let v = 0;
    let confidence = 0;
    for (let level = pyramid.length - 1; level >= 0; level--) {
      const scale = 2 ** level;
      if (level < pyramid.length - 1) {
        u *= 2;
        v *= 2;
      }
      ({ u, v, confidence } = solve(
        pyramid[level],
        x / scale,
        y / scale,
        u,
        v,
        radius,
        iterations,
      ));
    }
    return { x, y, u, v, confidence };
  });
}

export function gridPoints(width: number, height: number, step: number) {
  const points: { x: number; y: number }[] = [];
  for (let y = step; y < height - step / 2; y += step) {
    for (let x = step; x < width - step / 2; x += step) points.push({ x, y });
  }
  return points;
}
