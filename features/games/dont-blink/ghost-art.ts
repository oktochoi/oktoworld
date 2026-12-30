import { seededRandom } from "../sequence-memory/sky";

/**
 * 귀신과 복도의 그림. 이미지 파일 없이 캔버스에 직접 그려 3D 장면의 표면으로 쓴다.
 */
type Draw = (context: CanvasRenderingContext2D, random: () => number) => void;

function paint(width: number, height: number, seed: number, draw: Draw) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (context) draw(context, seededRandom(seed));
  return canvas;
}

function glow(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  stops: [number, string][],
) {
  c.save();
  c.translate(x, y);
  c.scale(1, ry / rx);
  const gradient = c.createRadialGradient(0, 0, 0, 0, 0, rx);
  for (const [at, value] of stops) gradient.addColorStop(at, value);
  c.fillStyle = gradient;
  c.beginPath();
  c.arc(0, 0, rx, 0, Math.PI * 2);
  c.fill();
  c.restore();
}

function stain(
  c: CanvasRenderingContext2D,
  random: () => number,
  count: number,
  width: number,
  height: number,
  color: string,
  size = 60,
) {
  for (let i = 0; i < count; i++) {
    const radius = size * (0.3 + random());
    glow(c, random() * width, random() * height, radius, radius * (0.6 + random()), [
      [0, color],
      [1, "rgba(0,0,0,0)"],
    ]);
  }
}

/** 뿌리는 굵고 끝은 가늘어지는 머리카락 한 가닥. */
function strand(
  c: CanvasRenderingContext2D,
  random: () => number,
  from: [number, number],
  bend: [number, number],
  to: [number, number],
  width: number,
) {
  const shade = 5 + Math.floor(random() ** 3 * 34);
  c.fillStyle = `rgba(${shade},${shade},${shade + 4},${0.7 + random() * 0.3})`;
  const half = width / 2;
  c.beginPath();
  c.moveTo(from[0] - half, from[1]);
  c.quadraticCurveTo(bend[0] - half, bend[1], ...to);
  c.quadraticCurveTo(bend[0] + half, bend[1], from[0] + half, from[1]);
  c.fill();
}

