import { seededRandom } from "../sequence-memory/sky";

/** 시설의 벽, 바닥, 표지판을 캔버스에 직접 그린다. 내려받는 그림이 없다. */
type Painter = (context: CanvasRenderingContext2D, width: number, height: number) => void;

function paint(width: number, height: number, draw: Painter) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext("2d")!, width, height);
  return canvas;
}

/** 얼룩, 긁힌 자국, 녹물. 새것 같은 벽은 낡은 시설로 보이지 않는다. */
function wear(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  random: () => number,
  strength: number,
) {
  for (let i = 0; i < 70 * strength; i++) {
    const x = random() * width;
    const y = random() * height;
    const radius = 10 + random() * 70;
    const stain = context.createRadialGradient(x, y, 0, x, y, radius);
    stain.addColorStop(0, `rgba(4,7,11,${0.05 + random() * 0.12})`);
    stain.addColorStop(1, "rgba(4,7,11,0)");
    context.fillStyle = stain;
    context.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }
  context.lineCap = "round";
  for (let i = 0; i < 90 * strength; i++) {
    const x = random() * width;
    const y = random() * height;
    context.strokeStyle = `rgba(175,195,215,${random() * 0.13})`;
    context.lineWidth = 0.6 + random();
    context.beginPath();
    context.moveTo(x, y);
    context.lineTo(x + (random() - 0.5) * 60, y + (random() - 0.5) * 18);
    context.stroke();
  }
}

interface Plate {
  x: number;
  y: number;
  w: number;
  h: number;
}

const PLATES: Plate[] = [
  { x: 0, y: 0, w: 300, h: 330 },
  { x: 300, y: 0, w: 212, h: 190 },
  { x: 300, y: 190, w: 212, h: 322 },
  { x: 0, y: 330, w: 170, h: 182 },
  { x: 170, y: 330, w: 130, h: 182 },
];

function bolts({ x, y, w, h }: Plate, each: (x: number, y: number) => void) {
  for (const bx of [x + 16, x + w - 16]) {
    for (const by of [y + 16, y + h - 16]) each(bx, by);
  }
}

export const paintPanels = () =>
  paint(512, 512, (context, width, height) => {
    const random = seededRandom(21);
    for (const plate of PLATES) {
      const { x, y, w, h } = plate;
      const shade = 34 + random() * 12;
      const face = context.createLinearGradient(x, y, x, y + h);
      face.addColorStop(0, `rgb(${shade + 10},${shade + 19},${shade + 31})`);
      face.addColorStop(1, `rgb(${shade - 4},${shade + 4},${shade + 14})`);
      context.fillStyle = face;
      context.fillRect(x, y, w, h);
      context.strokeStyle = "rgba(4,6,10,0.95)";
      context.lineWidth = 6;
      context.strokeRect(x, y, w, h);
      context.strokeStyle = "rgba(150,175,200,0.2)";
      context.lineWidth = 1.5;
      context.strokeRect(x + 5, y + 5, w - 10, h - 10);
      bolts(plate, (bx, by) => {
        context.fillStyle = "#0b1017";
        context.beginPath();
        context.arc(bx, by, 5, 0, 7);
        context.fill();
        context.fillStyle = "#5d7184";
        context.beginPath();
        context.arc(bx - 1, by - 1, 3, 0, 7);
        context.fill();
      });
    }
    // 환기구
    for (let i = 0; i < 9; i++) {
      context.fillStyle = "#070a10";
      context.fillRect(338, 232 + i * 17, 136, 8);
      context.fillStyle = "rgba(140,165,190,0.25)";
      context.fillRect(338, 240 + i * 17, 136, 1.5);
    }
    wear(context, width, height, random, 1);
  });

/** 밝을수록 튀어나온 곳. 판 사이의 홈과 볼트에 빛이 걸리게 한다. */
export const paintPanelHeight = () =>
  paint(512, 512, (context, width, height) => {
    context.fillStyle = "#8a8a8a";
    context.fillRect(0, 0, width, height);
    for (const plate of PLATES) {
      context.strokeStyle = "#101010";
      context.lineWidth = 7;
      context.strokeRect(plate.x, plate.y, plate.w, plate.h);
      context.fillStyle = "#e8e8e8";
      bolts(plate, (x, y) => {
        context.beginPath();
        context.arc(x, y, 4.5, 0, 7);
        context.fill();
      });
    }
    context.fillStyle = "#1a1a1a";
    for (let i = 0; i < 9; i++) context.fillRect(338, 232 + i * 17, 136, 8);
  });

/** 미끄럼 방지 무늬가 있는 철판 바닥. */
export const paintFloor = () =>
  paint(512, 512, (context, width, height) => {
    const random = seededRandom(5);
    context.fillStyle = "#1a222d";
    context.fillRect(0, 0, width, height);
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        context.save();
        context.translate(x * 32 + 16, y * 32 + 16);
        context.rotate((x + y) % 2 ? 0.78 : -0.78);
        context.fillStyle = "rgba(120,142,165,0.22)";
        context.beginPath();
        context.roundRect(-10, -2.5, 20, 5, 2.5);
        context.fill();
        context.restore();
      }
    }
    context.strokeStyle = "#06090d";
    context.lineWidth = 6;
    context.strokeRect(0, 0, width, height);
    wear(context, width, height, random, 1.3);
  });

