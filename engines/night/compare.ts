/**
 * 두 그림을 견주는 도구. 글의 체험과 scripts/night-lab의 실험이 같은 코드를 쓴다.
 * 밝기는 0~255의 실수로 다루고 바탕은 줄 단위로 이어 붙인 배열이다.
 */
export interface Gray {
  data: Float32Array;
  width: number;
  height: number;
}
export interface Mask {
  data: Uint8Array;
  width: number;
  height: number;
}

/** 색을 사람이 느끼는 밝기 하나로 줄인다. */
export function gray(rgba: ArrayLike<number>, width: number, height: number, channels = 4): Gray {
  const data = new Float32Array(width * height);
  for (let i = 0, j = 0; i < data.length; i++, j += channels) data[i] = 0.299 * rgba[j] + 0.587 * rgba[j + 1] + 0.114 * rgba[j + 2];
  return { data, width, height };
}

/** 화소마다 차이를 제곱해 평균한다. */
export function mse(a: Gray, b: Gray) {
  let sum = 0;
  for (let i = 0; i < a.data.length; i++) sum += (a.data[i] - b.data[i]) ** 2;
  return sum / a.data.length;
}
/** 같은 값을 데시벨로. 클수록 비슷하다. */
export const psnr = (error: number) => (error ? 10 * Math.log10(255 ** 2 / error) : Infinity);

/** 가로와 세로로 나누어 하는 가우스 흐리기. 가장자리는 끝 화소를 되풀이한다. */
export function blur({ data, width, height }: Gray, sigma: number, reach = Math.ceil(sigma * 3)): Gray {
  const kernel = Array.from({ length: reach * 2 + 1 }, (_, i) => Math.exp(-((i - reach) ** 2) / (2 * sigma * sigma)));
  const total = kernel.reduce((a, b) => a + b, 0);
  const half = new Float32Array(data.length);
  const out = new Float32Array(data.length);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      let sum = 0;
      for (let k = -reach; k <= reach; k++) sum += kernel[k + reach] * data[y * width + Math.min(width - 1, Math.max(0, x + k))];
      half[y * width + x] = sum / total;
    }
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      let sum = 0;
      for (let k = -reach; k <= reach; k++) sum += kernel[k + reach] * half[Math.min(height - 1, Math.max(0, y + k)) * width + x];
      out[y * width + x] = sum / total;
    }
  return { data: out, width, height };
}

const map = (a: Gray, b: Gray, f: (x: number, y: number) => number): Gray => ({ data: a.data.map((x, i) => f(x, b.data[i])), width: a.width, height: a.height });

/** 화소마다의 SSIM과 그 평균. 11×11 창, 표준편차 1.5, K₁ 0.01, K₂ 0.03. */
export function ssim(a: Gray, b: Gray) {
  const c1 = (0.01 * 255) ** 2;
  const c2 = (0.03 * 255) ** 2;
  const near = (g: Gray) => blur(g, 1.5, 5);
  const ma = near(a);
  const mb = near(b);
  const aa = near(map(a, a, (x, y) => x * y));
  const bb = near(map(b, b, (x, y) => x * y));
  const ab = near(map(a, b, (x, y) => x * y));
  const out = new Float32Array(a.data.length);
  let sum = 0;
  for (let i = 0; i < out.length; i++) {
    const p = ma.data[i];
    const q = mb.data[i];
    const va = aa.data[i] - p * p;
    const vb = bb.data[i] - q * q;
    const cov = ab.data[i] - p * q;
    out[i] = ((2 * p * q + c1) * (2 * cov + c2)) / ((p * p + q * q + c1) * (va + vb + c2));
    sum += out[i];
  }
  return { mean: sum / out.length, map: { data: out, width: a.width, height: a.height } as Gray };
}

/** 두 그림의 밝기 차이가 기준보다 큰 화소만 1. */
export function difference(a: Gray, b: Gray, threshold: number): Mask {
  return { data: Uint8Array.from(a.data, (x, i) => (Math.abs(x - b.data[i]) > threshold ? 1 : 0)), width: a.width, height: a.height };
}

/** 이웃 3×3이 모두 1이어야 남긴다. 외톨이 점이 사라진다. */
export const erode = (mask: Mask) => neighbours(mask, 9);
/** 이웃 3×3에 1이 하나라도 있으면 켠다. 구멍이 메워진다. */
export const dilate = (mask: Mask) => neighbours(mask, 1);
function neighbours({ data, width, height }: Mask, need: number): Mask {
  const out = new Uint8Array(data.length);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      let count = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (x + dx >= 0 && x + dx < width && y + dy >= 0 && y + dy < height) count += data[(y + dy) * width + x + dx];
      out[y * width + x] = count >= need ? 1 : 0;
    }
  return { data: out, width, height };
}
export function clean(mask: Mask, open: number, close: number) {
  let m = mask;
  for (let i = 0; i < open; i++) m = erode(m);
  for (let i = 0; i < open + close; i++) m = dilate(m);
  for (let i = 0; i < close; i++) m = erode(m);
  return m;
}

export interface Blob {
  size: number;
  x: number;
  y: number;
  width: number;
  height: number;
}
/** 맞닿은 1끼리 한 덩어리로 묶는다. 큰 것부터. */
export function components({ data, width, height }: Mask, least = 1): Blob[] {
  const seen = new Uint8Array(data.length);
  const stack: number[] = [];
  const found: Blob[] = [];
  for (let start = 0; start < data.length; start++) {
    if (!data[start] || seen[start]) continue;
    let size = 0;
    let [left, right, top, bottom] = [width, 0, height, 0];
    stack.push(start);
    seen[start] = 1;
    while (stack.length) {
      const i = stack.pop()!;
      const x = i % width;
      const y = (i - x) / width;
      size++;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
          const j = ny * width + nx;
          if (data[j] && !seen[j]) {
            seen[j] = 1;
            stack.push(j);
          }
        }
    }
    if (size >= least) found.push({ size, x: left, y: top, width: right - left + 1, height: bottom - top + 1 });
  }
  return found.sort((a, b) => b.size - a.size);
}

/** 카메라의 잡음을 흉내 낸다. 평균 0, 표준편차 sigma. */
export function grain({ data, width, height }: Gray, sigma: number, random: () => number): Gray {
  const out = new Float32Array(data.length);
  for (let i = 0; i < out.length; i++) out[i] = Math.min(255, Math.max(0, data[i] + sigma * Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random())));
  return { data: out, width, height };
}