/** 흰 소복을 입은 몸. 발은 어둠 속으로 사라진다. 512×1024가 1m×2m다. */
export const paintBody = () =>
  paint(512, 1024, 21, (c, random) => {
    // 뒤로 늘어진 머리
    for (let i = 0; i < 420; i++) {
      const offset = random() * 2 - 1;
      const x = 256 + offset * 46;
      const out = 256 + offset * 116;
      strand(c, random, [x, 66 + offset * offset * 40], [out, 210], [out + (random() - 0.5) * 70, 420 + random() * 300], 3 + random() * 5);
    }

    // 치마
    const skirt = c.createLinearGradient(0, 400, 0, 1010);
    skirt.addColorStop(0, "#a9aca6");
    skirt.addColorStop(0.5, "#74797a");
    skirt.addColorStop(1, "rgba(40,44,48,0)");
    c.fillStyle = skirt;
    c.beginPath();
    c.moveTo(196, 392);
    c.bezierCurveTo(150, 560, 112, 760, 96, 1000);
    for (let x = 96; x <= 420; x += 27) c.lineTo(x, 960 + random() * 60);
    c.bezierCurveTo(400, 760, 362, 560, 316, 392);
    c.fill();
    for (let i = 0; i < 26; i++) {
      const x = 200 + i * 4.5;
      const end = 104 + i * 12.2;
      const fold = c.createLinearGradient(0, 400, 0, 980);
      fold.addColorStop(0, `rgba(18,20,28,${0.25 + random() * 0.45})`);
      fold.addColorStop(1, "rgba(40,44,52,0)");
      c.strokeStyle = fold;
      c.lineWidth = 2 + random() * 7;
      c.beginPath();
      c.moveTo(x, 400);
      c.quadraticCurveTo((x + end) / 2 + (random() - 0.5) * 16, 660, end, 980);
      c.stroke();
    }

    // 소매와 손
    for (const side of [-1, 1]) {
      const at = (x: number) => 256 + side * x;
      c.fillStyle = "#8e9290";
      c.beginPath();
      c.moveTo(at(52), 196);
      c.bezierCurveTo(at(112), 214, at(126), 330, at(132), 500);
      c.quadraticCurveTo(at(104), 540, at(80), 510);
      c.bezierCurveTo(at(78), 400, at(70), 330, at(44), 270);
      c.fill();
      c.strokeStyle = "rgba(18,20,28,.7)";
      c.lineWidth = 9;
      c.beginPath();
      c.moveTo(at(62), 290);
      c.quadraticCurveTo(at(84), 390, at(84), 506);
      c.stroke();
      c.strokeStyle = "#6b7472";
      c.lineCap = "round";
      for (let finger = 0; finger < 5; finger++) {
        c.lineWidth = 7 - finger * 0.6;
        c.beginPath();
        c.moveTo(at(92 + finger * 7), 508);
        c.quadraticCurveTo(at(88 + finger * 9), 560, at(84 + finger * 9 + random() * 8), 596 + random() * 34);
        c.stroke();
      }
    }

    // 저고리와 고름
    c.fillStyle = "#acafa8";
    c.beginPath();
    c.moveTo(206, 184);
    c.quadraticCurveTo(256, 166, 306, 184);
    c.bezierCurveTo(334, 250, 330, 330, 322, 404);
    c.quadraticCurveTo(256, 424, 190, 404);
    c.bezierCurveTo(182, 330, 178, 250, 206, 184);
    c.fill();
    c.strokeStyle = "#6e7371";
    c.lineWidth = 11;
    c.beginPath();
    c.moveTo(222, 178);
    c.quadraticCurveTo(262, 250, 300, 306);
    c.moveTo(292, 178);
    c.quadraticCurveTo(276, 222, 256, 244);
    c.stroke();
    c.strokeStyle = "#969a95";
    c.lineWidth = 13;
    c.beginPath();
    c.moveTo(284, 296);
    c.quadraticCurveTo(296, 420, 272, 560);
    c.moveTo(280, 298);
    c.quadraticCurveTo(262, 400, 240, 500);
    c.stroke();

    // 옷 주름의 그늘과 오래된 얼룩
    c.globalCompositeOperation = "source-atop";
    for (let i = 0; i < 34; i++) {
      const x = 190 + random() * 132;
      const y = 200 + random() * 200;
      glow(c, x, y, 5 + random() * 12, 40 + random() * 70, [[0, `rgba(16,18,26,${0.15 + random() * 0.3})`], [1, "rgba(16,18,26,0)"]]);
    }
    for (const side of [-1, 1]) {
      glow(c, 256 + side * 140, 380, 74, 330, [[0, "rgba(8,9,14,.85)"], [1, "rgba(8,9,14,0)"]]);
    }
    stain(c, random, 60, 512, 1024, "rgba(38,32,28,.34)", 60);
    // 목에서 흘러 번진 검붉은 얼룩
    for (let i = 0; i < 46; i++) {
      const x = 256 + (random() - 0.5) * 84 * (1 - i / 90);
      const y = 190 + random() ** 1.6 * 230;
      glow(c, x, y, 5 + random() * 15, 14 + random() * 56, [[0, "rgba(38,7,9,.62)"], [0.6, "rgba(38,7,9,.34)"], [1, "rgba(38,7,9,0)"]]);
    }
    for (let i = 0; i < 2600; i++) {
      c.fillStyle = `rgba(${random() < 0.6 ? "14,16,22" : "214,214,204"},${random() * 0.13})`;
      c.fillRect(random() * 512, 160 + random() * 860, 1 + random() * 2, 2 + random() * 5);
    }
    c.globalCompositeOperation = "source-over";
  });

