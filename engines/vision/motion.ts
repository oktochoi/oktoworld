/**
 * 두 장면의 차이로 움직임을 잰다(Frame Differencing). 캔버스와 카메라를 모르는
 * 순수 계산이라 테스트와 글의 실험에서도 같은 코드를 쓴다.
 *
 * 흑백 → 흐리게 → 노출 보정 → 차이 → 문턱값 → 외톨이 점 제거 → 영역 안의 비율
 */
export interface Region {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface MotionReading {
  /** 영역에서 움직인 픽셀의 비율(0~1). */
  ratio: number;
  /** 영역 바깥에서 움직인 픽셀의 비율. 카메라가 흔들리면 함께 커진다. */
  outside: number;
  /** 화면 전체의 평균 밝기(0~255). */
  light: number;
  /** 밝기의 표준편차. 카메라를 가리면 0에 가까워진다. */
  contrast: number;
  /** 바로 앞 장면과 비교해 화면 전체가 밝아진 배율. */
  exposure: number;
}

export interface MotionOptions {
  width: number;
  height: number;
  /** 이만큼 지난 장면과 비교한다. 카메라 속도가 달라도 같은 움직임을 재기 위해서다. */
  gapMs?: number;
  /** 픽셀 하나가 움직였다고 보는 밝기 차이. */
  pixelThreshold?: number;
  blur?: boolean;
  compensateExposure?: boolean;
  /** 이웃 아홉 칸 중 이만큼 함께 움직여야 인정한다. 1이면 끈다. */
  minNeighbours?: number;
}

const HISTORY = 12;

export function toGray(rgba: ArrayLike<number>, output: Float32Array) {
  for (let i = 0, j = 0; i < output.length; i++, j += 4) {
    output[i] = 0.299 * rgba[j] + 0.587 * rgba[j + 1] + 0.114 * rgba[j + 2];
  }
}

/** 5칸 가우시안(1 4 6 4 1)을 가로, 세로로 한 번씩. 가장자리는 끝 칸을 늘여 쓴다. */
export function gaussianBlur(
  source: Float32Array,
  output: Float32Array,
  scratch: Float32Array,
  width: number,
  height: number,
) {
  for (let y = 0; y < height; y++) {
    const row = y * width;
    for (let x = 0; x < width; x++) {
      const l2 = source[row + Math.max(0, x - 2)];
      const l1 = source[row + Math.max(0, x - 1)];
      const r1 = source[row + Math.min(width - 1, x + 1)];
      const r2 = source[row + Math.min(width - 1, x + 2)];
      scratch[row + x] = (l2 + r2 + 4 * (l1 + r1) + 6 * source[row + x]) / 16;
    }
  }
  for (let y = 0; y < height; y++) {
    const row = y * width;
    const u2 = Math.max(0, y - 2) * width;
    const u1 = Math.max(0, y - 1) * width;
    const d1 = Math.min(height - 1, y + 1) * width;
    const d2 = Math.min(height - 1, y + 2) * width;
    for (let x = 0; x < width; x++) {
      output[row + x] =
        (scratch[u2 + x] + scratch[d2 + x] +
          4 * (scratch[u1 + x] + scratch[d1 + x]) +
          6 * scratch[row + x]) / 16;
    }
  }
}

/** 0.5~2배를 200칸으로 나눈 로그 눈금 히스토그램의 가운데 값. */
const RATIO_BINS = 200;
const histogram = new Uint32Array(RATIO_BINS);

/**
 * 자동 노출은 화면 전체를 같은 배율로 밝게 한다. 픽셀마다 배율을 구하고 그 중앙값을
 * 쓰면, 절반이 넘게 움직이지 않는 한 움직인 부분에 끌려가지 않는다.
 */
export function exposureRatio(now: Float32Array, before: Float32Array): number {
  histogram.fill(0);
  let count = 0;
  for (let i = 0; i < now.length; i++) {
    const a = before[i];
    const b = now[i];
    // 너무 어둡거나 하얗게 날아간 곳은 배율을 알 수 없다.
    if (a < 16 || b < 16 || a > 245 || b > 245) continue;
    const position = Math.log2(b / a);
    if (position <= -1 || position >= 1) continue;
    histogram[Math.floor(((position + 1) / 2) * RATIO_BINS)]++;
    count++;
  }
  if (count < now.length * 0.1) return 1;
  let seen = 0;
  for (let bin = 0; bin < RATIO_BINS; bin++) {
    seen += histogram[bin];
    if (seen >= count / 2) {
      // 칸 안에서 차지하는 자리까지 따져 눈금보다 곱게 구한다.
      const inside = 1 - (seen - count / 2) / histogram[bin];
      return 2 ** (((bin + inside) / RATIO_BINS) * 2 - 1);
    }
  }
  return 1;
}

export function createMotionAnalyzer({
  width,
  height,
  gapMs = 100,
  pixelThreshold = 12,
  blur = true,
  compensateExposure = true,
  minNeighbours = 4,
}: MotionOptions) {
  const size = width * height;
  // 매 프레임 새 배열을 만들지 않도록 처음에 한 번만 잡아 둔다.
  const frames = Array.from({ length: HISTORY }, () => new Float32Array(size));
  const times = new Float64Array(HISTORY).fill(-Infinity);
  const gray = new Float32Array(size);
  const scratch = new Float32Array(size);
  const moved = new Uint8Array(size);
  const mask = new Uint8Array(size);
  let latest = -1;
  let threshold = pixelThreshold;

  const pick = (now: number) => {
    let best = -1;
    let bestError = Infinity;
    for (let i = 0; i < HISTORY; i++) {
      if (i === latest || times[i] === -Infinity) continue;
      const error = Math.abs(now - times[i] - gapMs);
      if (error < bestError) {
        best = i;
        bestError = error;
      }
    }
    // 멈췄다가 돌아온 뒤에 아주 오래된 장면과 비교하지 않는다.
    return bestError <= gapMs * 1.5 ? best : -1;
  };

  return {
    width,
    height,
    /** 움직인 자리. 1이면 움직였다. 화면에 보여 줄 때 쓴다. */
    mask,
    setPixelThreshold(value: number) {
      threshold = value;
    },
    reset() {
      times.fill(-Infinity);
      latest = -1;
      mask.fill(0);
    },
    /** 비교할 앞 장면이 아직 없으면 null. region은 0~1 좌표다. */
    push(rgba: ArrayLike<number>, now: number, region: Region): MotionReading | null {
      toGray(rgba, gray);
      latest = (latest + 1) % HISTORY;
      const current = frames[latest];
      if (blur) gaussianBlur(gray, current, scratch, width, height);
      else current.set(gray);
      times[latest] = now;

      let sum = 0;
      let squares = 0;
      for (let i = 0; i < size; i++) {
        sum += current[i];
        squares += current[i] * current[i];
      }
      const light = sum / size;
      const contrast = Math.sqrt(Math.max(0, squares / size - light * light));

      const index = pick(now);
      if (index < 0) return null;
      const before = frames[index];
      const exposure = exposureRatio(current, before);
      const gain = compensateExposure ? exposure : 1;

      for (let i = 0; i < size; i++) {
        const expected = before[i] * gain;
        // 하얗게 날아간 곳은 배율을 곱해도 맞지 않는다.
        const clipped = current[i] > 245 || before[i] > 245;
        moved[i] = !clipped && Math.abs(current[i] - expected) > threshold ? 1 : 0;
      }

      const left = Math.max(0, Math.floor(region.x * width));
      const top = Math.max(0, Math.floor(region.y * height));
      const right = Math.min(width, Math.ceil((region.x + region.width) * width));
      const bottom = Math.min(height, Math.ceil((region.y + region.height) * height));
      let count = 0;
      mask.fill(0);
      let outsideCount = 0;
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const i = y * width + x;
          if (!moved[i]) continue;
          if (minNeighbours > 1) {
            let around = 0;
            for (let dy = -1; dy <= 1; dy++) {
              const ny = y + dy;
              if (ny < 0 || ny >= height) continue;
              for (let dx = -1; dx <= 1; dx++) {
                const nx = x + dx;
                if (nx >= 0 && nx < width) around += moved[ny * width + nx];
              }
            }
            if (around < minNeighbours) continue;
          }
          mask[i] = 1;
          if (x >= left && x < right && y >= top && y < bottom) count++;
          else outsideCount++;
        }
      }
      const area = Math.max(1, (right - left) * (bottom - top));
      return {
        ratio: count / area,
        // 바깥이 너무 좁으면 비율이 의미가 없다.
        outside: size - area < size * 0.12 ? 0 : outsideCount / (size - area),
        light,
        contrast,
        exposure,
      };
    },
  };
}

export type MotionAnalyzer = ReturnType<typeof createMotionAnalyzer>;
