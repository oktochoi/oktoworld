import { shared } from "@/lib/track";
const FONT = '"Pretendard Variable", "Apple SD Gothic Neo", sans-serif';
const SIZE = 1080;

/** 누를 때만 만든다. 글자와 도형만 있고 영상이나 관절은 들어가지 않는다. 건넸으면 true. */
export async function shareCard({ title, score, lines, mode }: { title: string; score: number; lines: string[]; mode: string }): Promise<boolean> {
  await Promise.allSettled([700, 900].map((w) => document.fonts.load(`${w} 40px ${FONT}`, `${title}${mode}${lines.join("")}`)));
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SIZE;
  const c = canvas.getContext("2d");
  if (!c) throw new Error("이미지를 만들 수 없습니다");
  c.fillStyle = "#070B14";
  c.fillRect(0, 0, SIZE, SIZE);
  const beam = (ax: number, ay: number, bx: number, by: number, color: string) => {
    c.lineCap = "round";
    c.globalCompositeOperation = "lighter";
    for (const [width, alpha] of [[130, 0.05], [80, 0.09], [44, 0.2], [24, 0.6]]) {
      c.globalAlpha = alpha;
      c.strokeStyle = color;
      c.lineWidth = width;
      c.beginPath();
      c.moveTo(ax, ay);
      c.lineTo(bx, by);
      c.stroke();
    }
    c.globalAlpha = 1;
    c.globalCompositeOperation = "source-over";
    c.strokeStyle = "#fff";
    c.lineWidth = 9;
    c.beginPath();
    c.moveTo(ax, ay);
    c.lineTo(bx, by);
    c.stroke();
  };
  beam(620, -40, 1130, 520, "#FF2548");
  beam(1130, 130, 700, 760, "#FF2548");
  beam(860, -40, 940, 900, "#36D8FF");
  const fade = c.createLinearGradient(0, 0, SIZE, 0);
  fade.addColorStop(0.45, "rgba(7,11,20,.96)");
  fade.addColorStop(1, "rgba(7,11,20,0)");
  c.fillStyle = fade;
  c.fillRect(0, 0, SIZE, SIZE);
  const text = (value: string, y: number, size: number, weight: number, fill: string, most = 920) => {
    c.font = `${weight} ${size}px ${FONT}`;
    while (c.measureText(value).width > most && size > 24) c.font = `${weight} ${(size -= 4)}px ${FONT}`;
    c.fillStyle = fill;
    c.fillText(value, 80, y);
  };
  text("LASER ESCAPE", 140, 46, 900, "#FFFFFF");
  text(mode, 196, 34, 700, "#B5C0D8");
  text(title, 490, 78, 900, "#D9FF72");
  text(Math.round(score).toLocaleString(), 660, 168, 900, "#FFFFFF");
  lines.forEach((line, i) => text(line, 756 + i * 58, 40, 700, "#DCE4F5"));
  text("OKTO WORLD", 1010, 32, 900, "#8FA0C2");
  const blob = await new Promise<Blob>((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error("이미지를 만들 수 없습니다"))), "image/png"));
  const file = new File([blob], "laser-escape.png", { type: "image/png" });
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