export type Expression = "open" | "drooping" | "closed" | "scream";

/** 얼굴과 앞머리. 512×1024. 눈의 모양만 다른 네 장을 그려 바꿔 끼운다. */
export const paintFace = (expression: Expression) =>
  paint(512, 1024, 7, (c, random) => {
    const scream = expression === "scream";
    const jaw = scream ? 46 : 0;

    const head = new Path2D();
    head.moveTo(256, 76);
    head.bezierCurveTo(378, 76, 414, 190, 396, 312);
    head.bezierCurveTo(390, 400, 356, 470 + jaw, 318, 530 + jaw);
    head.bezierCurveTo(292, 562 + jaw, 220, 562 + jaw, 194, 530 + jaw);
    head.bezierCurveTo(156, 470 + jaw, 122, 400, 116, 312);
    head.bezierCurveTo(98, 190, 134, 76, 256, 76);

    const skin = c.createRadialGradient(256, 280, 30, 256, 310, 290);
    skin.addColorStop(0, "#b7bab2");
    skin.addColorStop(0.45, "#868c8a");
    skin.addColorStop(1, "#1d2126");
    c.fillStyle = skin;
    c.fill(head);

    c.save();
    c.clip(head);
    stain(c, random, 60, 512, 640, "rgba(60,66,74,.22)", 46);
    stain(c, random, 18, 512, 640, "rgba(82,44,52,.2)", 40);

    // 살갗 아래로 비치는 핏줄
    for (let i = 0; i < 26; i++) {
      let x = random() < 0.5 ? 120 + random() * 60 : 332 + random() * 60;
      let y = 120 + random() * 330;
      c.strokeStyle = `rgba(48,52,74,${0.2 + random() * 0.3})`;
      c.lineWidth = 0.8 + random() * 1.8;
      c.beginPath();
      c.moveTo(x, y);
      for (let step = 0; step < 7; step++) {
        x += (256 - x) * 0.08 + (random() - 0.5) * 26;
        y += (random() - 0.4) * 28;
        c.lineTo(x, y);
      }
      c.stroke();
    }

    // 이마 주름과 튀어나온 광대뼈
    for (let i = 0; i < 4; i++) {
      c.strokeStyle = "rgba(26,28,36,.4)";
      c.lineWidth = 2 + random() * 2;
      c.beginPath();
      c.moveTo(200 + random() * 14, 150 + i * 19);
      c.quadraticCurveTo(256, 138 + i * 19 + random() * 10, 300 + random() * 20, 152 + i * 19);
      c.stroke();
    }
    for (const x of [178, 334]) {
      glow(c, x, 352, 40, 22, [[0, "rgba(206,208,198,.42)"], [1, "rgba(206,208,198,0)"]]);
    }

    // 꺼진 볼과 관자놀이
    for (const x of [150, 362]) {
      glow(c, x, 428, 56, 96, [[0, "rgba(9,10,16,.9)"], [1, "rgba(18,20,28,0)"]]);
      glow(c, x, 200, 46, 80, [[0, "rgba(22,24,32,.4)"], [1, "rgba(22,24,32,0)"]]);
    }

    // 코
    glow(c, 257, 345, 13, 62, [[0, "rgba(200,202,192,.5)"], [1, "rgba(200,202,192,0)"]]);
    glow(c, 226, 372, 16, 44, [[0, "rgba(28,30,38,.45)"], [1, "rgba(28,30,38,0)"]]);
    for (const x of [243, 270]) {
      glow(c, x, 396, 8, 6, [[0, "#08080c"], [0.7, "#101018"], [1, "rgba(16,16,24,0)"]]);
    }

    for (const side of [-1, 1]) {
      const x = 256 + side * 66;
      const y = 278;
      // 움푹 꺼진 눈구멍
      glow(c, x, y + 2, 74, 70, [[0, "#050508"], [0.45, "rgba(14,10,16,.96)"], [0.75, "rgba(46,24,32,.6)"], [1, "rgba(46,30,38,0)"]]);
      c.strokeStyle = "rgba(22,22,30,.55)";
      c.lineWidth = 3;
      c.beginPath();
      c.ellipse(x, y + 26, 46, 26, 0, 0.3, Math.PI - 0.3);
      c.stroke();

      const height = { open: 27, drooping: 9, closed: 0, scream: 35 }[expression];
      if (height > 0) {
        c.save();
        c.beginPath();
        c.ellipse(x, y + (expression === "drooping" ? 9 : 0), 33, height, side * 0.06, 0, Math.PI * 2);
        c.clip();
        c.fillStyle = "#e4e4d6";
        c.fillRect(x - 40, y - 40, 80, 80);
        for (let i = 0; i < 22; i++) {
          const angle = random() * Math.PI * 2;
          c.strokeStyle = `rgba(130,26,30,${0.35 + random() * 0.45})`;
          c.lineWidth = 0.8 + random() * 1.2;
          c.beginPath();
          c.moveTo(x + Math.cos(angle) * 34, y + Math.sin(angle) * 34);
          c.quadraticCurveTo(x + Math.cos(angle + 0.3) * 22, y + Math.sin(angle + 0.3) * 22, x + Math.cos(angle) * 13, y + Math.sin(angle) * 13);
          c.stroke();
        }
        const pupil = scream ? 6 : 8;
        glow(c, x - side * 3, y + 2, pupil * 1.9, pupil * 1.9, [[0, "#000"], [0.5, "#050505"], [0.62, "#4e5650"], [1, "rgba(120,126,112,0)"]]);
        glow(c, x, y - 26, 46, 24, [[0, "rgba(0,0,0,.85)"], [1, "rgba(0,0,0,0)"]]);
        c.restore();
      } else {
        // 감은 눈꺼풀
        glow(c, x, y + 1, 38, 27, [[0, "#7d8080"], [0.7, "#5a5c60"], [1, "rgba(50,50,56,0)"]]);
        c.strokeStyle = "#08080c";
        c.lineWidth = 5;
        c.lineCap = "round";
        c.beginPath();
        c.moveTo(x - 35, y + 7);
        c.quadraticCurveTo(x, y + 25, x + 35, y + 7);
        c.stroke();
        c.lineWidth = 1.6;
        for (let i = -4; i <= 4; i++) {
          c.beginPath();
          c.moveTo(x + i * 7, y + 17 - Math.abs(i));
          c.lineTo(x + i * 8.5, y + 28 - Math.abs(i) * 1.5);
          c.stroke();
        }
      }

      // 검은 눈물 자국
      const tear = c.createLinearGradient(0, y + 26, 0, y + 230);
      tear.addColorStop(0, "rgba(6,5,9,.95)");
      tear.addColorStop(1, "rgba(18,8,12,0)");
      for (let i = 0; i < 9; i++) {
        c.fillStyle = tear;
        const left = x - 22 + random() * 44;
        c.beginPath();
        c.ellipse(left, y + 40 + random() * 20 + 60, 1.4 + random() * 3.6, 74 + random() * 52, (random() - 0.5) * 0.05, 0, Math.PI * 2);
        c.fill();
      }
    }

    // 입
    if (scream) {
      glow(c, 256, 494, 62, 96, [[0, "#020203"], [0.8, "#060407"], [0.9, "rgba(28,12,16,.8)"], [1, "rgba(28,16,20,0)"]]);
      c.fillStyle = "#b4ae97";
      for (let i = -4; i <= 4; i++) {
        const drop = 26 - Math.abs(i) * 3 + random() * 8;
        c.beginPath();
        c.moveTo(256 + i * 10 - 4.5, 424 + Math.abs(i) * 4);
        c.lineTo(256 + i * 10 + 4.5, 424 + Math.abs(i) * 4);
        c.lineTo(256 + i * 10 + (random() - 0.5) * 4, 424 + drop);
        c.fill();
      }
      c.strokeStyle = "rgba(150,142,136,.55)";
      for (let i = 0; i < 8; i++) {
        const at = 206 + random() * 100;
        c.lineWidth = 1 + random() * 2.4;
        c.beginPath();
        c.moveTo(at, 420 + random() * 10);
        c.quadraticCurveTo(at + (random() - 0.5) * 20, 500, at + (random() - 0.5) * 24, 578);
        c.stroke();
      }
    } else {
      glow(c, 256, 462, 72, 17, [[0, "rgba(24,8,13,.95)"], [0.6, "rgba(40,16,22,.7)"], [1, "rgba(40,20,26,0)"]]);
      c.strokeStyle = "#070508";
      c.lineWidth = 5;
      c.beginPath();
      c.moveTo(192, 466);
      c.bezierCurveTo(222, 456, 246, 464, 256, 461);
      c.bezierCurveTo(270, 464, 296, 456, 322, 468);

      c.stroke();
      // 귀밑까지 이어진 상처
      c.lineWidth = 2.4;
      c.strokeStyle = "rgba(40,10,16,.85)";
      for (const side of [-1, 1]) {
        c.beginPath();
        c.moveTo(256 + side * 62, 466);
        c.quadraticCurveTo(256 + side * 92, 462, 256 + side * 122, 430);
        c.stroke();
        for (let i = 0; i < 5; i++) {
          const x = 256 + side * (70 + i * 11);
          const y = 465 - i * i * 1.7;
          c.beginPath();
          c.moveTo(x - 4, y - 8);
          c.lineTo(x + 4, y + 8);
          c.stroke();
        }
      }
    }
    c.restore();

    // 얼굴을 덮는 머리카락. 가운데는 눈이 보이게 비워 둔다.
    c.save();
    for (let i = 0; i < 900; i++) {
      const side = random() < 0.5 ? -1 : 1;
      const spread = random();
      const root: [number, number] = [256 + side * random() ** 1.4 * 86, 60 + random() * 34 + Math.abs(spread - 0.5) * 10];
      const middle = 112 + spread * 86;
      const end = 74 + spread * 150 + (random() - 0.5) * 50;
      strand(c, random, root, [256 + side * (middle + 30), 130 + random() * 220], [256 + side * end, 620 + random() ** 0.7 * 390], 3 + random() * 6);
    }
    // 얼굴 위로 흘러내린 몇 가닥
    for (let i = 0; i < 22; i++) {
      const x = 256 + (random() - 0.5) * 210;
      strand(c, random, [256 + (x - 256) * 0.35, 72], [x, 200], [x + (random() - 0.5) * 60, 420 + random() * 330], 1.6 + random() * 3);
    }
    c.restore();
  });

