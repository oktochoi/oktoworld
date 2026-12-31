import { H, W, type Item, type Level } from "../../../../engines/ink/level.ts";
import type { P } from "../../../../engines/ink/geometry.ts";
import { INKS, THICK, type InkId } from "../../../../engines/ink/materials.ts";
import { OCTO, RING, STEP, type Sim, type Thing } from "../../../../engines/ink/sim.ts";
import type { Stroke } from "../../../../engines/ink/stroke.ts";
import type { Mind } from "../mind.ts";
import { drawOcto, SKINS } from "./octo.ts";
import { frameFor, paintScene, paintSky, PALETTES, puff, X, Y, type Frame } from "./paint.ts";
import { Particles } from "./particles.ts";
import * as T from "./things.ts";
import type { Wear } from "./wear.ts";

export interface Look {
  skin: string;
  wear: readonly Wear[];
  /** 먹 잉크의 색. */
  tint?: string;
  pencil: string;
  /** 그릴 때 남는 자취. */
  trail: "none" | "spark" | "heart" | "star";
}
export interface Shot {
  sim: Sim;
  /** 앞 걸음과 지금 걸음 사이의 어디인가. */
  alpha: number;
  dt: number;
  time: number;
  minds: readonly Mind[];
  look: Look;
  drafts: readonly Stroke[];
  pen: { ink: InkId; points: readonly P[]; blocked: boolean; at: P | null } | null;
  /** 시작하기 전이라 아직 물체가 아니다. */
  still: boolean;
  hint: { area?: readonly [number, number, number, number]; path?: readonly P[]; ink?: InkId } | null;
  calm: boolean;
  /** 이어진 그림마다의 무게중심. 시작하기 전에만 보인다. */
  cores?: readonly P[];
  select?: { x: number; y: number; r: number } | null;
}
const canvasOf = (w: number, h: number) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
};
export function createView(canvas: HTMLCanvasElement) {
  const c = canvas.getContext("2d", { alpha: false })!;
  const fx = new Particles();
  let frame: Frame = frameFor(1, 1);
  let dpr = 1;
  let sky: HTMLCanvasElement | null = null;
  let scene: HTMLCanvasElement | null = null;
  let level: Level | null = null;
  let stale = true;
  let shake = 0;
  let bolt: { x: number; y: number; left: number; seed: number } | null = null;
  let warn: { x: number; left: number } | null = null;
  const bulge = new Map<number, number>();
  const kicks = new Map<string, number>();
  const paths = new WeakMap<object, Path2D>();
  const pathOf = (points: readonly P[]) => {
    let p = paths.get(points);
    if (!p) paths.set(points, (p = T.trace(points)));
    return p;
  };
  const bake = () => {
    if (!level || frame.w < 2) return;
    stale = false;
    const [w, h] = [Math.round(frame.w * dpr), Math.round(frame.h * dpr)];
    if (!sky || sky.width !== w || sky.height !== h) {
      sky = canvasOf(w, h);
      scene = canvasOf(w, h);
    }
    const a = sky.getContext("2d", { alpha: false })!;
    a.setTransform(dpr, 0, 0, dpr, 0, 0);
    paintSky(a, frame, level.theme);
    const b = scene!.getContext("2d")!;
    b.setTransform(1, 0, 0, 1, 0, 0);
    b.clearRect(0, 0, w, h);
    b.setTransform(dpr, 0, 0, dpr, 0, 0);
    paintScene(b, frame, level);
  };
  /** 1m를 1로, 물체의 자리와 각도에 맞춘 뒤 그린다. */
  const at = (x: number, y: number, a: number, draw: () => void) => {
    c.save();
    c.translate(X(frame, x), Y(frame, y));
    c.rotate(-a);
    c.scale(frame.s, frame.s);
    draw();
    c.restore();
  };
  const shadow = (x: number, y: number, wide: number, dark = 0.24) => {
    c.fillStyle = `rgba(40,24,60,${dark})`;
    c.beginPath();
    c.ellipse(X(frame, x), Y(frame, y), wide * frame.s, wide * 0.2 * frame.s, 0, 0, Math.PI * 2);
    c.fill();
  };
  /** 물체 바로 아래의 바닥. 그림자가 놓일 자리다. */
  const floor = (sim: Sim, x: number, y: number, self: Thing) => {
    let best = -9;
    sim.world.rayCast({ x, y }, { x, y: y - 3 }, (f, p) => {
      const t = f.getBody().getUserData() as Thing | null;
      if (f.isSensor() || !t || t === self || t.kind === "cage" || t.kind === "drop") return -1;
      best = Math.max(best, p.y);
      return 1;
    });
    return best;
  };
  const speech = (p: { x: number; y: number }) => ({ x: X(frame, p.x), y: Y(frame, p.y) });

  function thing(t: Thing, s: Shot, layer: number) {
    const k = s.alpha;
    const p = t.body.getPosition();
    const [x, y, a] = [t.px + (p.x - t.px) * k, t.py + (p.y - t.py) * k, t.pa + (t.body.getAngle() - t.pa) * k];
    switch (t.kind) {
      case "rock":
      case "ball":
        if (layer !== 2) return;
        {
          const g = floor(s.sim, x, y, t);
          if (y - g < 2.4 && g > -5) shadow(x, g + 0.02, t.r * (1.05 - (y - g - t.r) * 0.28), 0.22);
        }
        at(x, y, a, () => (t.kind === "rock" ? T.rock(c, t.r, t.id, level?.theme === "storm") : T.ball(c, t.r)));
        break;
      case "drop":
        if (layer === 3) at(x, y, 0, () => T.drop(c, t.r, t.body.getLinearVelocity().x, t.body.getLinearVelocity().y));
        break;
      case "hail":
        if (layer === 3) {
          c.globalAlpha = Math.min(1, (240 - (s.sim.tick - t.born)) / 40);
          at(x, y, a, () => T.hail(c, t.r));
          c.globalAlpha = 1;
        }
        break;
      case "crate":
        if (layer === 1) at(x, y, a, () => T.crate(c, t.w, t.h));
        break;
      case "domino":
        if (layer === 1) at(x, y, a, () => T.domino(c, t.w, t.h, t.id));
        break;
      case "plank":
        if (layer !== 1) return;
        at(x, y, a, () => T.plank(c, t.w, t.h, t.id));
        if (t.tag === "pin") at(x, y, a, () => T.pin(c));
        break;
      case "link":
        if (layer !== 1) return;
        at(x, y, a, () => {
          if (t.look !== "rope") return T.plank(c, t.w - 0.03, t.h, t.id);
          // 널이 빠진 자리에는 끊어질 듯한 밧줄만 있다.
          c.strokeStyle = "#8A5A30";
          c.lineCap = "round";
          for (const [dy, w] of [[-0.05, 0.035], [0.05, 0.03]] as const) {
            c.lineWidth = w;
            c.beginPath();
            c.moveTo(-t.w / 2, dy);
            c.quadraticCurveTo(0, dy + 0.06, t.w / 2, dy);
            c.stroke();
          }
        });
        break;
      case "gate":
        if (layer === 1) at(x, y, a, () => T.gate(c, t.w, t.h));
        break;
      case "thorn":
        if (layer === 1) at(x, y, a, () => T.thorn(c, t.w, t.look === "down", s.time));
        break;
      case "bell": {
        const since = t.open < 0 ? Infinity : (s.sim.tick - t.open) * STEP;
        if (layer === 1) at(x, y, 0, () => T.bell(c, since < 3 ? Math.sin(since * 16) * 0.45 * Math.exp(-since * 1.6) : 0, since < 0.7));
        break;
      }
      case "button":
        if (layer === 1) at(x, y, 0, () => T.button(c, t.w, t.open >= 0));
        break;
      case "cage": {
        const since = t.open < 0 ? 0 : (s.sim.tick - t.open) * STEP;
        const lift = since * since * 9;
        if (lift > 14) return;
        if (layer === 0) at(x, y, 0, () => T.cage(c, t.w, t.h, false));
        if (layer === 4) at(x, y + lift, 0, () => T.cage(c, t.w, t.h, true));
        break;
      }
      case "basket":
        if (layer === 0) at(x, y, a, () => T.basket(c, false, RING));
        if (layer === 4) at(x, y, a, () => T.basket(c, true, RING));
        break;
      case "ink":
        if (layer !== 2) return;
        {
          const b = bulge.get(t.id) ?? 0;
          at(x, y, a, () => {
            for (const piece of t.strokes) if (!piece.broken) T.ink(c, piece.ink, piece.points, pathOf(piece.points), piece.ink === "rubber" ? b : b * 0.3, s.time, s.look.tint);
          });
        }
        break;
    }
  }
  function octo(i: number, s: Shot) {
    const o = s.sim.octos[i];
    const m = s.minds[i];
    if (!m) return;
    const p = o.thing.body.getPosition();
    const k = s.alpha;
    const [x, y] = [o.thing.px + (p.x - o.thing.px) * k, o.thing.py + (p.y - o.thing.py) * k];
    const g = floor(s.sim, x, y, o.thing);
    if (g > -5) shadow(x, g + 0.03, Math.max(0.12, 0.5 - (y - g - OCTO) * 0.12), 0.26);
    const pop = m.appear < 1 ? 1 - (1 - m.appear) ** 3 + Math.sin(m.appear * Math.PI) * 0.18 : 1;
    const r = 0.53 * frame.s * pop;
    drawOcto(c, { x: X(frame, x), y: Y(frame, y - OCTO + m.hop) - r * 0.93, r, face: m.face, lookX: m.lookX, lookY: m.lookY, squash: m.squash, lean: m.lean, gait: m.gait, phase: m.phase, float: m.float, time: s.time + i * 1.7, blink: m.blink, sway: m.sway, skin: SKINS[s.look.skin] ?? SKINS.coral, wear: s.look.wear });
  }
  function clouds(s: Shot) {
    const pal = PALETTES[level!.theme];
    const f = frame;
    for (let i = 0; i < 6; i++) {
      const size = f.s * [1.3, 0.8, 1.7, 1, 1.4, 0.7][i];
      const span = f.w + size * 4;
      const x = ((i * 0.37 * span + s.time * f.s * [0.09, 0.05, 0.12, 0.07, 0.1, 0.045][i]) % span) - size * 2;
      c.globalAlpha = [0.95, 0.7, 0.9, 0.75, 0.85, 0.6][i];
      puff(c, x, f.h * [0.13, 0.28, 0.4, 0.2, 0.07, 0.35][i], size, pal.cloud, pal.shade, i + 2);
    }
    c.globalAlpha = 1;
  }
  function wind(s: Shot, item: Extract<Item, { t: "wind" }>) {
    const t = s.sim.tick * STEP;
    const live = t >= item.from && t <= item.to;
    const f = frame;
    const dir = Math.sign(item.push);
    c.lineCap = "round";
    c.strokeStyle = "#fff";
    // 불기 전에는 옅은 점선으로 방향만 알려 준다.
    const n = live ? 11 : 5;
    for (let i = 0; i < n; i++) {
      const speed = live ? 7 + (i % 3) * 2 : 1.4;
      const y = item.y - item.h / 2 + ((i * 0.618 + 0.1) % 1) * item.h;
      const u = ((i * 0.37 + (s.time * speed) / item.w) % 1.3) - 0.15;
      const x = item.x + dir * (u - 0.5) * item.w;
      const long = live ? 1.5 : 0.5;
      c.globalAlpha = (live ? 0.6 : 0.28) * Math.sin(Math.min(1, Math.max(0, u)) * Math.PI);
      c.lineWidth = f.s * (live ? 0.055 : 0.04);
      c.beginPath();
      c.moveTo(X(f, x - dir * long), Y(f, y));
      c.bezierCurveTo(X(f, x - dir * long * 0.4), Y(f, y + 0.16), X(f, x), Y(f, y - 0.1), X(f, x + dir * 0.3), Y(f, y + 0.06));
      if (live && i % 3 === 0) c.arc(X(f, x + dir * 0.3), Y(f, y + 0.24), f.s * 0.18, dir > 0 ? Math.PI / 2 : Math.PI / 2, dir > 0 ? -Math.PI * 0.8 : Math.PI * 1.8, dir > 0);
      c.stroke();
    }
    c.globalAlpha = 1;
  }
  function lightning(x: number, y: number, seed: number, power: number) {
    const f = frame;
    c.lineJoin = "round";
    c.lineCap = "round";
    for (const [w, color, alpha] of [[0.5, "#BFD4FF", 0.35], [0.2, "#FFF7C9", 0.9], [0.09, "#FFFFFF", 1]] as const) {
      c.globalAlpha = alpha * power;
      c.strokeStyle = color;
      c.lineWidth = w * f.s;
      c.beginPath();
      c.moveTo(X(f, x + 0.3), Y(f, H + 1));
      for (let i = 1; i < 8; i++) c.lineTo(X(f, x + Math.sin(i * 12.9 + seed) * 0.38 * (1 - i / 8)), Y(f, H + 1 - ((H + 1 - y) * i) / 8));
      c.lineTo(X(f, x), Y(f, y));
      c.stroke();
    }
    c.globalAlpha = power * 0.35;
    c.fillStyle = "#EAF0FF";
    c.fillRect(0, 0, f.w, f.h);
    c.globalAlpha = 1;
  }
  function pencil(p: P, id: string, down: boolean, time: number) {
    const [a, b] = ({ classic: ["#FFCA45", "#E59A28"], mint: ["#7FDCC2", "#4DB59F"], rose: ["#FF9FB2", "#E4687A"], night: ["#4B4FA8", "#2B2F6A"], candy: ["#FF8C92", "#FFFFFF"], feather: ["#FFFFFF", "#CFE4FF"] } as Record<string, [string, string]>)[id] ?? ["#FFCA45", "#E59A28"];
    at(p[0], p[1], 0, () => {
      c.rotate(0.62 + (down ? Math.sin(time * 38) * 0.03 : 0));
      const line = "#263553";
      c.lineJoin = "round";
      c.lineWidth = 0.035;
      c.strokeStyle = line;
      const quad = (y0: number, y1: number, w0: number, w1: number, fill: string) => {
        c.beginPath();
        c.moveTo(-w0, y0);
        c.lineTo(w0, y0);
        c.lineTo(w1, y1);
        c.lineTo(-w1, y1);
        c.closePath();
        c.fillStyle = fill;
        c.fill();
        c.stroke();
      };
      if (id === "feather") {
        c.beginPath();
        c.moveTo(0, 0);
        c.quadraticCurveTo(-0.34, -0.7, -0.02, -1.5);
        c.quadraticCurveTo(0.34, -0.7, 0, 0);
        c.fillStyle = a;
        c.fill();
        c.stroke();
        c.beginPath();
        c.moveTo(0, 0);
        c.lineTo(-0.01, -1.3);
        c.stroke();
        return;
      }
      quad(0, -0.26, 0.012, 0.1, "#F6DDB5");
      quad(-0.26, -1.05, 0.1, 0.1, a);
      c.fillStyle = b;
      c.fillRect(0.02, -1.03, 0.065, 0.75);
      quad(-1.05, -1.17, 0.105, 0.105, "#C9CEDC");
      c.beginPath();
      c.roundRect(-0.1, -1.36, 0.2, 0.19, 0.07);
      c.fillStyle = "#FF8C92";
      c.fill();
      c.stroke();
      c.beginPath();
      c.arc(0, -0.015, 0.032, 0, 7);
      c.fillStyle = line;
      c.fill();
    });
  }
  function drawing(s: Shot) {
    const f = frame;
    if (s.hint?.area) {
      const [x, y, w, h] = s.hint.area;
      c.save();
      c.globalAlpha = 0.5 + Math.sin(s.time * 4) * 0.2;
      c.fillStyle = "rgba(255,202,69,.28)";
      c.strokeStyle = "#FFCA45";
      c.lineWidth = f.s * 0.06;
      c.setLineDash([f.s * 0.2, f.s * 0.16]);
      c.beginPath();
      c.roundRect(X(f, x), Y(f, y + h), w * f.s, h * f.s, f.s * 0.3);
      c.fill();
      c.stroke();
      c.restore();
    }
    if (s.hint?.path) {
      c.save();
      c.setLineDash([f.s * 0.14, f.s * 0.16]);
      c.lineDashOffset = -s.time * f.s * 0.5;
      c.lineCap = "round";
      c.strokeStyle = "rgba(41,70,232,.75)";
      c.lineWidth = f.s * 0.11;
      c.beginPath();
      s.hint.path.forEach(([x, y]) => c.lineTo(X(f, x), Y(f, y)));
      c.stroke();
      c.restore();
    }
    for (const d of s.drafts)
      at(0, 0, 0, () => {
        T.ink(c, d.ink, d.points, pathOf(d.points), 0, s.time, s.look.tint);
      });
    for (const [x, y] of s.cores ?? []) {
      const r = Math.max(4.5, f.s * 0.12);
      const [px, py] = [X(f, x), Y(f, y)];
      c.beginPath();
      c.arc(px, py, r, 0, 7);
      c.fillStyle = "#FFF8E9";
      c.fill();
      c.fillStyle = "#EF5366";
      for (const q of [0, Math.PI]) {
        c.beginPath();
        c.moveTo(px, py);
        c.arc(px, py, r, q, q + Math.PI / 2);
        c.fill();
      }
      c.strokeStyle = "#263553";
      c.lineWidth = 1.5;
      c.beginPath();
      c.arc(px, py, r, 0, 7);
      c.stroke();
    }
    if (s.pen) {
      const { points, ink } = s.pen;
      if (points.length > 1)
        at(0, 0, 0, () => {
          const path = T.trace(points);
          c.globalAlpha = 0.9;
          T.ink(c, ink, points, path, 0, s.time, s.look.tint);
          c.globalAlpha = 1;
        });
      if (s.pen.at) {
        if (s.pen.blocked) {
          c.strokeStyle = "#EF5366";
          c.lineWidth = f.s * 0.07;
          c.lineCap = "round";
          const [x, y, r] = [X(f, s.pen.at[0]), Y(f, s.pen.at[1]), f.s * 0.24];
          c.beginPath();
          c.arc(x, y, r, 0, 7);
          c.moveTo(x - r * 0.7, y - r * 0.7);
          c.lineTo(x + r * 0.7, y + r * 0.7);
          c.stroke();
        }
        pencil(s.pen.at, s.look.pencil, !s.pen.blocked && points.length > 0, s.time);
      }
    }
  }
  /** 그릴 수 없는 곳. 펜을 대고 있는 동안 빗금으로 드러난다. */
  function forbidden(s: Shot) {
    const f = frame;
    c.save();
    c.beginPath();
    for (const o of s.sim.octos) {
      const p = o.thing.body.getPosition();
      c.moveTo(X(f, p.x) + (OCTO + 0.24) * f.s, Y(f, p.y));
      c.arc(X(f, p.x), Y(f, p.y), (OCTO + 0.24) * f.s, 0, 7);
    }
    for (const i of level!.items) {
      if (i.t === "cloud" && i.w >= 0) {
        const w = Math.max(0.9, i.w / 2 + 0.5);
        c.moveTo(X(f, i.x - w), Y(f, i.y + 0.9));
        c.roundRect(X(f, i.x - w), Y(f, i.y + 0.9), w * 2 * f.s, 1.4 * f.s, f.s * 0.3);
      }
      if (i.t === "cannon") {
        c.moveTo(X(f, i.x) + 0.85 * f.s, Y(f, i.y));
        c.arc(X(f, i.x), Y(f, i.y), 0.85 * f.s, 0, 7);
      }
    }
    c.fillStyle = "rgba(239,83,102,.16)";
    c.fill();
    c.strokeStyle = "rgba(239,83,102,.75)";
    c.lineWidth = Math.max(1.5, f.s * 0.03);
    c.setLineDash([f.s * 0.12, f.s * 0.1]);
    c.stroke();
    // 종이의 가장자리
    c.strokeStyle = "rgba(38,53,83,.28)";
    c.beginPath();
    c.roundRect(X(f, 0.06), Y(f, H - 0.06), (W - 0.12) * f.s, (H - 0.12) * f.s, f.s * 0.25);
    c.stroke();
    c.restore();
  }
  function foreground(s: Shot) {
    const f = frame;
    const pal = PALETTES[level!.theme];
    if (level!.theme === "sky") return;
    c.lineCap = "round";
    for (const side of [0, 1])
      for (let i = 0; i < 9; i++) {
        const x = side ? f.w - i * f.s * 0.17 + 4 : i * f.s * 0.17 - 4;
        const h = f.s * (0.95 - i * 0.085);
        const bend = Math.sin(s.time * 1.3 + i * 0.6 + side) * f.s * 0.08 + (side ? -1 : 1) * f.s * 0.14;
        c.strokeStyle = i % 2 ? pal.grassDark : pal.grass;
        c.globalAlpha = 0.92;
        c.lineWidth = f.s * 0.1;
        c.beginPath();
        c.moveTo(x, f.h + 6);
        c.quadraticCurveTo(x + bend * 0.2, f.h - h * 0.6, x + bend, f.h - h);
        c.stroke();
      }
    c.globalAlpha = 1;
  }

  return {
    canvas,
    fx,
    get frame() {
      return frame;
    },
    /** over부터 right까지는 화면의 조작부가 가리는 폭이다. */
    resize(w: number, h: number, ratio: number, over = 0, under = 0, left = 0, right = 0) {
      dpr = ratio;
      canvas.width = Math.round(w * ratio);
      canvas.height = Math.round(h * ratio);
      frame = frameFor(w, h, over, under, left, right);
      canvas.dataset.frame = JSON.stringify({ s: frame.s, ox: frame.ox, oy: frame.oy });
      stale = true;
    },
    setLevel(next: Level) {
      level = next;
      stale = true;
      bolt = warn = null;
      bulge.clear();
      fx.clear();
    },
    /** 땅은 그대로 두고 물체만 바꾼다. 만들기에서 끌어 옮길 때 쓴다. */
    swap(next: Level) {
      level = next;
    },
    toWorld: (px: number, py: number): P => [(px - frame.ox) / frame.s, (frame.oy - py) / frame.s],
    speech,
    shake(power: number) {
      shake = Math.min(0.22, Math.max(shake, power));
    },
    bulge: (id: number, power: number) => void bulge.set(id, power),
    kick: (x: number, y: number) => void kicks.set(`${x},${y}`, 1),
    strike(x: number, y: number) {
      bolt = { x, y, left: 0.34, seed: x * 7 + y };
      warn = null;
    },
    warn(x: number) {
      warn = { x, left: 100 * STEP };
    },
    draw(s: Shot) {
      if (stale) bake();
      if (!sky || !scene || !level) return;
      const f = frame;
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.drawImage(sky, 0, 0);
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      clouds(s);
      const jolt = s.calm ? 0 : shake;
      shake = Math.max(0, shake - s.dt * 0.7);
      c.translate(Math.sin(s.time * 71) * jolt * f.s, Math.cos(s.time * 57) * jolt * f.s * 0.7);
      c.drawImage(scene, 0, 0, f.w, f.h);
      for (const [id, v] of bulge) {
        const n = v - s.dt * 3;
        if (n <= 0) bulge.delete(id);
        else bulge.set(id, n);
      }
      for (const n of s.sim.nests) at(n.x, n.y, 0, () => T.nest(c, s.time, s.sim.octos.some((o) => o.home)));
      for (const t of s.sim.things) thing(t, s, 0);
      for (const t of s.sim.things) thing(t, s, 1);
      if (s.still && s.pen) forbidden(s);
      for (const t of s.sim.things) thing(t, s, 2);
      s.sim.octos.forEach((_, i) => octo(i, s));
      for (const t of s.sim.things) thing(t, s, 4);
      for (const t of s.sim.things) thing(t, s, 3);
      for (const p of s.sim.pickups) if (!p.taken) at(p.x, p.y + Math.sin(s.time * 2 + p.x) * 0.05, 0, () => (p.t === "star" ? T.goldStar(c, s.time) : T.pearl(c, s.time)));
      const now = s.sim.tick * STEP;
      for (const i of level.items) {
        if (i.t === "cloud" && i.w >= 0) at(i.x, i.y + 0.25, 0, () => T.raincloud(c, i.w, i.fall, s.time, now > i.from - 0.4 && now < i.to && s.sim.tick > 0, Math.max(-1, Math.min(1, (s.sim.octos[0].thing.body.getPosition().x - i.x) * 0.3)), level?.id === "15"));
        if (i.t === "cannon") {
          const key = `${i.x},${i.y}`;
          const k = kicks.get(key) ?? 0;
          kicks.set(key, Math.max(0, k - s.dt * 4));
          at(i.x, i.y, 0, () => T.cannon(c, i.a, k));
        }
        if (i.t === "rock" && i.at && now < i.at && s.sim.tick >= 0) {
          // 나중에 올 바위는 있을 자리에서 흔들리며 기다린다.
          const near = Math.max(0, 1 - (i.at - now) / 1.5);
          at(i.x + Math.sin(s.time * 40) * 0.03 * near, i.y, 0, () => T.rock(c, i.r, 3, level?.theme === "storm"));
        }
      }
      if (Number.isFinite(s.sim.sea)) T.sea(c, -8, Y(f, s.sim.sea), f.w + 16, f.h - Y(f, s.sim.sea) + 12, f.s, s.time, level.theme === "storm");
      for (const w of s.sim.winds) wind(s, w);
      drawing(s);
      fx.draw(c, f, s.dt);
      if (warn) {
        warn.left -= s.dt;
        const k = 0.5 + Math.sin(s.time * 26) * 0.5;
        const g = c.createLinearGradient(0, 0, 0, Y(f, 1));
        g.addColorStop(0, "rgba(255,240,150,.75)");
        g.addColorStop(1, "rgba(255,240,150,.12)");
        c.globalAlpha = 0.35 + k * 0.4;
        c.fillStyle = g;
        c.fillRect(X(f, warn.x - 0.34), 0, 0.68 * f.s, f.h);
        c.globalAlpha = 1;
        if (warn.left <= -0.2) warn = null;
      }
      if (bolt) {
        lightning(bolt.x, bolt.y, bolt.seed, s.calm ? Math.min(0.5, bolt.left / 0.34) : bolt.left / 0.34);
        bolt.left -= s.dt;
        if (bolt.left <= 0) bolt = null;
      }
      foreground(s);
      if (s.select) {
        c.strokeStyle = "#2946E8";
        c.lineWidth = 2.5;
        c.setLineDash([7, 5]);
        c.beginPath();
        c.arc(X(f, s.select.x), Y(f, s.select.y), s.select.r * f.s, 0, 7);
        c.stroke();
        c.setLineDash([]);
      }
      c.setTransform(1, 0, 0, 1, 0, 0);
    },
  };
}
export type View = ReturnType<typeof createView>;
export { INKS, THICK };
