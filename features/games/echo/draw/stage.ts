import type { Echo } from "../../../../engines/echo/recording.ts";
import { sample } from "../../../../engines/echo/recording.ts";
import { BODY, DASH, PILLAR, SQUEEZE, ZONE, seconds } from "../../../../engines/echo/rules.ts";
import { upcoming, type World } from "../../../../engines/echo/world.ts";
import { Puppet, drawEcho, drawPlayer, type Mood } from "./jelly.ts";
import { C, FONT, PLAYER, echoColor, rgba } from "./palette.ts";
import { Sparks } from "./sparks.ts";
import { drawGem, drawItem, drawPillar, drawZone } from "./things.ts";

export interface EchoView {
  echo: Echo;
  phase: number;
  soft: number;
}
/** 한 장면에 그릴 것. 플레이와 다시 보기가 같은 그림을 쓴다. */
export interface View {
  world: World;
  x: number;
  y: number;
  vx: number;
  vy: number;
  mood: Mood;
  hidden: boolean;
  echoes: EchoView[];
  /** 앞으로 갈 길의 점선. */
  hints: boolean;
  /** 잡은 분신과 그 순간까지의 길을 함께 보여 준다. */
  replay: { marked: Echo | null; path: Float32Array; count: number; focus: number; x: number; y: number } | null;
  /** 시작 화면 뒤에서 흐리게 도는 시범. */
  dim: number;
}
export interface Feel {
  shake: boolean;
  calm: boolean;
}

const TRAIL = 16;
const spot = { x: 0, y: 0 };
const spotB = { x: 0, y: 0 };

