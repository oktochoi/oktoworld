import type { Arena } from "./arena";
import { Stage } from "./draw/stage";
import { ALGORITHM, PLAYER, STRATEGY, rgba } from "./palette";

const FONT = '"Pretendard Variable", "Apple SD Gothic Neo", sans-serif';

/** 결과 한 장. 두 발자국이 남은 미로와 실제 기록만 적는다. 저장을 눌렀을 때 이 기기에서 만든다. */
export async function resultCard(arena: Arena, title: string, lines: [string, string][], tall: boolean): Promise<Blob> {
  const width = 1080;
  const height = tall ? 1920 : 1080;
  await Promise.allSettled([500, 700, 800].map((weight) => document.fonts.load(`${weight} 40px ${FONT}`, title)));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const c = canvas.getContext("2d")!;
  c.fillStyle = "#080B14";
  c.fillRect(0, 0, width, height);
  const { level, maze, player, finalTrail, rival } = arena;
  const side = tall ? 1000 : 640;
  const top = tall ? 330 : 190;
  const picture = document.createElement("canvas");
  const stage = new Stage(picture);
  stage.calm = true;
  stage.resize(side, side, 1);
  Object.assign(stage.camera, stage.fit(maze));
  const info = level.rival && (level.rival.kind === "planner" ? ALGORITHM[level.rival.algorithm] : STRATEGY[level.rival.strategy]);
  stage.draw(
    {
      maze,
      known: null,
      seenAt: rival.search ? rival.seenAt : null,
      tint: info?.color ?? PLAYER,
      now: 1e6,
      actors: [],
      paths: [...(info && finalTrail ? [{ points: finalTrail.trail, color: info.color, until: finalTrail.trail.length, shift: 0.13 }] : []), { points: player.trail, color: PLAYER, until: player.trail.length, shift: info ? -0.13 : 0 }],
      goal: true,
      minimap: false,
    },
    0,
  );
  const x = 40;
  c.drawImage(picture, x, top);
  c.textBaseline = "alphabetic";
  c.fillStyle = "#D9FF72";
  c.font = `800 34px ${FONT}`;
  c.fillText("MAZE", 48, 82);
  c.fillStyle = "#FFFFFF";
  c.font = `800 ${tall ? 74 : 60}px ${FONT}`;
  c.fillText(title, 46, tall ? 190 : 154);
  const column = tall ? 48 : 730;
  let y = tall ? top + side + 96 : top + 44;
  lines.forEach(([name, value], i) => {
    const cx = tall ? column + (i % 2) * 500 : column;
    const cy = tall ? y + Math.floor(i / 2) * 140 : y;
    c.fillStyle = "#AEB7D0";
    c.font = `500 30px ${FONT}`;
    c.fillText(name, cx, cy);
    c.fillStyle = "#FFFFFF";
    c.font = `800 50px ${FONT}`;
    c.fillText(value, cx, cy + 56);
    if (!tall) y += 116;
  });
  const legend: [string, string][] = [["나", rgba(PLAYER, 1)], ...(info ? ([[info.name, rgba(info.color, 1)]] as [string, string][]) : [])];
  let lx = 48;
  const ly = tall ? height - 60 : top + side + 72;
  c.font = `700 30px ${FONT}`;
  for (const [name, color] of legend) {
    c.fillStyle = color;
    c.fillRect(lx, ly - 22, 24, 24);
    c.fillStyle = "#FFFFFF";
    c.fillText(name, lx + 36, ly);
    lx += 70 + c.measureText(name).width;
  }
  c.textAlign = "right";
  c.fillStyle = "#AEB7D0";
  c.font = `600 28px ${FONT}`;
  c.fillText("OKTO WORLD", width - 48, ly);
  return new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("no image"))), "image/png"));
}
