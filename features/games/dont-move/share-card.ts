import type { GameState } from "./controller";
import { formatTime, outcomeText, titleFor } from "./records";

const FONT = '"Pretendard Variable", "Apple SD Gothic Neo", sans-serif';
const SIZE = 1080;

/** 펼친 오르빗을 그린다. 게임 속 로봇과 같은 여섯 장의 장갑판이다. */
function drawOrbit(context: CanvasRenderingContext2D, x: number, y: number, r: number) {
  context.save();
  context.translate(x, y);
  const glow = context.createRadialGradient(0, 0, r * 0.2, 0, 0, r * 2.3);
  glow.addColorStop(0, "rgba(255,64,94,0.5)");
  glow.addColorStop(1, "rgba(255,64,94,0)");
  context.fillStyle = glow;
  context.fillRect(-r * 2.3, -r * 2.3, r * 4.6, r * 4.6);
  for (let i = 0; i < 6; i++) {
    context.save();
    context.rotate((i / 6) * Math.PI * 2);
    context.beginPath();
    context.moveTo(-r * 0.26, -r * 0.6);
    context.quadraticCurveTo(-r * 0.5, -r * 1.1, -r * 0.24, -r * 1.5);
    context.lineTo(0, -r * 1.75);
    context.lineTo(r * 0.24, -r * 1.5);
    context.quadraticCurveTo(r * 0.5, -r * 1.1, r * 0.26, -r * 0.6);
    context.closePath();
    const plate = context.createLinearGradient(0, -r * 1.75, 0, -r * 0.6);
    plate.addColorStop(0, "#c3cdd8");
    plate.addColorStop(1, "#4a5665");
    context.fillStyle = plate;
    context.fill();
    context.strokeStyle = "#FF405E";
    context.lineWidth = r * 0.04;
    context.beginPath();
    context.moveTo(0, -r * 0.95);
    context.lineTo(0, -r * 1.4);
    context.stroke();
    context.restore();
  }
  const circle = (radius: number, fill: string) => {
    context.beginPath();
    context.arc(0, 0, radius, 0, 7);
    context.fillStyle = fill;
    context.fill();
  };
  circle(r * 0.8, "#1A212B");
  circle(r * 0.6, "#59656F");
  circle(r * 0.52, "#05080C");
  circle(r * 0.4, "#FF405E");
  circle(r * 0.31, "#05080C");
  circle(r * 0.13, "#FFD9DF");
  context.restore();
}

/** 저장을 눌렀을 때만 부른다. 이미지는 이 기기에서 만들어 바로 건네준다. */
export async function drawResultCard(state: GameState): Promise<Blob> {
  const title = titleFor(state);
  const outcome = outcomeText(state);
  await Promise.allSettled(
    [500, 700, 800].map((weight) =>
      document.fonts.load(`${weight} 40px ${FONT}`, `${title.name}${title.reason}${outcome}`),
    ),
  );
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SIZE;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("이미지를 만들 수 없습니다");
  const text = (
    value: string,
    x: number,
    y: number,
    size: number,
    { weight = 700, fill = "#fff", align = "left" as CanvasTextAlign } = {},
  ) => {
    context.font = `${weight} ${size}px ${FONT}`;
    context.fillStyle = fill;
    context.textAlign = align;
    context.fillText(value, x, y);
  };

  context.fillStyle = "#090D14";
  context.fillRect(0, 0, SIZE, SIZE);
  // 소실점으로 모이는 복도
  context.strokeStyle = "#263242";
  context.lineWidth = 5;
  for (const scale of [1.5, 0.95, 0.6, 0.38, 0.24]) {
    context.beginPath();
    [[-0.36, 0.5], [-0.5, 0.32], [-0.5, -0.3], [-0.35, -0.5], [0.35, -0.5], [0.5, -0.3], [0.5, 0.32], [0.36, 0.5]].forEach(
      ([x, y], index) => {
        const px = 760 + x * 900 * scale;
        const py = 380 + y * 760 * scale;
        if (index) context.lineTo(px, py);
        else context.moveTo(px, py);
      },
    );
    context.closePath();
    context.stroke();
  }
  drawOrbit(context, 760, 380, 128);
  const shade = context.createLinearGradient(0, 480, 0, 760);
  shade.addColorStop(0, "rgba(9,13,20,0)");
  shade.addColorStop(1, "rgba(9,13,20,1)");
  context.fillStyle = shade;
  context.fillRect(0, 480, SIZE, 600);

  text("절대 움직이지 마!", 72, 118, 44, { weight: 800 });
  text("OKTO WORLD", 72, 166, 28, { weight: 700, fill: "#A9B7C6" });
  text(outcome, 72, 640, 36, { weight: 500 });
  text(title.name, 72, 732, 84, { weight: 800, fill: "#42F5A7" });
  text(`${Math.round(state.score).toLocaleString("ko-KR")}점`, 1008, 732, 60, {
    weight: 800,
    align: "right",
  });
  const stats = [
    ["버틴 시간", formatTime(state.survivedMs)],
    ["나아간 거리", `${Math.floor(state.distance)}m`],
    ["미션 성공", `${state.missions}번`],
    ["최대 연속", `${state.bestStreak}번`],
  ];
  context.fillStyle = "rgba(255,255,255,0.22)";
  context.fillRect(72, 790, 936, 2);
  stats.forEach(([term, value], index) => {
    const x = 72 + index * 240;
    text(term, x, 846, 28, { weight: 500, fill: "#C5D0DB" });
    text(value, x, 896, 42, { weight: 800 });
  });
  text(`${location.host}/games/dont-move`, 72, 1006, 32, { fill: "#C5D0DB" });

  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("이미지 생성 실패"))),
      "image/png",
    ),
  );
}
