/** 글의 실험에 쓰는 그림. 사람을 단순하게 그려 카메라 영상처럼 96×72로 다룬다. */
export const WIDTH = 96;
export const HEIGHT = 72;

export function seeded(seed: number) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const gaussian = (random: () => number) =>
  Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());

export interface PictureOptions {
  /** 몸 전체를 옆으로 옮긴 거리(픽셀). */
  shift?: number;
  /** 화면 전체의 밝기 배율. */
  gain?: number;
  /** 센서 노이즈의 표준편차. */
  noise?: number;
  seed?: number;
}

/** 창문이 있는 방에 앉은 사람. */
export function drawPerson({ shift = 0, gain = 1, noise = 0, seed = 1 }: PictureOptions) {
  const random = seeded(seed);
  const data = new Uint8ClampedArray(WIDTH * HEIGHT * 4);
  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x++) {
      const px = x - 48 - shift;
      let color = [104, 116, 132];
      if (x > 8 && x < 30 && y > 8 && y < 34) color = x === 19 || y === 21 ? [92, 100, 112] : [172, 190, 206];
      if (y > 60) color = [84, 74, 68];
      if ((px / 25) ** 2 + ((y - 70) / 29) ** 2 < 1) {
        color = Math.floor((px + 60) / 5) % 2 ? [46, 74, 158] : [62, 94, 186];
      }
      if (Math.abs(px) < 5 && y > 34 && y < 46) color = [190, 138, 112];
      if ((px / 11) ** 2 + ((y - 26) / 14) ** 2 < 1) color = [214, 164, 136];
      if ((px / 12) ** 2 + ((y - 18) / 10) ** 2 < 1 && y < 20 + Math.abs(px) * 0.25) color = [48, 36, 32];
      if (Math.abs(Math.abs(px) - 4.5) < 1.2 && Math.abs(y - 27) < 1.1) color = [40, 32, 34];
      const grain = noise ? gaussian(random) * noise : 0;
      const i = (y * WIDTH + x) * 4;
      for (let c = 0; c < 3; c++) data[i + c] = color[c] * gain + grain;
      data[i + 3] = 255;
    }
  }
  return data;
}

export type Pattern = "dots" | "stripes" | "plain";

/** 무늬가 있는 판. 흐름을 구하는 실험에 쓴다. (dx, dy)만큼 옮겨 그린다. */
export function drawPattern(pattern: Pattern, dx: number, dy: number) {
  const image = new Float32Array(WIDTH * HEIGHT);
  for (let i = 0; i < image.length; i++) {
    const x = (i % WIDTH) - dx;
    const y = Math.floor(i / WIDTH) - dy;
    image[i] =
      pattern === "plain"
        ? 150
        : pattern === "stripes"
          ? 140 + 60 * Math.sin((x + y * 0.5) * 0.42)
          : 135 +
            38 * Math.sin(x * 0.31) * Math.cos(y * 0.27) +
            30 * Math.sin(x * 0.13 + y * 0.21) +
            18 * Math.cos(x * 0.47 - y * 0.39);
  }
  return image;
}

/** 작은 그림을 캔버스에 점이 보이게 키워 그린다. */
export function paintPixels(
  canvas: HTMLCanvasElement | null,
  color: (index: number) => readonly [number, number, number],
) {
  const context = canvas?.getContext("2d");
  if (!canvas || !context) return;
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const image = context.createImageData(WIDTH, HEIGHT);
  for (let i = 0; i < WIDTH * HEIGHT; i++) {
    image.data.set(color(i), i * 4);
    image.data[i * 4 + 3] = 255;
  }
  context.putImageData(image, 0, 0);
}
