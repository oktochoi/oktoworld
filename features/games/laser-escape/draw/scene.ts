import { SPAWN, beamsAt, ceaseAt, fireAt, goneAt, type Attack } from "@/engines/laser/attacks";
import { J, PART_NAME, headOf, makeBody, blendBody, type Beam, type Body, type Fit } from "@/engines/laser/body";
import type { Game, Happening, Trace } from "@/engines/laser/game";
import { ITEMS, REACH } from "@/engines/laser/items";
import { KIND, isTask } from "@/engines/laser/attacks";
import { drawBeams, drawGoal, drawWarning, colorOf } from "./beams";
import { BossArt, picture, ready } from "./boss";
import { drawAvatar, drawSkeleton, type Look, type Paint } from "./figure";
import { drawGuide } from "./guide";
import { drawOrb, label } from "./orbs";
import { C, fade, viewFor, type Ctx, type View } from "./palette";

const TAU = Math.PI * 2;
interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  color: string;
}
interface Word {
  text: string;
  x: number;
  y: number;
  age: number;
  size: number;
  color: string;
}
interface Wave {
  x: number;
  y: number;
  age: number;
  color: string;
  far: number;
}
export interface Frame {
  game: Game | null;
  /** 그릴 몸. 없으면 비운다. */
  body: Body | null;
  look: Look;
  fit: Fit;
  video: HTMLVideoElement | null;
  /** 실제로 흐른 시간(초). */
  dt: number;
  /** 켜져 있으면 관절 이름과 거르기 전의 자리를 함께 그린다. */
  raw?: Body | null;
  /** 몸을 옆으로 비켜 그리는 정도(화면 너비의 비율). 차림표 뒤에서 쓴다. */
  aside?: number;
}
const beams: Beam[] = [];