/** 눈빛. 멀리서도 떴는지 감았는지 보이게 한다. */
export const paintGlow = () =>
  paint(128, 128, 1, (c) =>
    glow(c, 64, 64, 64, 64, [
      [0, "rgba(255,255,255,1)"],
      [0.12, "rgba(244,255,214,.95)"],
      [0.3, "rgba(217,255,140,.32)"],
      [1, "rgba(217,255,114,0)"],
    ]),
  );

/** 닳은 마루. 1칸이 1.6m다. */
export const paintFloor = () =>
  paint(512, 512, 31, (c, random) => {
    for (let row = 0; row < 8; row++) {
      const x = row * 64;
      const shade = 52 + random() * 22;
      c.fillStyle = `rgb(${shade + 20},${shade + 2},${shade - 14})`;
      c.fillRect(x, 0, 64, 512);
      for (let i = 0; i < 26; i++) {
        c.strokeStyle = `rgba(${random() < 0.5 ? "14,8,4" : "120,92,66"},${random() * 0.2})`;
        c.lineWidth = 0.6 + random() * 1.8;
        const at = x + random() * 64;
        c.beginPath();
        c.moveTo(at, 0);
        c.bezierCurveTo(at + (random() - 0.5) * 10, 170, at + (random() - 0.5) * 10, 340, at, 512);
        c.stroke();
      }
      c.fillStyle = "rgba(5,3,2,.9)";
      c.fillRect(x, 0, 2.5, 512);
      c.fillRect(x, (row * 197) % 512, 64, 3);
    }
    stain(c, random, 22, 512, 512, "rgba(6,4,4,.4)", 60);
  });