/** 앞으로 흐르는 화살표. 흰색으로 그리고 색은 게임 상태가 입힌다. */
export const paintPath = () =>
  paint(128, 256, (context) => {
    context.strokeStyle = "#fff";
    context.lineWidth = 13;
    context.lineJoin = "miter";
    for (const y of [54, 182]) {
      context.beginPath();
      context.moveTo(28, y + 26);
      context.lineTo(64, y - 10);
      context.lineTo(100, y + 26);
      context.stroke();
    }
    context.fillStyle = "rgba(255,255,255,0.55)";
    context.fillRect(0, 0, 6, 256);
    context.fillRect(122, 0, 6, 256);
  });

export const paintGlow = () =>
  paint(128, 128, (context) => {
    const glow = context.createRadialGradient(64, 64, 0, 64, 64, 64);
    glow.addColorStop(0, "rgba(255,255,255,1)");
    glow.addColorStop(0.22, "rgba(255,255,255,0.45)");
    glow.addColorStop(0.55, "rgba(255,255,255,0.1)");
    glow.addColorStop(1, "rgba(255,255,255,0)");
    context.fillStyle = glow;
    context.fillRect(0, 0, 128, 128);
  });

/** 로봇에서 퍼져 나오는 빛의 부채. 위에서 아래로 옅어진다. */
export const paintBeam = () =>
  paint(64, 256, (context) => {
    const beam = context.createLinearGradient(0, 0, 0, 256);
    beam.addColorStop(0, "rgba(255,255,255,0.75)");
    beam.addColorStop(0.4, "rgba(255,255,255,0.22)");
    beam.addColorStop(1, "rgba(255,255,255,0)");
    context.fillStyle = beam;
    context.fillRect(0, 0, 64, 256);
  });

/** 유리창 너머의 연구실. 꺼지지 않은 장비의 불빛만 보인다. */
export const paintLab = (seed: number) =>
  paint(512, 256, (context, width, height) => {
    const random = seededRandom(seed);
    const back = context.createLinearGradient(0, 0, 0, height);
    back.addColorStop(0, "#0d2230");
    back.addColorStop(1, "#050b12");
    context.fillStyle = back;
    context.fillRect(0, 0, width, height);
    for (let i = 0; i < 6; i++) {
      const x = 18 + i * 82;
      const top = 34 + random() * 40;
      context.fillStyle = "#04080d";
      context.fillRect(x, top, 62, height - top);
      for (let row = 0; row < 13; row++) {
        for (let column = 0; column < 5; column++) {
          if (random() < 0.62) continue;
          context.fillStyle =
            random() < 0.12 ? "#ffb45e" : `rgba(95,215,230,${0.35 + random() * 0.65})`;
          context.fillRect(x + 7 + column * 10, top + 9 + row * 14, 6, 3);
        }
      }
    }
    context.fillStyle = "rgba(150,205,225,0.07)";
    context.beginPath();
    context.moveTo(80, 0);
    context.lineTo(190, 0);
    context.lineTo(90, height);
    context.lineTo(-20, height);
    context.fill();
    context.strokeStyle = "#0a0f16";
    context.lineWidth = 16;
    context.strokeRect(0, 0, width, height);
    context.fillRect(width / 2 - 4, 0, 8, height);
  });

const FONT = '"Pretendard Variable", "Apple SD Gothic Neo", sans-serif';

/** 벽에 붙은 안내판. */
export const paintSign = (code: string, text: string) =>
  paint(512, 160, (context, width, height) => {
    context.fillStyle = "#c9b26a";
    context.fillRect(0, 0, width, height);
    context.fillStyle = "#12161d";
    context.fillRect(8, 8, width - 16, height - 16);
    context.save();
    context.beginPath();
    context.rect(8, height - 34, width - 16, 26);
    context.clip();
    context.fillStyle = "#c9b26a";
    for (let x = -40; x < width; x += 44) {
      context.beginPath();
      context.moveTo(x, height);
      context.lineTo(x + 34, height - 40);
      context.lineTo(x + 56, height - 40);
      context.lineTo(x + 22, height);
      context.fill();
    }
    context.restore();
    context.fillStyle = "#e9dcae";
    context.textBaseline = "middle";
    context.font = `800 74px ${FONT}`;
    context.fillText(code, 30, 68);
    context.font = `700 36px ${FONT}`;
    context.textAlign = "right";
    context.fillText(text, width - 30, 70);
  });

/** 구역 끝의 문. 가운데가 갈라지며 열린다. */
export const paintGate = () =>
  paint(512, 768, (context, width, height) => {
    const random = seededRandom(77);
    const face = context.createLinearGradient(0, 0, width, 0);
    face.addColorStop(0, "#202b38");
    face.addColorStop(1, "#354352");
    context.fillStyle = face;
    context.fillRect(0, 0, width, height);
    context.strokeStyle = "#070a0f";
    context.lineWidth = 12;
    for (const [y, h] of [[30, 200], [250, 268], [538, 200]]) {
      context.strokeRect(34, y, width - 90, h);
      context.fillStyle = "rgba(150,175,200,0.06)";
      context.fillRect(34, y, width - 90, h);
    }
    context.save();
    context.beginPath();
    context.rect(width - 44, 0, 44, height);
    context.clip();
    context.fillStyle = "#c39a3c";
    context.fillRect(width - 44, 0, 44, height);
    context.fillStyle = "#11151b";
    for (let y = -60; y < height; y += 64) {
      context.beginPath();
      context.moveTo(width - 44, y + 44);
      context.lineTo(width, y);
      context.lineTo(width, y + 32);
      context.lineTo(width - 44, y + 76);
      context.fill();
    }
    context.restore();
    wear(context, width, height, random, 1.2);
  });