/** 한 장의 캔버스에 뒤에서 앞으로 겹쳐 그린다. 엔진의 값을 읽기만 한다. */
export class Scene {
  readonly canvas: HTMLCanvasElement;
  view: View = viewFor(960, 540, false);
  calm = false;
  /** 느린 기기에서 내리는 화질. 2는 모두, 1은 번짐을 줄이고, 0은 번짐을 뺀다. */
  quality = 2;
  readonly bosses = new BossArt();
  private readonly c: Ctx;
  private readonly glow: Ctx;
  private readonly small: Ctx;
  /** 플레이어를 통째로 비치게 하거나 윤곽만 남길 때 쓰는 층. */
  private readonly over: Ctx;
  /** 따라 할 자세가 떠 있는 정도 0~1. */
  private follow = 0;
  private readonly room = picture("room");
  private back: HTMLCanvasElement | null = null;
  private dpr = 1;
  private stand = false;
  private sparks: Spark[] = [];
  private words: Word[] = [];
  private waves: Wave[] = [];
  private time = 0;
  private shake = 0;
  private hurt = 0;
  private readonly echo: Body[] = [];
  private readonly mixed = makeBody();

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const layer = () => document.createElement("canvas").getContext("2d")!;
    this.c = canvas.getContext("2d", { alpha: false })!;
    this.glow = layer();
    this.small = layer();
    this.over = layer();
    this.room.onload = () => this.paintBack();
  }
  resize(w: number, h: number, stand = this.stand) {
    this.stand = stand;
    // 넓은 화면에서도 채울 점의 수를 묶어 둔다.
    const most = this.quality === 0 ? 0.9e6 : 2.4e6;
    this.dpr = Math.min(devicePixelRatio || 1, 2, Math.sqrt(most / (w * h)));
    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(h * this.dpr);
    this.view = viewFor(w, h, stand);
    this.glow.canvas.width = Math.ceil(w / 4);
    this.glow.canvas.height = Math.ceil(h / 4);
    this.small.canvas.width = Math.ceil(w / 16);
    this.small.canvas.height = Math.ceil(h / 16);
    this.over.canvas.width = Math.ceil(w);
    this.over.canvas.height = Math.ceil(h);
    this.paintBack();
  }
  /** 뒤의 방은 바뀌지 않으므로 한 번만 그려 둔다. */
  private paintBack() {
    const { w, h } = this.view;
    const back = document.createElement("canvas");
    back.width = this.canvas.width;
    back.height = this.canvas.height;
    const c = back.getContext("2d")!;
    c.scale(this.dpr, this.dpr);
    c.fillStyle = C.back;
    c.fillRect(0, 0, w, h);
    if (ready(this.room)) {
      const s = Math.max(w / this.room.naturalWidth, h / this.room.naturalHeight);
      const [iw, ih] = [this.room.naturalWidth * s, this.room.naturalHeight * s];
      c.globalAlpha = 0.8;
      c.drawImage(this.room, (w - iw) / 2, (h - ih) / 2, iw, ih);
      c.globalAlpha = 1;
    }
    const g = c.createRadialGradient(w / 2, h * 0.52, 0, w / 2, h * 0.52, Math.max(w, h) * 0.62);
    g.addColorStop(0, "rgba(7,11,20,.5)");
    g.addColorStop(0.55, "rgba(7,11,20,.28)");
    g.addColorStop(1, "rgba(7,11,20,.88)");
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    this.back = back;
  }
  clear() {
    this.sparks.length = this.words.length = this.waves.length = this.echo.length = 0;
    this.shake = this.hurt = this.follow = 0;
  }
  private burst(x: number, y: number, color: string, count: number, power: number) {
    if (this.quality === 0) count *= 0.5;
    for (let i = 0; i < count && this.sparks.length < 320; i++) {
      const a = Math.random() * TAU;
      const v = power * (0.25 + Math.random());
      const max = 0.35 + Math.random() * 0.5;
      this.sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.4, life: max, max, size: 0.02 + Math.random() * 0.03, color });
    }
  }
  private say(text: string, x: number, y: number, size: number, color: string) {
    this.words = this.words.filter((w) => Math.hypot(w.x - x, w.y - y) > 0.2 || w.age > 0.5);
    this.words.push({ text, x, y, age: 0, size, color });
  }
  consume(list: readonly Happening[], game: Game) {
    for (const e of list) {
      switch (e.type) {
        case "dodge": {
          const color = { good: C.white, near: C.warn, perfect: C.safe }[e.grade];
          this.say({ good: "회피", near: "아슬아슬!", perfect: "완벽!" }[e.grade], e.x, e.y - 0.62, e.grade === "good" ? 0.17 : 0.24, color);
          if (game.combo >= 3) this.say(`${game.combo} 콤보`, e.x + (e.x > 0 ? -0.85 : 0.85), e.y - 0.3, Math.min(0.26, 0.16 + game.combo * 0.007), C.me);
          if (e.grade !== "good") this.waves.push({ x: e.x, y: e.y, age: 0, color, far: 0.9 });
          this.burst(e.x, e.y, color, e.grade === "good" ? 6 : 18, 1.4);
          break;
        }
        case "hit":
          this.hurt = 1;
          this.shake = this.calm ? 0 : 0.5;
          this.burst(e.x, e.y, C.red, 34, 2.4);
          this.burst(e.x, e.y, C.white, 12, 1.6);
          this.waves.push({ x: e.x, y: e.y, age: 0, color: C.red, far: 1.3 });
          this.say(isTask(e.attack.kind) ? "놓쳤어요" : `${PART_NAME[e.part]}에 닿았어요`, e.x, e.y - 0.45, 0.22, "#FF8CA0");
          break;
        case "blocked":
          this.burst(e.x, e.y, C.blue, 30, 2.2);
          this.waves.push({ x: e.x, y: e.y, age: 0, color: C.blue, far: 1.6 });
          this.say("막았어요", e.x, e.y - 0.45, 0.24, C.blue);
          break;
        case "item":
          this.burst(e.x, e.y, ITEMS[e.id].color, 26, 1.8);
          this.waves.push({ x: e.x, y: e.y, age: 0, color: ITEMS[e.id].color, far: 0.8 });
          this.say(ITEMS[e.id].name, e.x, e.y - 0.35, 0.22, ITEMS[e.id].color);
          if (e.id === "blast") this.waves.push({ x: 0, y: -0.5, age: 0, color: C.warn, far: 5 });
          break;
        case "bossHit":
          this.burst(0, -1.74, C.blue, 30, 2.6);
          for (let i = 0; i < 12; i++) this.sparks.push({ x: e.x, y: e.y, vx: (0 - e.x) * 2.6 + (Math.random() - 0.5) * 0.6, vy: (-1.74 - e.y) * 2.6 + (Math.random() - 0.5) * 0.6, life: 0.42, max: 0.42, size: 0.045, color: C.blue });
          this.shake = this.calm ? 0 : Math.max(this.shake, 0.22);
          break;
        case "bossOut":
          this.burst(0, -1.74, e.boss.spec.color, 90, 3.4);
          this.burst(0, -1.74, C.white, 40, 2.4);
          this.waves.push({ x: 0, y: -1.74, age: 0, color: e.boss.spec.color, far: 3.6 });
          this.shake = this.calm ? 0 : 0.7;
          break;
        case "bossIn":
          this.bosses.load(e.boss.spec.id);
          break;
        case "dud":
          this.say("조준 실패", e.attack.aim, -1.2, 0.15, C.white);
          break;
      }
    }
  }

  private begin(dt: number) {
    const { c, dpr } = this;
    this.time += dt;
    this.shake = Math.max(0, this.shake - dt * 1.6);
    this.hurt = Math.max(0, this.hurt - dt * 1.4);
    c.setTransform(1, 0, 0, 1, 0, 0);
    if (this.back) c.drawImage(this.back, 0, 0);
    const s = this.shake ** 2 * this.view.k * 0.16;
    c.setTransform(dpr, 0, 0, dpr, Math.sin(this.time * 67) * s * dpr, Math.cos(this.time * 59) * s * dpr);
    this.glow.setTransform(1, 0, 0, 1, 0, 0);
    this.glow.globalCompositeOperation = "source-over";
    this.glow.clearRect(0, 0, this.glow.canvas.width, this.glow.canvas.height);
    this.glow.scale(0.25, 0.25);
    this.glow.lineCap = "round";
    return c;
  }
  /** 거울로 뒤집은 카메라 영상을 몸의 좌표와 꼭 맞게 깐다. */
  private film(video: HTMLVideoElement, fit: Fit) {
    const { c, view: v } = this;
    if (video.readyState < 2) return;
    const [w, h] = [(fit.aspect / fit.unit) * v.k, v.k / fit.unit];
    const [x, y] = [v.x - (fit.x / fit.unit) * v.k, v.y - (fit.y / fit.unit) * v.k];
    c.save();
    c.translate(x + w, y);
    c.scale(-1, 1);
    c.drawImage(video, 0, 0, w, h);
    c.restore();
    c.fillStyle = "rgba(7,11,20,.5)";
    c.fillRect(x, y, w, h);
    c.strokeStyle = "rgba(54,216,255,.35)";
    c.lineWidth = 2;
    c.strokeRect(x, y, w, h);
  }
  private figure(body: Body, look: Look, paint: Paint, alpha = 1) {
    const c = alpha < 1 ? this.wipe() : this.c;
    if (look === "avatar") drawAvatar(c, this.view, body, paint);
    else drawSkeleton(c, this.view, body, paint, look === "camera");
    if (alpha < 1) this.lay(alpha);
  }
  private wipe() {
    const { over } = this;
    over.clearRect(0, 0, over.canvas.width, over.canvas.height);
    return over;
  }
  private lay(alpha: number) {
    this.c.globalAlpha = alpha;
    this.c.drawImage(this.over.canvas, 0, 0);
    this.c.globalAlpha = 1;
  }

  draw({ game, body, look, fit, video, dt, raw, aside = 0 }: Frame) {
    const c = this.begin(dt);
    if (aside) c.translate(this.view.w * aside, 0);
    const { view: v, glow, calm } = this;
    const now = game?.time ?? 0;
    if (look === "camera" && video) this.film(video, fit);
    let aimed = 0;
    let heat = 0;
    let charge = 0;
    if (game) {
      for (const w of game.watches) {
        const a = w.attack;
        if (a.fake || w.settled || now > fireAt(a)) continue;
        const near = Math.min(1, (now - a.born) / (a.warn + a.lock));
        aimed |= a.parts;
        heat = Math.max(heat, near);
        charge = Math.max(charge, (now - a.born - a.warn) / a.lock);
      }
      const head = body ? headOf(body)[0] : 0;
      if (game.boss) this.bosses.draw(c, glow, v, game.boss, now, dt, Math.max(-1, Math.min(1, head)), Math.max(0, charge), calm);
      for (const w of game.watches) {
        const task = isTask(w.attack.kind);
        // 손을 댈 판은 몸 위에 따로 그린다.
        if (w.attack.kind === "hands" && now < ceaseAt(w.attack)) continue;
        drawWarning(c, v, w.attack, now, task && w.best >= 0 ? 1 : -1);
      }
    }
    const tasks = game?.watches.filter((w) => isTask(w.attack.kind) && now < ceaseAt(w.attack)) ?? [];
    const pose = tasks.find((w) => w.attack.kind === "pose");
    this.follow = Math.max(0, Math.min(1, this.follow + (pose ? dt : -dt) * 6));
    if (body) {
      this.trail(body, look, dt);
      const immune = !!game && now < game.safeUntil;
      this.figure(body, look, { aimed, heat, hurt: this.hurt, ghost: !!game?.effects.ghost || (immune && Math.sin(this.time * 14) > 0.2), shield: game?.effects.shield ? 1 : 0, time: this.time }, look === "camera" ? 1 : 1 - 0.58 * this.follow);
    }
    if (tasks.length) {
      this.wipe();
      for (const w of tasks) drawGoal(this.over, v, w.attack, now, w.best >= 0 ? 1 : -1);
      this.lay(1);
    }
    if (raw) this.dots(raw);
    if (game) {
      for (const w of game.watches) drawBeams(c, glow, v, w.attack, now, calm);
      for (const o of game.orbs) drawOrb(c, glow, v, o, this.time, REACH);
      this.count(game, now);
      if (pose) drawGuide(c, v, pose.attack, body, now, pose.best >= 0);
    }
    this.finish(dt, game);
  }
  /** 다음에 터질 것의 이름과 남은 시간을 머리 위에 알린다. */
  private count(game: Game, now: number) {
    const { c, view: v } = this;
    let next: Attack | null = null;
    for (const w of game.watches) if (!w.attack.fake && !w.settled && now < fireAt(w.attack) && (!next || fireAt(w.attack) < fireAt(next))) next = w.attack;
    if (!next) return;
    const left = fireAt(next) - now;
    const rise = Math.min(1, (now - next.born) / SPAWN);
    // 좁은 화면에서는 아래의 조작 단추를 비켜선다.
    const y = Math.min(v.h - (v.w < 520 ? 190 : 74), v.y + (this.stand ? 3.5 : 0.98) * v.k);
    c.save();
    c.font = '800 19px "Pretendard Variable", "Apple SD Gothic Neo", sans-serif';
    const w = Math.max(Math.min(280, v.w * 0.62), c.measureText(KIND[next.kind].tip).width + 28);
    c.globalAlpha = rise;
    c.translate(v.w / 2, y);
    c.fillStyle = "rgba(7,11,20,.86)";
    c.beginPath();
    c.roundRect(-w / 2, -23, w, 46, 8);
    c.fill();
    const full = left / (next.warn + next.lock);
    c.fillStyle = full < 0.25 ? C.red : C.warn;
    c.beginPath();
    c.roundRect(-w / 2, 17, w * full, 6, 3);
    c.fill();
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillStyle = C.white;
    c.fillText(`${KIND[next.kind].tip}`, 0, -3);
    c.restore();
  }
  /** 빠르게 움직이면 남는 그림자. */
  private trail(body: Body, look: Look, dt: number) {
    const [x] = headOf(body);
    const before = this.echo.at(-1);
    if (!before || body.at - before.at > 0.045 || body.at < before.at) {
      const keep = this.echo.length >= 4 ? this.echo.shift()! : makeBody();
      keep.p.set(body.p);
      keep.c.set(body.c);
      keep.at = body.at;
      this.echo.push(keep);
    }
    if (this.calm || look === "camera" || this.quality === 0 || dt === 0) return;
    const { c } = this;
    this.echo.forEach((b, i) => {
      const [bx, by] = headOf(b);
      if (Math.abs(bx - x) < 0.09 || b.c[J.nose] < 0.3) return;
      c.save();
      c.globalAlpha = 0.07 * (i + 1);
      c.strokeStyle = C.me;
      c.lineWidth = this.view.k * 0.05;
      c.lineCap = "round";
      c.beginPath();
      c.arc(this.view.x + bx * this.view.k, this.view.y + by * this.view.k, 0.33 * this.view.k, 0, TAU);
      for (const s of [J.shoulderL, J.shoulderR]) c.lineTo(this.view.x + b.p[s * 2] * this.view.k, this.view.y + b.p[s * 2 + 1] * this.view.k);
      c.stroke();
      c.restore();
    });
  }
  private dots(raw: Body) {
    const { c, view: v } = this;
    c.fillStyle = "#FF6FD8";
    for (let i = 0; i < raw.c.length; i++) {
      if (raw.c[i] < 0.05) continue;
      c.globalAlpha = 0.4 + 0.6 * raw.c[i];
      c.fillRect(v.x + raw.p[i * 2] * v.k - 3, v.y + raw.p[i * 2 + 1] * v.k - 3, 6, 6);
    }
    c.globalAlpha = 1;
  }
  private finish(dt: number, game: Game | null) {
    const { c, glow, view: v } = this;
    // 입자와 퍼지는 고리
    c.save();
    c.globalCompositeOperation = "lighter";
    this.waves = this.waves.filter((w) => (w.age += dt) < 0.6);
    for (const w of this.waves) {
      const t = w.age / 0.6;
      c.strokeStyle = fade(w.color, 1 - t);
      c.lineWidth = (1 - t) * v.k * 0.07 + 1;
      c.beginPath();
      c.arc(v.x + w.x * v.k, v.y + w.y * v.k, (0.3 + w.far * (1 - (1 - t) ** 3)) * v.k, 0, TAU);
      c.stroke();
    }
    this.sparks = this.sparks.filter((s) => (s.life -= dt) > 0);
    c.lineCap = "round";
    for (const s of this.sparks) {
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vy += 2.4 * dt;
      s.vx *= 1 - dt * 1.4;
      const t = s.life / s.max;
      const [x, y] = [v.x + s.x * v.k, v.y + s.y * v.k];
      c.strokeStyle = fade(s.color, t);
      c.lineWidth = s.size * v.k * t + 0.6;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x - s.vx * v.k * 0.035, y - s.vy * v.k * 0.035);
      c.stroke();
      if (this.quality === 2) {
        glow.fillStyle = fade(s.color, t * 0.6);
        glow.fillRect(x - 4, y - 4, 8, 8);
      }
    }
    c.restore();
    this.bloom();
    if (game?.effects.freeze || game?.effects.slow) {
      const color = game.effects.freeze ? "#8FE9FF" : C.special;
      const g = c.createRadialGradient(v.w / 2, v.h / 2, Math.min(v.w, v.h) * 0.4, v.w / 2, v.h / 2, Math.max(v.w, v.h) * 0.62);
      g.addColorStop(0, fade(color, 0));
      g.addColorStop(1, fade(color, 0.32));
      c.fillStyle = g;
      c.fillRect(0, 0, v.w, v.h);
    }
    if (this.hurt > 0) {
      const g = c.createRadialGradient(v.w / 2, v.h / 2, Math.min(v.w, v.h) * 0.42, v.w / 2, v.h / 2, Math.max(v.w, v.h) * 0.6);
      g.addColorStop(0, fade(C.red, 0));
      g.addColorStop(1, fade(C.red, (this.calm ? 0.2 : 0.42) * this.hurt));
      c.fillStyle = g;
      c.fillRect(0, 0, v.w, v.h);
    }
    this.words = this.words.filter((w) => (w.age += dt) < 0.95);
    for (const w of this.words) {
      const t = w.age / 0.95;
      const pop = this.calm ? 1 : t < 0.16 ? 0.5 + (t / 0.16) * 0.65 : t < 0.28 ? 1.15 - ((t - 0.16) / 0.12) * 0.15 : 1;
      const size = Math.max(15, w.size * v.k) * pop;
      const x = Math.max(size * 2.2, Math.min(v.w - size * 2.2, v.x + w.x * v.k));
      c.globalAlpha = Math.min(1, (1 - t) * 3.2);
      label(c, w.text, x, Math.max(80, v.y + (w.y - t * 0.22) * v.k), size, w.color);
    }
    c.globalAlpha = 1;
  }
  /** 밝은 것만 모은 작은 그림을 더 줄였다가 늘려 겹치면 빛이 번져 보인다. */
  private bloom() {
    if (this.quality === 0) return;
    const { c, glow, small, view: v } = this;
    small.setTransform(1, 0, 0, 1, 0, 0);
    small.clearRect(0, 0, small.canvas.width, small.canvas.height);
    small.imageSmoothingQuality = "medium";
    small.drawImage(glow.canvas, 0, 0, small.canvas.width, small.canvas.height);
    c.save();
    c.globalCompositeOperation = "lighter";
    c.imageSmoothingEnabled = true;
    if (this.quality === 2) {
      c.globalAlpha = 0.35;
      c.drawImage(glow.canvas, 0, 0, v.w, v.h);
    }
    c.globalAlpha = 0.85;
    c.drawImage(small.canvas, 0, 0, v.w, v.h);
    c.restore();
  }

  /** 마지막 순간. 관절과 공격의 식만으로 다시 그린다. */
  replay(trace: Trace, at: number, look: Look, dt: number) {
    const c = this.begin(dt);
    const { bodies, attacks, hit } = trace;
    let i = bodies.findIndex((b) => b.at >= at);
    if (i < 0) i = bodies.length - 1;
    const b = bodies[i];
    if (!b) return;
    const a = bodies[Math.max(0, i - 1)];
    const body = b.at > a.at ? blendBody(a, b, Math.max(0, Math.min(1, (at - a.at) / (b.at - a.at))), this.mixed) : b;
    const { view: v } = this;
    for (const one of attacks) if (at >= one.born && at < goneAt(one)) drawWarning(c, v, one, at, -1);
    // 머리가 지나온 길
    c.save();
    c.strokeStyle = fade(C.me, 0.65);
    c.lineWidth = 3;
    c.setLineDash([3, 7]);
    c.lineCap = "round";
    c.beginPath();
    for (const p of bodies) if (p.at <= at && p.at > at - 1.6 && p.c[J.nose] > 0.4) c.lineTo(v.x + headOf(p)[0] * v.k, v.y + headOf(p)[1] * v.k);
    c.stroke();
    c.restore();
    const struck = !!hit && at >= hit.at;
    this.figure(body, look === "camera" ? "skeleton" : look, { aimed: 0, heat: 0, hurt: struck ? 1 : 0, ghost: false, shield: 0, time: this.time });
    for (const one of attacks) if (at >= one.born && at < goneAt(one)) drawBeams(c, this.glow, v, one, at, this.calm);
    if (hit && struck) this.mark(hit, at);
    this.finish(dt, null);
  }
  private mark(hit: NonNullable<Trace["hit"]>, at: number) {
    const { c, view: v } = this;
    const t = Math.min(1, (at - hit.at) / 0.12);
    const [x, y] = [v.x + hit.x * v.k, v.y + hit.y * v.k];
    c.save();
    c.strokeStyle = C.white;
    c.lineWidth = 4;
    c.beginPath();
    c.arc(x, y, v.k * (0.6 - 0.38 * t), 0, TAU);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      c.moveTo(x + dx * v.k * 0.13, y + dy * v.k * 0.13);
      c.lineTo(x + dx * v.k * 0.34, y + dy * v.k * 0.34);
    }
    c.stroke();
    // 빛이 움직이던 쪽
    if (beamsAt(hit.attack, hit.at - 0.03, beams)) {
      const [ax, ay] = [beams[0].ax + beams[0].bx, beams[0].ay + beams[0].by];
      beamsAt(hit.attack, hit.at + 0.03, beams);
      const [dx, dy] = [beams[0].ax + beams[0].bx - ax, beams[0].ay + beams[0].by - ay];
      const d = Math.hypot(dx, dy);
      if (d > 0.01) {
        c.translate(x - (dx / d) * v.k * 0.75, y - (dy / d) * v.k * 0.75);
        c.rotate(Math.atan2(dy, dx));
        c.strokeStyle = colorOf(hit.attack);
        c.lineWidth = 7;
        c.lineCap = c.lineJoin = "round";
        c.beginPath();
        c.moveTo(-v.k * 0.35, 0);
        c.lineTo(v.k * 0.15, 0);
        c.moveTo(-v.k * 0.02, -v.k * 0.13);
        c.lineTo(v.k * 0.15, 0);
        c.lineTo(-v.k * 0.02, v.k * 0.13);
        c.stroke();
      }
    }
    c.restore();
  }
}
