import { download, shareFile } from "../gravity/share";

export { download, shareFile };
const FONT = '"Pretendard Variable", "Apple SD Gothic Neo", sans-serif';
const toBlob = (canvas: HTMLCanvasElement) => new Promise<Blob>((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("이미지 생성 실패")))));
export const fileName = (title: string, extension: string) => `okto-evolution-${title.replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "") || "creature"}.${extension}`;

export interface CardFacts {
  title: string;
  generation: number;
  first: number;
  best: number;
  bestGeneration: number;
}
/** 달리는 장면 위에 결과를 적은 1200×630 그림. */
export async function resultCard(picture: HTMLCanvasElement, { title, generation, first, best, bestGeneration }: CardFacts) {
  await Promise.allSettled([600, 800].map((weight) => document.fonts.load(`${weight} 40px ${FONT}`, title)));
  const context = picture.getContext("2d")!;
  context.setTransform(1, 0, 0, 1, 0, 0);
  const text = (value: string, x: number, y: number, size: number, weight: number, fill = "#171923", align: CanvasTextAlign = "left") => {
    context.font = `${weight} ${size}px ${FONT}`;
    context.fillStyle = fill;
    context.textAlign = align;
    context.fillText(value, x, y);
  };
  context.fillStyle = "rgba(255,255,255,0.94)";
  context.beginPath();
  context.roundRect(40, 36, 560, 190, 26);
  context.fill();
  text(`${title}, ${generation}세대`, 72, 88, 32, 800);
  text(`${best.toFixed(1)}m`, 70, 164, 68, 800, "#2946E8");
  text(bestGeneration > 1 ? `1세대 ${first.toFixed(1)}m에서 ${bestGeneration}세대에 이만큼` : "아직 첫 세대예요", 72, 204, 24, 600);
  text("OKTO WORLD EVOLUTION", 1160, 76, 24, 800, "#171923", "right");
  text(`${location.host}/lab/evolution`, 1160, 108, 22, 600, "#4A4E5C", "right");
  return toBlob(picture);
}

const TYPES = ["video/mp4;codecs=avc1", "video/webm;codecs=vp9", "video/webm"];
export const videoType = () => (typeof MediaRecorder === "undefined" ? null : (TYPES.find((type) => MediaRecorder.isTypeSupported(type)) ?? null));

/** 화면을 그대로 녹화한다. 끝나거나 멈추면 파일을 돌려준다. */
export function record(canvas: HTMLCanvasElement, seconds: number) {
  const type = videoType();
  if (!type) return null;
  const stream = canvas.captureStream(30);
  const recorder = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 5_000_000 });
  const parts: Blob[] = [];
  let timer = 0;
  const done = new Promise<{ blob: Blob; extension: string }>((resolve, reject) => {
    recorder.ondataavailable = ({ data }) => data.size && parts.push(data);
    recorder.onerror = () => reject(new Error("녹화 실패"));
    recorder.onstop = () => {
      stream.getTracks().forEach((track) => track.stop());
      resolve({ blob: new Blob(parts, { type: type.split(";")[0] }), extension: type.includes("mp4") ? "mp4" : "webm" });
    };
  });
  recorder.start();
  const stop = () => {
    clearTimeout(timer);
    if (recorder.state !== "inactive") recorder.stop();
  };
  timer = window.setTimeout(stop, seconds * 1000);
  return { done, stop };
}