export const paintCeiling = () =>
  paint(512, 512, 41, (c, random) => {
    c.fillStyle = "#5c605c";
    c.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 2600; i++) {
      c.fillStyle = `rgba(20,22,22,${random() * 0.5})`;
      c.fillRect(random() * 512, random() * 512, 2, 2);
    }
    c.fillStyle = "#24272a";
    for (const at of [0, 256]) {
      c.fillRect(at, 0, 4, 512);
      c.fillRect(0, at, 512, 4);
    }
    stain(c, random, 12, 512, 512, "rgba(46,30,16,.5)", 90);
  });

function plaster(c: CanvasRenderingContext2D, random: () => number) {
  c.fillStyle = "#8d9086";
  c.fillRect(0, 0, 1024, 896);
  c.fillStyle = "#3f5750";
  c.fillRect(0, 520, 1024, 376);
  c.fillStyle = "#22312e";
  c.fillRect(0, 514, 1024, 9);
  c.fillStyle = "#231d1a";
  c.fillRect(0, 856, 1024, 40);
  stain(c, random, 40, 1024, 896, "rgba(24,22,20,.3)", 110);
  for (let i = 0; i < 24; i++) {
    const x = random() * 1024;
    const drip = c.createLinearGradient(0, 0, 0, 560);
    drip.addColorStop(0, "rgba(22,20,18,.45)");
    drip.addColorStop(1, "rgba(22,20,18,0)");
    c.fillStyle = drip;
    c.fillRect(x, 0, 2 + random() * 12, 200 + random() * 360);
  }
  // 갈라진 틈
  for (let i = 0; i < 7; i++) {
    let x = random() * 1024;
    let y = random() * 400;
    c.strokeStyle = "rgba(16,16,16,.75)";
    c.lineWidth = 1.6;
    c.beginPath();
    c.moveTo(x, y);
    for (let step = 0; step < 9; step++) {
      x += (random() - 0.5) * 50;
      y += random() * 34;
      c.lineTo(x, y);
    }
    c.stroke();
  }
}

