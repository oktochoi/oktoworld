import { clock } from "./records";
import type { Result } from "./session";
import { shared } from "@/lib/track";

const FONT = '"Pretendard Variable", "Apple SD Gothic Neo", sans-serif';
const S = 1080;
/** 누를 때만 만드는 결과 카드. 소리 그래프와 숫자만 있고 목소리는 없다. 건넸으면 true. */
export async function saveCard(r: Result, mode: string): Promise<boolean> {
  await Promise.allSettled([700, 900].map((w) => document.fonts.load(`${w} 40px ${FONT}`, `${r.title}${mode}`)));
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = S;
  const c = canvas.getContext("2d");
  if (!c) throw new Error("이미지를 만들 수 없습니다");
  c.fillStyle = "#050708";
  c.fillRect(0, 0, S, S);
  const glow = c.createRadialGradient(800, 330, 20, 800, 330, 520);
  glow.addColorStop(0, "rgba(243,232,204,.34)");
  glow.addColorStop(1, "rgba(243,232,204,0)");
  c.fillStyle = glow;
  c.fillRect(0, 0, S, S);
  // 귀꽃. 꽃잎 세 겹.
  c.save();
  c.translate(800, 330);
  for (const [n, long, wide, fill] of [[7, 250, 92, "#6E322C"], [7, 185, 72, "#8C4338"], [6, 120, 50, "#B0604D"]] as const)
    for (let i = 0; i < n; i++) {
      c.save();
      c.rotate(((i + long / 100) / n) * Math.PI * 2);
      c.fillStyle = fill;
      c.strokeStyle = "#D9A48C";
      c.lineWidth = 4;
      c.beginPath();
      c.moveTo(0, -16);
      c.bezierCurveTo(wide, -long * 0.35, wide, -long * 0.95, 0, -long);
      c.bezierCurveTo(-wide, -long * 0.95, -wide, -long * 0.35, 0, -16);
      c.fill();
      c.stroke();
      c.lineWidth = 2.5;
      c.beginPath();
      c.moveTo(4, -40);
      c.bezierCurveTo(wide * 0.6, -long * 0.45, wide * 0.42, -long * 0.82, -6, -long * 0.84);
      c.stroke();
      c.restore();
    }
  c.fillStyle = "#0B0303";
  c.beginPath();
  c.arc(0, 0, 30, 0, 7);
  c.fill();
  c.restore();
  const text = (value: string, x: number, y: number, size: number, weight: number, fill: string, most = 920) => {
    c.font = `${weight} ${size}px ${FONT}`;
    while (c.measureText(value).width > most && size > 24) c.font = `${weight} ${(size -= 4)}px ${FONT}`;
    c.fillStyle = fill;
    c.fillText(value, x, y);
  };
  text("DON’T SCREAM", 76, 130, 50, 900, "#F3E8CC");
  text(`${mode}${r.mic ? "" : " · 마이크 없이"}`, 76, 186, 34, 700, "#AABBB0");
  text(r.title, 76, 640, 92, 900, "#F3E8CC", 900);
  const lines = [r.kind === "escape" ? (r.won ? `지하 ${r.floor + 2}층 탈출` : `지하 ${r.floor + 2}층에서 붙잡힘`) : r.kind === "survive" ? `라디오 ${r.round}대` : `장면 ${r.round}개`, clock(r.time), ...(r.mic ? [`가장 큰 소리 ${Math.round(r.peak)}`] : [])];
  text(lines.join("   "), 76, 706, 40, 700, "#DCE6DE");
  // 소리 그래프
  const [x0, y0, w, h] = [76, 920, S - 152, 150];
  c.fillStyle = "rgba(170,187,176,.12)";
  c.fillRect(x0, y0 - h, w, h);
  const list = r.mic ? r.trace.mic : r.trace.world;
  c.fillStyle = r.mic ? "#F1BE62" : "#7FA9B8";
  const bars = 116;
  for (let i = 0; i < bars; i++) {
    const v = Math.max(0, ...list.slice(Math.floor((i * list.length) / bars), Math.floor(((i + 1) * list.length) / bars) + 1));
    c.fillRect(x0 + (i * w) / bars, y0 - Math.max(3, (Math.min(100, v) / 100) * h), w / bars - 2.5, Math.max(3, (Math.min(100, v) / 100) * h));
  }
  text("OKTO WORLD", 76, 1010, 32, 900, "#8FA097");
  const blob = await new Promise<Blob>((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error("이미지를 만들 수 없습니다"))), "image/png"));
  const file = new File([blob], "dont-scream.png", { type: "image/png" });
  if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      shared("native");
      return true;
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return false;
    }
  }
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  shared("image_save");
  return true;
}
