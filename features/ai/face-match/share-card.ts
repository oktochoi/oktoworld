import { superimpose, type Shape } from "@/engines/face/geometry";
import { OUTLINES, type Point } from "@/engines/face/landmarks";
import { headline } from "./messages";
import { FACE_COLORS, outlinePath } from "./outline";
import { boundsOf, context2d, portraitBox, releasePhoto } from "./photo";
import { PARTS, type MatchReport } from "./result";

export type CardFormat = "story" | "square";

const FONT = '"Pretendard Variable", "Apple SD Gothic Neo", sans-serif';
const INK = "#151723";
const BLUE = "#2946E8";
const LILAC = "#DCD5FF";

/** 저장이나 공유를 눌렀을 때만 부른다. 이미지는 이 기기에서 만들어 바로 건네준다. */
export async function drawShareCard(
  report: MatchReport,
  { format, withPhotos }: { format: CardFormat; withPhotos: boolean },
): Promise<Blob> {
  const { index, parts } = report.similarity;
  const story = format === "story";
  const width = 1080;
  const height = story ? 1920 : 1080;
  const title = headline(index);
  await Promise.allSettled(
    [500, 700, 800].map((weight) =>
      document.fonts.load(`${weight} 40px ${FONT}`, `${title}닮음 지수`),
    ),
  );

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = context2d(canvas);
  const text = (
    value: string,
    x: number,
    y: number,
    size: number,
    { weight = 700, fill = INK, align = "left" as CanvasTextAlign } = {},
  ) => {
    context.font = `${weight} ${size}px ${FONT}`;
    context.fillStyle = fill;
    context.textAlign = align;
    context.fillText(value, x, y);
  };
  const box = (x: number, y: number, w: number, h: number, r: number, fill: string) => {
    context.beginPath();
    context.roundRect(x, y, w, h, r);
    context.fillStyle = fill;
    context.fill();
  };

  context.fillStyle = LILAC;
  context.fillRect(0, 0, width, height);

  const margin = 72;
  const inner = width - margin * 2;
  text("OKTO WORLD", margin, story ? 150 : 100, story ? 40 : 34, { weight: 800 });
  text("AI 닮은꼴 찾기", width - margin, story ? 150 : 100, story ? 40 : 34, {
    align: "right",
  });

  // 얼굴 두 장
  const top = story ? 210 : 140;
  const gap = 24;
  const cardWidth = (inner - gap) / 2;
  const cardHeight = story ? 620 : 470;
  if (withPhotos) {
    report.photos.forEach((photo, order) => {
      const x = margin + order * (cardWidth + gap);
      const face = report.faces[order];
      const crop = portraitBox(photo, face, cardWidth / cardHeight);
      context.save();
      context.beginPath();
      context.roundRect(x, top, cardWidth, cardHeight, 36);
      context.clip();
      context.fillStyle = INK;
      context.fill();
      context.drawImage(
        photo,
        crop.x, crop.y, crop.width, crop.height,
        x, top, cardWidth, cardHeight,
      );
      const scale = cardWidth / crop.width;
      drawFaceLines(context, face, FACE_COLORS[order], 3, ({ x: px, y: py }) => [
        x + (px - crop.x) * scale,
        top + (py - crop.y) * scale,
      ]);
      context.restore();
    });
  } else {
    box(margin, top, inner, cardHeight, 36, INK);
    drawOverlay(context, report.shapes, {
      x: margin,
      y: top + 40,
      width: inner,
      height: cardHeight - 80,
    });
  }

  if (story) {
    text(title, margin, 950, 68, { weight: 800 });
    text("닮음 지수", margin, 1064, 40);
    text(String(index), margin - 8, 1270, 230, { weight: 800, fill: BLUE });
    text("무작위로 고른 남남 100쌍 가운데", 470, 1170, 38, { weight: 500 });
    text(`${index}쌍보다 가까워요`, 470, 1224, 38, { weight: 700 });

    if (parts) {
      PARTS.forEach(({ id, label }, row) => {
        const y = 1376 + row * 74;
        text(label, margin, y, 34);
        box(380, y - 24, 520, 20, 10, "rgba(21, 23, 35, 0.16)");
        box(380, y - 24, 5.2 * parts[id], 20, 10, INK);
        text(String(parts[id]), width - margin, y, 34, { align: "right" });
      });
    }
    text("재미로 보는 지표예요. 같은 사람인지는 알 수 없어요.", margin, 1772, 30, {
      weight: 500,
    });
    text(`${location.host}/ai/face-match`, margin, 1836, 36, { weight: 800 });
  } else {
    text(title, margin, 712, 60, { weight: 800 });
    text(String(index), margin - 6, 912, 200, { weight: 800, fill: BLUE });
    text("닮음 지수", 440, 804, 36);
    text(`남남 100쌍 가운데 ${index}쌍보다 가까워요`, 440, 860, 34, {
      weight: 500,
    });
    text("재미로 보는 지표예요", 440, 908, 30, { weight: 500 });
    text(`${location.host}/ai/face-match`, margin, 1010, 34, { weight: 800 });
  }

  try {
    return await new Promise((resolve, reject) => {
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error("이미지 생성 실패"))),
        "image/png",
      );
    });
  } finally {
    releasePhoto(canvas);
  }
}

function drawFaceLines<T>(
  context: CanvasRenderingContext2D,
  points: readonly T[],
  color: string,
  lineWidth: number,
  place: (point: T) => [number, number],
) {
  context.strokeStyle = color;
  context.lineWidth = lineWidth;
  context.lineJoin = "round";
  context.lineCap = "round";
  for (const { points: indices, closed } of OUTLINES) {
    context.stroke(
      new Path2D(outlinePath(indices, closed, (index) => place(points[index]))),
    );
  }
}

function drawOverlay(
  context: CanvasRenderingContext2D,
  shapes: [Shape, Shape],
  area: { x: number; y: number; width: number; height: number },
) {
  const pair = superimpose(...shapes);
  const bounds = boundsOf(pair.flat().map(([x, y]) => ({ x, y }) as Point));
  const scale = Math.min(area.width / bounds.width, area.height / bounds.height);
  const left = area.x + (area.width - bounds.width * scale) / 2;
  const top = area.y + (area.height - bounds.height * scale) / 2;
  pair.forEach((shape, order) =>
    drawFaceLines(context, shape, FACE_COLORS[order], 5, ([x, y]) => [
      left + (x - bounds.x) * scale,
      top + (y - bounds.y) * scale,
    ]),
  );
}
