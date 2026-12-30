import { alignmentFor, type PixelImage } from "@/engines/face/align";
import type { Point } from "@/engines/face/landmarks";

/** 사진을 읽고 자르는 일. 사진은 캔버스(메모리)에만 있고 주소를 만들거나 저장하지 않는다. */
export type PhotoErrorKind = "format" | "heic" | "file-size" | "broken";

export class PhotoError extends Error {
  constructor(readonly kind: PhotoErrorKind) {
    super(kind);
  }
}

const MAX_FILE_BYTES = 40 * 1024 * 1024;
/** 긴 변의 픽셀 수. 단체 사진의 작은 얼굴도 읽을 수 있고 메모리는 8MB를 넘지 않는다. */
const MAX_EDGE = 1600;

const makeCanvas = (width: number, height: number) => {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  return canvas;
};

export function context2d(canvas: HTMLCanvasElement, readOften = false) {
  const context = canvas.getContext("2d", { willReadFrequently: readOften });
  if (!context) throw new PhotoError("broken");
  context.imageSmoothingQuality = "high";
  return context;
}

/** 돌려 찍은 사진은 브라우저가 바로 세워 준다. 너무 큰 사진은 줄여서 담는다. */
export async function readPhoto(file: File): Promise<HTMLCanvasElement> {
  const heic = /\.hei[cf]$/i.test(file.name) || /hei[cf]/.test(file.type);
  if (!heic && !file.type.startsWith("image/")) throw new PhotoError("format");
  if (file.size > MAX_FILE_BYTES) throw new PhotoError("file-size");

  const bitmap = await createImageBitmap(file, {
    imageOrientation: "from-image",
  }).catch(() => {
    throw new PhotoError(heic ? "heic" : "broken");
  });
  try {
    return copyFrame(bitmap, bitmap.width, bitmap.height);
  } finally {
    bitmap.close();
  }
}

export function copyFrame(
  source: CanvasImageSource,
  width: number,
  height: number,
): HTMLCanvasElement {
  const scale = Math.min(1, MAX_EDGE / Math.max(width, height));
  const canvas = makeCanvas(width * scale, height * scale);
  const context = context2d(canvas, true);
  // 투명한 자리는 흰색으로 채운다.
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvas;
}

export const readPixels = (canvas: HTMLCanvasElement): PixelImage =>
  context2d(canvas, true).getImageData(0, 0, canvas.width, canvas.height);

/** 캔버스가 쥐고 있던 픽셀을 바로 놓아준다. */
export function releasePhoto(canvas: HTMLCanvasElement | null | undefined) {
  if (!canvas) return;
  canvas.width = 0;
  canvas.height = 0;
}

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function boundsOf(points: readonly { x: number; y: number }[]): Box {
  let left = Infinity;
  let top = Infinity;
  let right = -Infinity;
  let bottom = -Infinity;
  for (const { x, y } of points) {
    left = Math.min(left, x);
    top = Math.min(top, y);
    right = Math.max(right, x);
    bottom = Math.max(bottom, y);
  }
  return { x: left, y: top, width: right - left, height: bottom - top };
}

/** 얼굴이 가운데 오도록 사진에서 보여 줄 부분. aspect는 너비 ÷ 높이다. */
export function portraitBox(
  photo: { width: number; height: number },
  face: readonly Point[],
  aspect: number,
): Box {
  const bounds = boundsOf(face);
  const height = Math.min(
    Math.max(bounds.height * 1.75, (bounds.width * 1.5) / aspect),
    photo.height,
    photo.width / aspect,
  );
  const width = height * aspect;
  const clamp = (value: number, max: number) => Math.min(Math.max(0, value), max);
  return {
    x: clamp(bounds.x + bounds.width / 2 - width / 2, photo.width - width),
    // 머리카락이 잘리지 않게 얼굴을 조금 아래에 둔다.
    y: clamp(bounds.y + bounds.height * 0.44 - height / 2, photo.height - height),
    width,
    height,
  };
}

/** 두 얼굴의 눈·코·입이 같은 자리에 오도록 정사각형에 그린다. 겹쳐 볼 때 쓴다. */
export function drawAligned(
  target: HTMLCanvasElement,
  photo: HTMLCanvasElement,
  face: readonly Point[],
) {
  const { width: size } = target;
  const inner = size * 0.6;
  const { a, b, tx, ty } = alignmentFor(face, inner);
  const context = context2d(target);
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.clearRect(0, 0, size, size);
  context.setTransform(a, b, -b, a, tx + size * 0.2, ty + size * 0.17);
  context.drawImage(photo, 0, 0);
  context.setTransform(1, 0, 0, 1, 0, 0);
}