const WINDOW = { x: 190, y: 130, width: 644, height: 356 };

/** 창문이 있는 벽 한 칸. 3.2m×2.8m. */
export const paintWindowWall = () =>
  paint(1024, 896, 51, (c, random) => {
    plaster(c, random);
    const { x, y, width, height } = WINDOW;
    c.fillStyle = "#2b2420";
    c.fillRect(x - 22, y - 22, width + 44, height + 44);
    c.fillStyle = "#0b111e";
    c.fillRect(x, y, width, height);
    c.fillStyle = "#332b26";
    c.fillRect(x + width / 2 - 9, y, 18, height);
    c.fillRect(x, y + height * 0.36, width, 10);
    c.fillStyle = "#463c35";
    c.fillRect(x - 40, y + height + 18, width + 80, 20);
  });

/** 창문에서 스스로 빛나는 부분. 달빛과 나뭇가지. */
export const paintWindowLight = () =>
  paint(1024, 896, 61, (c, random) => {
    c.fillStyle = "#000";
    c.fillRect(0, 0, 1024, 896);
    const { x, y, width, height } = WINDOW;
    c.save();
    c.beginPath();
    c.rect(x, y, width, height);
    c.clip();
    const sky = c.createLinearGradient(0, y, 0, y + height);
    sky.addColorStop(0, "#7d94c4");
    sky.addColorStop(1, "#2a3552");
    c.fillStyle = sky;
    c.fillRect(x, y, width, height);
    const branch = (fromX: number, fromY: number, angle: number, length: number, thick: number) => {
      if (length < 14) return;
      const toX = fromX + Math.cos(angle) * length;
      const toY = fromY + Math.sin(angle) * length;
      c.strokeStyle = "#060910";
      c.lineWidth = thick;
      c.beginPath();
      c.moveTo(fromX, fromY);
      c.lineTo(toX, toY);
      c.stroke();
      branch(toX, toY, angle - 0.25 - random() * 0.5, length * 0.76, thick * 0.66);
      branch(toX, toY, angle + 0.2 + random() * 0.5, length * 0.7, thick * 0.62);
    };
    branch(x + 60, y + height + 20, -1.15, 120, 18);
    branch(x + width - 30, y + height + 30, -2.1, 104, 15);
    c.fillStyle = "#000";
    c.fillRect(x + width / 2 - 9, y, 18, height);
    c.fillRect(x, y + height * 0.36, width, 10);
    c.restore();
  });

