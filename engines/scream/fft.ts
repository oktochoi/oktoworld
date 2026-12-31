/** 소리를 높이별로 나누는 셈. 글의 체험과 실험이 함께 쓴다. */

/** 정의 그대로의 이산 푸리에 변환. 곱셈이 N²번이라 견주는 데만 쓴다. */
export function dft(x: ArrayLike<number>): { re: Float64Array; im: Float64Array } {
  const n = x.length;
  const re = new Float64Array(n);
  const im = new Float64Array(n);
  for (let k = 0; k < n; k++)
    for (let i = 0; i < n; i++) {
      const a = (-2 * Math.PI * k * i) / n;
      re[k] += x[i] * Math.cos(a);
      im[k] += x[i] * Math.sin(a);
    }
  return { re, im };
}

/** 쿨리와 튜키의 방법. 길이가 2의 거듭제곱인 두 배열을 그 자리에서 바꾼다. */
export function fft(re: Float64Array, im: Float64Array) {
  const n = re.length;
  if (n & (n - 1)) throw new Error("길이는 2의 거듭제곱이어야 한다");
  // 번호의 비트를 뒤집은 자리로 옮긴다. 짝수와 홀수로 끝까지 나눈 차례가 된다.
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  for (let size = 2; size <= n; size *= 2) {
    const half = size / 2;
    for (let k = 0; k < half; k++) {
      const a = (-2 * Math.PI * k) / size;
      const [wr, wi] = [Math.cos(a), Math.sin(a)];
      for (let start = k; start < n; start += size) {
        const end = start + half;
        const tr = re[end] * wr - im[end] * wi;
        const ti = re[end] * wi + im[end] * wr;
        re[end] = re[start] - tr;
        im[end] = im[start] - ti;
        re[start] += tr;
        im[start] += ti;
      }
    }
  }
}

export type WindowId = "rect" | "hann" | "blackman";
/** 조각의 양 끝을 눌러 주는 창. */
export function windowOf(id: WindowId, n: number) {
  return Float64Array.from({ length: n }, (_, i) => {
    const a = (2 * Math.PI * i) / n;
    return id === "rect" ? 1 : id === "hann" ? 0.5 - 0.5 * Math.cos(a) : 0.42 - 0.5 * Math.cos(a) + 0.08 * Math.cos(2 * a);
  });
}
/** 높이마다의 진폭. 진폭 A인 사인파가 칸에 꼭 맞으면 그 칸이 A가 된다. */
export function spectrum(x: ArrayLike<number>, id: WindowId = "hann") {
  const n = x.length;
  const w = windowOf(id, n);
  const gain = w.reduce((s, v) => s + v, 0);
  const re = Float64Array.from({ length: n }, (_, i) => x[i] * w[i]);
  const im = new Float64Array(n);
  fft(re, im);
  return Float64Array.from({ length: n / 2 + 1 }, (_, k) => (Math.hypot(re[k], im[k]) * (k && k < n / 2 ? 2 : 1)) / gain);
}
