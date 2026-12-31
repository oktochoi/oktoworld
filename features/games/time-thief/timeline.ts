import type { Sim } from "@/engines/heist/sim";
import { A, G, HZ } from "@/engines/heist/state";
import { LINES } from "./scene/thief";

export interface Moment {
  tick: number;
  kind: "act" | "echo" | "danger" | "gem" | "split";
}
const COLOR: Record<Moment["kind"], string> = { act: "#F3C66A", echo: "#B79BFF", danger: "#FF5267", gem: "#FF8FB8", split: "#61F5E3" };
/** 줄 위의 자리와 걸음 수를 오간다. 오른쪽 끝이 지금이고, 왼쪽으로 갈수록 옛날이다. */
export const EDGE = 10;
let ratio = 0;

/** 아래 줄. 지난 몇 초의 빠르기, 만진 장치, 들킨 순간, 분신이 사는 동안을 한눈에 보인다. */
export function drawTimeline(canvas: HTMLCanvasElement, sim: Sim, moments: readonly Moment[], back: number, reach: number) {
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  if (!w) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  if (canvas.width !== Math.round(w * dpr) || ratio !== dpr) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ratio = dpr;
  }
  const g = canvas.getContext("2d")!;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, w, h);
  const span = sim.kit.rewind;
  const now = sim.tick;
  const x = (tick: number) => w - EDGE - ((now - tick) / span) * (w - EDGE * 2);
  const [top, base] = [7, h - 9];
  g.fillStyle = "rgba(202,220,255,.09)";
  g.beginPath();
  g.roundRect(EDGE, top, w - EDGE * 2, base - top, 5);
  g.fill();
  // 되감을 수 있는 곳만 밝다.
  const from = x(now - reach);
  const f = g.createLinearGradient(from, 0, w, 0);
  f.addColorStop(0, "rgba(97,245,227,.10)");
  f.addColorStop(1, "rgba(97,245,227,.30)");
  g.fillStyle = f;
  g.beginPath();
  g.roundRect(from, top, Math.max(0, w - EDGE - from), base - top, 5);
  g.fill();
  const first = Math.max(0, now - reach);
  g.beginPath();
  g.moveTo(from, base);
  for (let t = first; t <= now; t += 3) {
    if (!sim.ring.has(t)) continue;
    g.lineTo(x(t), base - Math.min(1, Math.hypot(sim.ring.peek(t, G.vx), sim.ring.peek(t, G.vy)) / 4.4) * (base - top - 5));
  }
  g.lineTo(x(now), base);
  g.fillStyle = "rgba(97,245,227,.42)";
  g.fill();
  for (let i = 0; i < (sim.plan.level.guards?.length ?? 0); i++) {
    const o = sim.guard0 + i * A.size + A.gauge;
    for (let t = first; t <= now; t += 3) {
      const v = sim.ring.has(t) ? sim.ring.peek(t, o) : 0;
      if (v < 0.05) continue;
      g.fillStyle = `rgba(255,82,103,${0.25 + v * 0.65})`;
      g.fillRect(x(t) - 1, top, 3, 3.5);
    }
  }
  sim.cast.forEach((id, i) => {
    const tape = sim.tapes.get(id);
    if (!tape) return;
    const a = Math.max(EDGE, x(tape.start));
    const b = Math.min(w - EDGE, x(tape.start + tape.length));
    if (b <= a) return;
    g.fillStyle = LINES[id % 3];
    g.fillRect(a, h - 6 + i * 2.6 - 2, b - a, 2);
  });
  for (const m of moments) {
    if (m.tick < now - span) continue;
    g.fillStyle = COLOR[m.kind];
    const at = x(m.tick);
    g.beginPath();
    if (m.kind === "split") {
      g.fillRect(at - 0.75, top, 1.5, base - top);
      continue;
    }
    g.moveTo(at, top + 5);
    g.lineTo(at + 3.6, top + 8.6);
    g.lineTo(at, top + 12.2);
    g.lineTo(at - 3.6, top + 8.6);
    g.fill();
  }
  g.fillStyle = "rgba(245,240,230,.35)";
  for (let s = 1; s < span / HZ; s++) g.fillRect(x(now - s * HZ), base - 3, 1, 3);
  const head = x(now - back);
  if (back) {
    g.fillStyle = "rgba(183,155,255,.32)";
    g.fillRect(head, top, x(now) - head, base - top);
  }
  g.fillStyle = back ? "#FFFFFF" : "#F3C66A";
  g.shadowColor = back ? "#61F5E3" : "transparent";
  g.shadowBlur = back ? 10 : 0;
  g.beginPath();
  g.roundRect(head - 2, 2, 4, h - 6, 2);
  g.fill();
  g.beginPath();
  g.arc(head, 5, 4.5, 0, 7);
  g.fill();
  g.shadowBlur = 0;
}