/** 교실 문이 있는 벽 한 칸. */
export const paintDoorWall = (label: string) =>
  paint(1024, 896, 71, (c, random) => {
    plaster(c, random);
    c.fillStyle = "#241c17";
    c.fillRect(226, 190, 572, 676);
    for (const x of [242, 516]) {
      c.fillStyle = "#4e3a2b";
      c.fillRect(x, 206, 266, 650);
      c.fillStyle = "#0a0e14";
      c.fillRect(x + 36, 246, 194, 220);
      c.fillStyle = "#4e3a2b";
      c.fillRect(x + 128, 246, 10, 220);
      c.strokeStyle = "rgba(14,9,6,.8)";
      c.lineWidth = 6;
      c.strokeRect(x + 36, 510, 194, 300);
    }
    c.fillStyle = "#17110d";
    c.fillRect(486, 540, 14, 60);
    stain(c, random, 14, 1024, 896, "rgba(8,6,6,.4)", 90);
    // 교실 팻말
    c.fillStyle = "#1c2a26";
    c.fillRect(412, 108, 200, 66);
    c.fillStyle = "#c9ccbe";
    c.font = "800 44px 'Pretendard Variable', sans-serif";
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText(label, 512, 143);
    // 벽보
    for (const [x, y, turn] of [[90, 300, -0.05], [880, 330, 0.07]]) {
      c.save();
      c.translate(x, y);
      c.rotate(turn);
      c.fillStyle = "#a09a83";
      c.fillRect(-52, -70, 104, 140);
      c.fillStyle = "rgba(30,28,26,.6)";
      for (let line = 0; line < 7; line++) c.fillRect(-38, -50 + line * 16, 40 + random() * 34, 4);
      c.restore();
    }
  });

/** 복도 끝. 비상구 표시만 켜져 있다. */
export const paintEndWall = (light: boolean) =>
  paint(1024, 896, 81, (c, random) => {
    if (light) {
      c.fillStyle = "#000";
      c.fillRect(0, 0, 1024, 896);
    } else {
      plaster(c, random);
      c.fillStyle = "#1d2322";
      c.fillRect(300, 220, 424, 676);
      c.fillStyle = "#39443f";
      c.fillRect(318, 238, 190, 640);
      c.fillRect(516, 238, 190, 640);
    }
    c.fillStyle = light ? "#1f8f55" : "#0f3f28";
    c.fillRect(420, 120, 184, 68);
    c.fillStyle = "#e4ffe9";
    c.font = "800 44px 'Pretendard Variable', sans-serif";
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText("비상구", 512, 156);
  });
