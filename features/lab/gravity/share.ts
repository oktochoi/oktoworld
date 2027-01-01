import { shared } from "@/lib/track";
/** 저장을 눌렀을 때만 그림을 만든다. 모두 이 기기에서 처리한다. */
const FONT = '"Pretendard Variable", "Apple SD Gothic Neo", sans-serif';

const toBlob = (canvas: HTMLCanvasElement, type = "image/png") =>
  new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("이미지 생성 실패"))), type, 0.92),
  );

export function download(blob: Blob, name: string) {
  const link = document.createElement("a");
  const url = URL.createObjectURL(blob);
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export const fileName = (title: string, extension: string) =>
  `okto-gravity-${title.replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "") || "universe"}.${extension}`;

export const screenshot = (picture: HTMLCanvasElement) => toBlob(picture);

/** 우주 사진 아래에 이름과 주소를 적은 카드. */
export async function shareCard(picture: HTMLCanvasElement, title: string, count: number, time: string) {
  await Promise.allSettled([600, 800].map((weight) => document.fonts.load(`${weight} 40px ${FONT}`, title)));
  const { width, height } = picture;
  const context = picture.getContext("2d")!;
  const shade = context.createLinearGradient(0, height * 0.6, 0, height);
  shade.addColorStop(0, "rgba(3,5,11,0)");
  shade.addColorStop(1, "rgba(3,5,11,0.92)");
  context.fillStyle = shade;
  context.fillRect(0, height * 0.6, width, height * 0.4);
  const text = (value: string, y: number, size: number, weight: number, fill: string, align: CanvasTextAlign = "left") => {
    context.font = `${weight} ${size}px ${FONT}`;
    context.fillStyle = fill;
    context.textAlign = align;
    context.fillText(value, align === "left" ? 56 : width - 56, y);
  };
  text(title, height - 96, 60, 800, "#F2F5FF");
  text(`천체 ${count.toLocaleString("ko-KR")}개, ${time} 동안`, height - 50, 28, 600, "#B9C4E6");
  text("OKTO WORLD GRAVITY", height - 92, 26, 800, "#8AA8FF", "right");
  text(`${location.host}/lab/gravity`, height - 50, 26, 600, "#B9C4E6", "right");
  return toBlob(picture);
}

/** 휴대폰에서는 공유 창을 열고, 없으면 파일로 받는다. */
export async function shareFile(blob: Blob, name: string) {
  const file = new File([blob], name, { type: blob.type });
  if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      shared("native");
      return;
    } catch (reason) {
      if ((reason as Error).name === "AbortError") return;
    }
  }
  download(blob, name);
  shared("image_save");
}

/** 저장 목록에 넣을 작은 그림. */
export function thumbnail(picture: HTMLCanvasElement) {
  return picture.toDataURL("image/jpeg", 0.7);
}
