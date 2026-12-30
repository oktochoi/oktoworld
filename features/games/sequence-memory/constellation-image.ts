import { SKY_SIZE, type Star } from "./sky";

const SIZE = 1080;
const FONT = '"Pretendard Variable", "Apple SD Gothic Neo", sans-serif';

/** 완성한 별자리를 정사각형 PNG로 그린다. 서버로 보내지 않는다. */
export async function drawConstellation(options: {
  stars: readonly Star[];
  sequence: readonly number[];
  name: string;
  caption: string;
}): Promise<Blob> {
  const { stars, sequence, name, caption } = options;
  const titleFont = `800 68px ${FONT}`;
  const captionFont = `500 32px ${FONT}`;
  await Promise.allSettled([
    document.fonts.load(titleFont, name),
    document.fonts.load(captionFont, caption),
  ]);

  const canvas = document.createElement("canvas");
  canvas.width = SIZE;
  canvas.height = SIZE;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("이 브라우저에서는 이미지를 만들 수 없습니다.");

  context.fillStyle = "#151723";
  context.fillRect(0, 0, SIZE, SIZE);

  const scale = 780 / SKY_SIZE;
  const place = (star: Star) => ({
    x: 150 + star.x * scale,
    y: 40 + star.y * scale,
  });
  const circle = (x: number, y: number, radius: number, fill: string) => {
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fillStyle = fill;
    context.fill();
  };

  context.strokeStyle = "#D9FF72";
  context.lineWidth = 5;
  context.lineJoin = "round";
  context.beginPath();
  sequence.forEach((index, order) => {
    const { x, y } = place(stars[index]);
    if (order === 0) context.moveTo(x, y);
    else context.lineTo(x, y);
  });
  context.stroke();

  stars.forEach((star, index) => {
    const { x, y } = place(star);
    const used = sequence.includes(index);
    if (used) circle(x, y, star.radius * 4.4, "rgba(217, 255, 114, 0.18)");
    circle(x, y, star.radius * 2, used ? "#F8F8F3" : "#5B5E73");
  });

  context.fillStyle = "#F8F8F3";
  context.font = titleFont;
  context.fillText(name, 72, 948);
  context.fillStyle = "#B9BBC9";
  context.font = captionFont;
  context.fillText(caption, 72, 1006);

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("이미지 생성 실패"))),
      "image/png",
    );
  });
}
