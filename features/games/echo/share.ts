import { download, shareFile } from "@/features/lab/gravity/share";
import { ARENA, MODES, type Mode } from "../../../engines/echo/rules.ts";
import { C, FONT, echoColor, rgba } from "./draw/palette.ts";
import { Puppet, drawEcho, drawPlayer } from "./draw/jelly.ts";
import type { Result } from "./session";

/** 규칙이나 난수가 바뀌면 올린다. 번호가 다르면 같은 배치라고 말할 수 없다. */
export const VERSION = 1;
export interface Challenge {
  mode: Mode;
  seed: number;
  score: number;
}
export function readChallenge(search: string): Challenge | "old" | null {
  const query = new URLSearchParams(search);
  if (!query.has("seed")) return null;
  const mode = MODES.find((id) => id === query.get("mode"));
  const seed = Number(query.get("seed"));
  const score = Number(query.get("score") ?? 0);
  if (!mode || mode === "daily" || !Number.isInteger(seed) || seed < 0 || seed >= 2 ** 32 || !Number.isInteger(score) || score < 0 || score > 1e9) return null;
  return Number(query.get("v")) === VERSION ? { mode, seed, score } : "old";
}
export const challengeUrl = (origin: string, { mode, seed, score }: Challenge) => `${origin}/games/echo?v=${VERSION}&mode=${mode}&seed=${seed}&score=${score}`;

/** 실제로 걸은 길을 10초마다 분신의 색으로 바꿔 그린다. */
export async function card(result: Result, tall: boolean) {
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = tall ? 1920 : 1080;
  const ctx = canvas.getContext("2d")!;
  await Promise.allSettled([600, 800].map((weight) => document.fonts.load(`${weight} 40px ${FONT}`, "메아리")));
  const { world, route } = result;
  const { width, height } = canvas;
  ctx.fillStyle = C.back;
  ctx.fillRect(0, 0, width, height);
  const glow = ctx.createRadialGradient(540, height * 0.45, 60, 540, height * 0.45, height * 0.6);
  glow.addColorStop(0, "#2A3260");
  glow.addColorStop(1, C.back);
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);
  const text = (value: string, x: number, y: number, size: number, weight: number, fill: string, align: CanvasTextAlign = "left") => {
    ctx.font = `${weight} ${size}px ${FONT}`;
    ctx.textAlign = align;
    ctx.fillStyle = fill;
    ctx.fillText(value, x, y);
  };
  const logo = (x: number, y: number, size: number) => {
    for (let i = 4; i > 0; i--) text("ECHO", x + i * size * 0.055, y + i * size * 0.035, size, 900, rgba(echoColor(5 - i), 0.55));
    text("ECHO", x, y, size, 900, "#fff");
  };
  logo(70, tall ? 220 : 150, tall ? 170 : 104);
  const room = tall ? { x: 70, y: 300, w: 940, h: 900 } : { x: 70, y: 200, w: 560, h: 660 };
  const arena = ARENA[world.shape];
  const k = Math.min(room.w / arena.width, room.h / arena.height);
  ctx.save();
  ctx.translate(room.x + (tall ? (room.w - arena.width * k) / 2 : 0), room.y + (room.h - arena.height * k) / 2);
  ctx.scale(k, k);
  ctx.beginPath();
  ctx.roundRect(0, 0, arena.width, arena.height, 38);
  ctx.fillStyle = C.floor;
  ctx.fill();
  ctx.strokeStyle = "#3C4677";
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.lineJoin = ctx.lineCap = "round";
  const each = world.rules.loop / 3;
  for (let part = 0; part * each * 2 < route.length; part++) {
    ctx.strokeStyle = rgba(echoColor(part + 1), 0.8);
    ctx.lineWidth = 5;
    ctx.beginPath();
    for (let i = part * each; i <= (part + 1) * each && i * 2 < route.length; i++) ctx.lineTo(route[i * 2], route[i * 2 + 1]);
    ctx.stroke();
  }
  const { death } = world;
  if (death?.echo) drawEcho(ctx, new Puppet(), { x: death.echo.x, y: death.echo.y, time: 1, color: echoColor(death.echo.id), soft: 0, tell: false, scale: 1.7 });
  drawPlayer(ctx, new Puppet(), { x: world.x, y: world.y, time: 1, mood: "ouch", scale: 1.7 });
  ctx.restore();
  const facts: [string, string][] = [["점수", world.score.toLocaleString("ko-KR")], ["버틴 시간", `${world.time.toFixed(1)}초`], ["분신", `${world.stats.echoes}명`]];
  if (tall) {
    facts.forEach(([name, value], i) => {
      text(name, 70 + i * 330, 1300, 34, 600, "#AEB9DD");
      text(value, 70 + i * 330, 1375, i ? 62 : 68, 800, i ? "#fff" : C.player);
    });
    text(result.title.name, 70, 1540, 78, 800, "#fff");
    text(result.blame, 70, 1615, 40, 600, "#FFD0DA");
  } else {
    facts.forEach(([name, value], i) => {
      text(name, 680, 290 + i * 150, 30, 600, "#AEB9DD");
      text(value, 680, 356 + i * 150, 62, 800, i ? "#fff" : C.player);
    });
    text(result.title.name, 680, 760, result.title.name.length > 9 ? 40 : 46, 800, "#fff");
    text(result.blame, 70, 940, 40, 600, "#FFD0DA");
  }
  text("OKTO WORLD", 70, height - (tall ? 110 : 60), 34, 800, "#fff");
  text("oktoworld.com/games/echo", width - 70, height - (tall ? 110 : 60), 34, 600, "#AEB9DD", "right");
  return new Promise<Blob>((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("이미지 생성 실패"))), "image/png"));
}
export { download, shareFile };
