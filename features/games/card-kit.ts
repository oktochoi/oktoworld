/** 결과 카드를 그리고 건네는 데 함께 쓰는 것. 카드의 생김새는 게임마다 따로 그린다. */
const FONT = '"Pretendard Variable", "Apple SD Gothic Neo", sans-serif';
export const SIDE = 1080;

export type Write = (value: string, x: number, y: number, size: number, options?: { weight?: number; fill?: string; most?: number; align?: CanvasTextAlign }) => void;
/** 누를 때만 그린다. 글자가 칸을 넘으면 줄여서 넣는다. */
export async function paintCard(words: string, paint: (c: CanvasRenderingContext2D, write: Write) => void | Promise<void>): Promise<Blob> {
  await Promise.allSettled([500, 700, 900].map((w) => document.fonts.load(`${w} 40px ${FONT}`, words)));
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SIDE;
  const c = canvas.getContext("2d");
  if (!c) throw new Error("이미지를 만들 수 없습니다");
  const write: Write = (value, x, y, size, { weight = 700, fill = "#fff", most = SIDE - x - 60, align = "left" } = {}) => {
    c.font = `${weight} ${size}px ${FONT}`;
    while (c.measureText(value).width > most && size > 20) c.font = `${weight} ${(size -= 2)}px ${FONT}`;
    c.textAlign = align;
    c.fillStyle = fill;
    c.fillText(value, x, y);
  };
  await paint(c, write);
  return new Promise((ok, no) => canvas.toBlob((blob) => (blob ? ok(blob) : no(new Error("이미지를 만들 수 없습니다"))), "image/png"));
}
/** 그림을 자르지 않고 칸을 꽉 채운다. 가운데를 남긴다. */
export function cover(c: CanvasRenderingContext2D, image: HTMLImageElement | HTMLCanvasElement, x: number, y: number, w: number, h: number) {
  const [iw, ih] = image instanceof HTMLImageElement ? [image.naturalWidth, image.naturalHeight] : [image.width, image.height];
  const k = Math.max(w / iw, h / ih);
  c.drawImage(image, (iw - w / k) / 2, (ih - h / k) / 2, w / k, h / k, x, y, w, h);
}
export const picture = (src: string) =>
  new Promise<HTMLImageElement>((ok, no) => {
    const image = new Image();
    image.onload = () => ok(image);
    image.onerror = () => no(new Error("그림을 불러오지 못했습니다"));
    image.src = src;
  });