export class Stage {
  readonly sparks = new Sparks();
  feel: Feel = { shake: true, calm: false };
  /** 위쪽 정보판이 차지하는 높이. */
  inset = { top: 66, side: 12, bottom: 12 };
  private readonly ctx: CanvasRenderingContext2D;
  private readonly canvas: HTMLCanvasElement;
  private floor: HTMLCanvasElement | null = null;
  private floorKey = "";
  private width = 1;
  private height = 1;
  private dpr = 1;
  private scale = 1;
  private left = 0;
  private top = 0;
  private time = 0;
  private shake = 0;
  private punch = 0;
  private readonly me = new Puppet();
  private readonly puppets = new Map<number, Puppet>();
  private readonly trail = new Float32Array(TRAIL * 3);
  private trailAt = 0;
  private trailWait = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d", { alpha: false })!;
  }

  resize(width: number, height: number) {
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.width = width;
    this.height = height;
    this.canvas.width = Math.round(width * this.dpr);
    this.canvas.height = Math.round(height * this.dpr);
    this.floorKey = "";
  }
  kick(amount: number) {
    if (this.feel.shake && !this.feel.calm) this.shake = Math.max(this.shake, amount);
  }
  zoomPunch(amount: number) {
    if (!this.feel.calm) this.punch = Math.max(this.punch, amount);
  }
  clear() {
    this.sparks.clear();
    this.puppets.clear();
    this.trail.fill(0);
    this.shake = this.punch = 0;
  }

  private place(world: World) {
    const { top, side, bottom } = this.inset;
    this.scale = Math.min((this.width - side * 2) / world.width, (this.height - top - bottom) / world.height);
    this.left = (this.width - world.width * this.scale) / 2;
    this.top = top + (this.height - top - bottom - world.height * this.scale) / 2;
  }

  /** 움직이지 않는 바닥은 한 번만 그려 두고 붙인다. */
  private paintFloor(world: World) {
    const key = `${this.width}:${this.height}:${this.dpr}:${world.shape}:${this.inset.top}`;
    if (key === this.floorKey && this.floor) return this.floor;
    this.floorKey = key;
    const layer = (this.floor ??= document.createElement("canvas"));
    layer.width = this.canvas.width;
    layer.height = this.canvas.height;
    const ctx = layer.getContext("2d", { alpha: false })!;
    ctx.scale(this.dpr, this.dpr);
    ctx.fillStyle = C.back;
    ctx.fillRect(0, 0, this.width, this.height);
    ctx.translate(this.left, this.top);
    ctx.scale(this.scale, this.scale);
    const { width, height } = world;
    const cx = width / 2;
    const cy = height / 2;
    // 밖으로 번져 나가는 메아리.
    for (let i = 1; i < 12; i++) {
      ctx.strokeStyle = `rgba(110,126,200,${0.1 - i * 0.007})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-i * 26, -i * 26, width + i * 52, height + i * 52, 40 + i * 26);
      ctx.stroke();
    }
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.beginPath();
    ctx.roundRect(-2, 10, width + 4, height + 4, 42);
    ctx.fill();
    const face = ctx.createRadialGradient(cx, cy, 40, cx, cy, Math.max(width, height) * 0.62);
    face.addColorStop(0, "#232A4F");
    face.addColorStop(0.6, C.floor);
    face.addColorStop(1, "#141932");
    ctx.fillStyle = face;
    ctx.beginPath();
    ctx.roundRect(0, 0, width, height, 38);
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = C.grid;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    const cell = 52;
    for (let x = (cx % cell) + cell; x < width; x += cell) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
    }
    for (let y = (cy % cell) + cell; y < height; y += cell) {
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
    }
    ctx.globalAlpha = 0.55;
    ctx.stroke();
    ctx.globalAlpha = 1;
    for (const [i, r] of [70, 140, 220, 310].entries()) {
      ctx.strokeStyle = `rgba(140,156,242,${0.2 - i * 0.04})`;
      ctx.lineWidth = 3;
      ctx.setLineDash(i % 2 ? [4, 14] : []);
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    // 위쪽 모서리에서 들어오는 옅은 빛.
    const sheen = ctx.createLinearGradient(0, 0, 0, 150);
    sheen.addColorStop(0, "rgba(180,196,255,0.1)");
    sheen.addColorStop(1, "rgba(180,196,255,0)");
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, width, 150);
    ctx.restore();
    ctx.strokeStyle = "#343D68";
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.roundRect(0, 0, width, height, 38);
    ctx.stroke();
    return layer;
  }

  draw(view: View, dt: number) {
    const { ctx } = this;
    const { world } = view;
    this.time += dt;
    const { time } = this;
    this.place(world);
    const floor = this.paintFloor(world);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.shake = Math.max(0, this.shake - dt * 26);
    this.punch = Math.max(0, this.punch - dt * 0.16);
    const jolt = this.shake * this.dpr;
    const sx = jolt ? (Math.random() - 0.5) * jolt : 0;
    const sy = jolt ? (Math.random() - 0.5) * jolt : 0;
    const zoom = 1 + this.punch + (view.replay ? view.replay.focus * 0.9 : 0);
    const fx = view.replay ? view.replay.x : view.x;
    const fy = view.replay ? view.replay.y : view.y;
    const cx = (this.left + fx * this.scale) * this.dpr;
    const cy = (this.top + fy * this.scale) * this.dpr;
    if (zoom > 1 || jolt) {
      ctx.fillStyle = C.back;
      ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    }
    ctx.setTransform(zoom, 0, 0, zoom, cx - cx * zoom + sx, cy - cy * zoom + sy);
    ctx.drawImage(floor, 0, 0);
    const k = this.scale * this.dpr;
    ctx.transform(k, 0, 0, k, this.left * this.dpr, this.top * this.dpr);

    this.border(world);
    for (const { x, y, r, warn, live } of world.zones) drawZone(ctx, x, y, r, warn, live, ZONE.warn, time);
    this.sparks.update(dt);
    this.sparks.drawBelow(ctx);
    if (view.replay) this.route(view.replay);
    this.squeeze(world);
    for (const { x, y, warn } of world.pillars) drawPillar(ctx, x, y, PILLAR, warn);
    if (!view.replay) {
      for (const gem of world.gems) drawGem(ctx, gem.kind, gem.x, gem.y, time, gem.age, gem.left);
      if (world.item) drawItem(ctx, world.item.kind, world.item.x, world.item.y, time, world.item.age, world.item.left, FONT);
    }
    this.foretell(world, view);
    this.drawEchoes(view, dt);
    if (!view.hidden) this.drawMe(view, dt);
    this.sparks.drawAbove(ctx);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (view.dim > 0) {
      ctx.fillStyle = `rgba(16,19,38,${view.dim})`;
      ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    }
    if (world.effects.slow > 0 && !view.replay) this.tint("rgba(110,200,255,", Math.min(1, world.effects.slow / 30) * 0.2);
    else if (world.effects.ghost > 0 && !view.replay) this.tint("rgba(190,160,255,", Math.min(1, world.effects.ghost / 30) * 0.22);
  }
  private tint(color: string, alpha: number) {
    const { ctx } = this;
    const { width, height } = this.canvas;
    const g = ctx.createRadialGradient(width / 2, height / 2, Math.min(width, height) * 0.35, width / 2, height / 2, Math.max(width, height) * 0.7);
    g.addColorStop(0, `${color}0)`);
    g.addColorStop(1, `${color}${alpha})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, width, height);
  }

  /** 테두리가 곧 시계다. 한 바퀴를 다 돌면 새 분신이 나온다. */
  private border(world: World) {
    const { ctx } = this;
    const { width: w, height: h } = world;
    const r = 38;
    const around = 2 * (w + h - 4 * r) + 2 * Math.PI * r;
    const color = echoColor(world.stats.echoes + 1);
    const t = 1 - world.untilEcho / world.rules.loop;
    const rush = world.untilEcho < seconds(3);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(w / 2, 0);
    ctx.lineTo(w - r, 0);
    ctx.arcTo(w, 0, w, r, r);
    ctx.lineTo(w, h - r);
    ctx.arcTo(w, h, w - r, h, r);
    ctx.lineTo(r, h);
    ctx.arcTo(0, h, 0, h - r, r);
    ctx.lineTo(0, r);
    ctx.arcTo(0, 0, r, 0, r);
    ctx.closePath();
    if (t > 0.002) {
      ctx.setLineDash([around * t, around]);
      ctx.strokeStyle = rgba(color, rush ? 0.34 : 0.2);
      ctx.lineWidth = 17;
      ctx.stroke();
      ctx.strokeStyle = rgba(color, rush && this.time % 0.4 < 0.2 ? 1 : 0.85);
      ctx.lineWidth = 7;
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  private squeeze(world: World) {
    const { ctx } = this;
    const { width: w, height: h, inset, squeezeWarn } = world;
    if (squeezeWarn > 0) {
      const d = SQUEEZE.depth;
      ctx.setLineDash([16, 12]);
      ctx.lineDashOffset = -this.time * 50;
      ctx.strokeStyle = this.time % 0.5 < 0.28 ? "#FFB06B" : "rgba(255,176,107,0.45)";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(d, d, w - d * 2, h - d * 2, 26);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = "rgba(255,176,107,0.85)";
      const push = (squeezeWarn % 40) / 40;
      for (const [x, y, a] of [[w / 2, d * (0.62 - push * 0.3), 0], [w / 2, h - d * (0.62 - push * 0.3), Math.PI], [d * (0.62 - push * 0.3), h / 2, -Math.PI / 2], [w - d * (0.62 - push * 0.3), h / 2, Math.PI / 2]]) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(a);
        ctx.beginPath();
        ctx.moveTo(-15, -8);
        ctx.lineTo(15, -8);
        ctx.lineTo(0, 10);
        ctx.fill();
        ctx.restore();
      }
    }
    if (inset <= 0) return;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(3, 3, w - 6, h - 6, 35);
    ctx.roundRect(inset, inset, w - inset * 2, h - inset * 2, 26);
    ctx.clip("evenodd");
    ctx.fillStyle = "#20274A";
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "rgba(255,176,107,0.28)";
    ctx.lineWidth = 9;
    ctx.beginPath();
    for (let x = -h; x < w; x += 34) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x + h, h);
    }
    ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = "#FFB06B";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(inset, inset, w - inset * 2, h - inset * 2, 26);
    ctx.stroke();
  }

  /** 새 분신과 되감긴 분신이 나타날 자리. */
  private foretell(world: World, view: View) {
    if (view.replay) return;
    const next = upcoming(world);
    if (next) this.marker(next.x, next.y, next.t, world.stats.echoes + 1, true);
    for (const { echo, phase } of view.echoes) {
      const left = echo.tape.length - phase;
      if (left < 48) this.marker(echo.tape.x[0], echo.tape.y[0], 1 - left / 48, echo.id, false);
    }
  }
  private marker(x: number, y: number, t: number, id: number, fresh: boolean) {
    const { ctx } = this;
    const color = echoColor(id);
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = rgba(color, 0.35 + t * 0.6);
    ctx.lineWidth = fresh ? 4.5 : 3;
    ctx.setLineDash([9, 7]);
    ctx.lineDashOffset = -this.time * 60;
    ctx.beginPath();
    ctx.arc(0, 0, BODY + 4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = rgba(color, t);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, BODY + 4 + (1 - t) * (fresh ? 74 : 34), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  private drawEchoes(view: View, dt: number) {
    const { ctx, time } = this;
    const many = view.echoes.length > 24;
    for (const { echo, phase, soft } of view.echoes) {
      const { tape } = echo;
      const color = echoColor(echo.id);
      const marked = view.replay?.marked === echo;
      const fade = view.replay && !marked ? 0.35 : 1;
      sample(tape, phase, spot);
      // 지나온 길을 흐르는 꼬리로. 처음 표본보다 앞은 없으므로 되감긴 자리를 잇지 않는다.
      const span = many ? 14 : 24;
      const step = many ? 7 : 4;
      ctx.lineCap = "round";
      let { x, y } = spot;
      for (let back = step; back <= span && phase - back >= 0; back += step) {
        sample(tape, phase - back, spotB);
        const t = 1 - back / span;
        ctx.strokeStyle = rgba(color, (soft ? 0.12 : 0.3) * fade * (t + 0.15));
        ctx.lineWidth = 8 + t * 28;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(spotB.x, spotB.y);
        ctx.stroke();
        ({ x, y } = spotB);
      }
      if (view.hints && !soft && !view.replay && !many) {
        ctx.fillStyle = rgba(color, 0.8);
        for (let ahead = 6; ahead <= 18 && phase + ahead < tape.length; ahead += 4) {
          sample(tape, phase + ahead, spotB);
          if ((spotB.x - spot.x) ** 2 + (spotB.y - spot.y) ** 2 < 28 ** 2) continue;
          ctx.beginPath();
          ctx.arc(spotB.x, spotB.y, 3.6 - ahead * 0.08, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      let puppet = this.puppets.get(echo.id);
      if (!puppet) this.puppets.set(echo.id, (puppet = new Puppet()));
      const i = Math.min(tape.length - 2, Math.floor(phase));
      const rate = view.world.rate * 60;
      puppet.update(dt, (tape.x[i + 1] - tape.x[i]) * rate, (tape.y[i + 1] - tape.y[i]) * rate);
      const ending = tape.length - phase;
      const born = echo.loops === 0 && phase < 16 ? 0.4 + (phase / 16) * 0.6 : 1;
      drawEcho(ctx, puppet, { x: spot.x, y: spot.y, time: time + echo.id, color, soft, tell: !soft && echo.phase === phase && !echo.dashing && echo.tells(21), alpha: fade * (ending < 14 ? ending / 14 : 1), scale: born, marked, plain: many });
    }
    if (this.puppets.size > view.echoes.length + 24) {
      const alive = new Set(view.echoes.map(({ echo }) => echo.id));
      for (const id of this.puppets.keys()) if (!alive.has(id)) this.puppets.delete(id);
    }
  }

  private drawMe(view: View, dt: number) {
    const { ctx, time, me, trail } = this;
    const { world } = view;
    me.update(dt, view.vx, view.vy);
    this.trailWait -= dt;
    if (this.trailWait <= 0) {
      this.trailWait = 0.018;
      this.trailAt = (this.trailAt + 1) % TRAIL;
      trail.set([view.x, view.y, Math.abs(view.vx) + Math.abs(view.vy) > 60 ? (world.dashLeft > 0 ? 2 : 1) : 0], this.trailAt * 3);
    }
    for (let i = TRAIL - 1; i > 0; i--) {
      const k = ((this.trailAt - i + TRAIL) % TRAIL) * 3;
      const t = 1 - i / TRAIL;
      if (!trail[k + 2] || (trail[k] - view.x) ** 2 + (trail[k + 1] - view.y) ** 2 > 240 ** 2) continue;
      ctx.fillStyle = trail[k + 2] === 2 ? `rgba(255,255,255,${t * 0.4})` : rgba(PLAYER, t * 0.2);
      ctx.beginPath();
      ctx.arc(trail[k], trail[k + 1], BODY * (0.35 + t * 0.55), 0, Math.PI * 2);
      ctx.fill();
    }
    if (world.effects.magnet > 0 && !view.replay) {
      const beat = (time * 0.9) % 1;
      ctx.strokeStyle = `rgba(255,184,107,${beat * 0.55})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(view.x, view.y, 210 - beat * 170, 0, Math.PI * 2);
      ctx.stroke();
    }
    const ghost = world.effects.ghost > 0 ? (world.effects.ghost < 50 && world.effects.ghost % 12 < 6 ? 0.2 : 1) : world.immune > 0 && world.dashLeft === 0 && world.immune % 10 < 5 ? 0.7 : 0;
    drawPlayer(ctx, me, { x: view.x, y: view.y, time, mood: view.mood, shield: world.shield && !view.replay, ghost: view.replay ? 0 : ghost });
    if (view.replay || !world.rules.dash) return;
    // 발밑의 고리가 다 차면 대시를 쓸 수 있다.
    const ready = 1 - world.dashWait / DASH.cooldown;
    if (ready >= 1) return;
    ctx.lineCap = "round";
    ctx.lineWidth = 4.5;
    ctx.strokeStyle = "rgba(16,19,38,0.65)";
    ctx.beginPath();
    ctx.arc(view.x, view.y, 35, Math.PI * 0.22, Math.PI * 0.78);
    ctx.stroke();
    ctx.strokeStyle = "#fff";
    ctx.beginPath();
    ctx.arc(view.x, view.y, 35, Math.PI * (0.78 - 0.56 * ready), Math.PI * 0.78);
    ctx.stroke();
  }

  /** 다시 보기에서 두 사람이 걸어온 길. */
  private route({ marked, path, count, x, y, focus }: NonNullable<View["replay"]>) {
    const { ctx } = this;
    ctx.lineJoin = ctx.lineCap = "round";
    if (marked) {
      ctx.strokeStyle = rgba(echoColor(marked.id), 0.75);
      ctx.lineWidth = 5;
      ctx.setLineDash([2, 13]);
      ctx.beginPath();
      const end = Math.floor(marked.phase);
      for (let i = Math.max(0, end - 180); i <= Math.min(marked.tape.length - 1, end + 24); i += 3) ctx.lineTo(marked.tape.x[i], marked.tape.y[i]);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.strokeStyle = rgba(PLAYER, 0.8);
    ctx.lineWidth = 5;
    ctx.beginPath();
    for (let i = 0; i < count; i++) ctx.lineTo(path[i * 2], path[i * 2 + 1]);
    ctx.stroke();
    ctx.strokeStyle = `rgba(255,255,255,${0.4 + focus * 0.5})`;
    ctx.lineWidth = 4;
    const r = 44 + Math.sin(this.time * 7) * 5;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();
  }
}
