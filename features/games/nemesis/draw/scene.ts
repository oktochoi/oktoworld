import { ORBIT } from "../../../../engines/nemesis/arms.ts";
import type { Bullets } from "../../../../engines/nemesis/bullets.ts";
import { H, W } from "../../../../engines/nemesis/rules.ts";
import { level } from "../../../../engines/nemesis/upgrades.ts";
import type { Danger, Happening, World } from "../../../../engines/nemesis/world.ts";
import { Effects } from "./effects.ts";
import { PAD, drawArena, drawDanger, drawDevice, paintGround } from "./ground.ts";
import { drawGhost, drawHero, drawSatellite, drawShield, drawWingman } from "./hero.ts";
import { LOOM, drawFoe, drawMinion } from "./nemesis.ts";
import { C, RGB, plate, rgba, shine, type Rgb } from "./palette.ts";
import { drawShots } from "./shots.ts";

export interface Feel {
  /** 화면 흔들림의 세기 0~1. */
  shake: number;
  numbers: boolean;
  calm: boolean;
}
interface Ghost {
  x: number;
  y: number;
  angle: number;
  age: number;
}
const count = (v: number) => (v >= 10000 ? `${(v / 1000).toFixed(0)}k` : String(Math.max(1, Math.round(v))));

export class Scene {
  readonly effects = new Effects();
  feel: Feel = { shake: 1, numbers: true, calm: false };
  /** 위쪽 정보판이 가리는 높이. */
  inset = 0;
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly grounds = new Map<number, HTMLCanvasElement>();
  private width = 1;
  private height = 1;
  private dpr = 1;
  private k = 1;
  private cx = W / 2;
  private cy = H / 2;
  private jolt = 0;
  private time = 0;
  private recoil = 0;
  private ghosts: Ghost[] = [];
  private ghostWait = 0;
  private danger = 0;
  private wreck = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d", { alpha: false })!;
  }
  resize(width: number, height: number) {
    this.width = width;
    this.height = height;
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(width * this.dpr);
    this.canvas.height = Math.round(height * this.dpr);
    this.grounds.clear();
    const fit = Math.min(width / (W + 36), (height - this.inset) / (H + 36));
    // 작은 화면에서는 전장 전체를 욱여넣지 않고 다가가서 따라간다.
    // 넓은 화면에서도 조금 다가가 기체가 크게 보이게 한다.
    this.k = Math.max(fit * 1.16, Math.min(Math.min(width, height) / 560, 0.74));
  }
  clear() {
    this.effects.clear();
    this.ghosts = [];
    this.jolt = this.recoil = this.danger = this.wreck = 0;
  }
  /** 화면의 한 점이 경기장의 어디인지. */
  toWorld(x: number, y: number): [number, number] {
    return [(x - this.width / 2) / this.k + this.cx, (y - this.inset / 2 - this.height / 2) / this.k + this.cy];
  }
  kick(v: number) {
    if (!this.feel.calm) this.jolt = Math.max(this.jolt, v * this.feel.shake);
  }
  dispose() {
    this.grounds.clear();
    this.effects.clear();
    this.canvas.width = this.canvas.height = 0;
  }

  /** 엔진이 알린 일을 불꽃과 흔들림으로 바꾼다. */
  consume(events: readonly Happening[]) {
    const e = this.effects;
    e.amount = this.feel.calm ? 0.35 : 1;
    let numbers = 0;
    for (const v of events) {
      switch (v.type) {
        case "shoot":
          if (v.v) {
            this.recoil = 1;
            e.flash(v.x, v.y, 20, RGB.player, 0.06);
          } else e.flash(v.x, v.y, 18, RGB.ember, 0.1);
          break;
        case "hit":
        case "crit": {
          const crit = v.type === "crit";
          const color: Rgb = v.source === "lightning" || v.source === "laser" || v.source === "blade" ? RGB.energy : v.source === "explosion" || v.source === "mine" || v.source === "strike" ? RGB.ember : crit ? RGB.gold : RGB.player;
          e.spark(v.x, v.y, crit ? 9 : 4, color, crit ? 420 : 260, 0.3);
          if (crit) {
            e.flash(v.x, v.y, 34, RGB.gold, 0.12);
            e.ring(v.x, v.y, 4, 26, RGB.gold, 0.2, 3);
          }
          if (v.source === "special") {
            e.flash(v.x, v.y, 90, RGB.energy, 0.2);
            e.ring(v.x, v.y, 10, 80, RGB.energy, 0.35, 6);
            this.kick(7);
          }
          if (this.feel.numbers && v.v && numbers++ < 6) e.text(v.x + (Math.random() - 0.5) * 24, v.y - 12, count(v.v), crit ? C.gold : "#EAF6FF", crit ? 23 : 15);
          break;
        }
        case "clang":
          e.spark(v.x, v.y, 3, RGB.metal, 200, 0.2);
          break;
        case "plate":
          e.debris(v.x + Math.cos(v.angle!) * 45, v.y + Math.sin(v.angle!) * 45, 9, 340, v.angle, "#8D97C4");
          e.spark(v.x + Math.cos(v.angle!) * 45, v.y + Math.sin(v.angle!) * 45, 22, RGB.ember, 420, 0.5, v.angle, 0.9);
          this.kick(8);
          break;
        case "shieldHit":
          e.spark(v.x, v.y, 5, RGB.energy, 240, 0.25);
          if (v.v === 0) e.ring(v.x, v.y, 90, 62, RGB.energy, 0.35, 5);
          break;
        case "shieldBreak": {
          const mine = v.v !== 2;
          const color = mine ? RGB.player : RGB.energy;
          e.ring(v.x, v.y, 20, mine ? 110 : 170, color, 0.5, 7);
          e.spark(v.x, v.y, 34, color, 520, 0.6);
          e.flash(v.x, v.y, mine ? 80 : 130, color, 0.25);
          this.kick(mine ? 8 : 12);
          break;
        }
        case "block":
          e.ring(v.x, v.y, 26, 46, RGB.player, 0.25, 4);
          e.spark(v.x, v.y, 10, RGB.player, 300, 0.3);
          this.kick(4);
          break;
        case "hurt":
          e.spark(v.x, v.y, 24, RGB.foe, 460, 0.5, v.angle, 1.1);
          e.debris(v.x, v.y, 3, 240, v.angle, "#C8D5F5");
          e.flash(v.x, v.y, 80, RGB.foe, 0.2);
          if (this.feel.numbers) e.text(v.x, v.y - 26, `-${count(v.v!)}`, "#FF8FA6", 20);
          this.danger = 1;
          this.kick(11);
          break;
        case "dash":
          e.spark(v.x, v.y, 14, RGB.player, 380, 0.35, v.angle! + Math.PI, 0.5);
          e.ring(v.x, v.y, 8, 40, RGB.player, 0.25, 3);
          break;
        case "special":
          e.flash(v.x, v.y, 70, RGB.energy, 0.15);
          e.spark(v.x, v.y, 14, RGB.energy, 460, 0.3, v.angle, 0.5);
          this.kick(5);
          break;
        case "pulse":
          e.ring(v.x, v.y, 20, v.v!, RGB.player, 0.5, 10);
          e.ring(v.x, v.y, 10, v.v! * 0.8, RGB.energy, 0.6, 5);
          e.flash(v.x, v.y, v.v! * 0.9, RGB.player, 0.25);
          this.kick(9);
          break;
        case "decoy":
          e.ring(v.x, v.y, 40, 12, RGB.player, 0.3, 4);
          break;
        case "explosion": {
          const r = v.v!;
          e.flash(v.x, v.y, r * 1.5, RGB.ember, 0.22);
          e.ring(v.x, v.y, r * 0.2, r, RGB.gold, 0.35, 5);
          e.spark(v.x, v.y, Math.min(30, r / 4), RGB.ember, r * 5, 0.45);
          if (r > 60) this.kick(Math.min(12, r / 18));
          break;
        }
        case "laser":
          e.bolt(v.path!, RGB.energy, 9, 0.32);
          e.flash(v.x, v.y, 60, RGB.energy, 0.2);
          this.kick(6);
          break;
        case "lightning":
          e.bolt(v.path!, RGB.energy, 3.4, 0.2, true);
          break;
        case "bolt":
          e.bolt(v.path!, RGB.foe, 6, 0.3, true);
          this.kick(7);
          break;
        case "beam":
          this.kick(6);
          break;
        case "blast":
          e.flash(v.x, v.y, v.v! * 1.7, RGB.foe, 0.25);
          e.ring(v.x, v.y, v.v! * 0.4, v.v! * 1.2, RGB.foe, 0.35, 6);
          e.spark(v.x, v.y, 18, RGB.ember, 420, 0.45);
          this.kick(6);
          break;
        case "slash":
          e.slash(v.x, v.y, v.angle!, v.v!);
          this.kick(3);
          break;
        case "strike":
          e.bolt([v.x, -PAD, v.x, v.y], RGB.gold, 34, 0.35);
          e.flash(v.x, v.y, v.v! * 2, RGB.gold, 0.35);
          e.ring(v.x, v.y, 20, v.v! * 1.2, RGB.gold, 0.4, 8);
          e.spark(v.x, v.y, 26, RGB.gold, 520, 0.5);
          this.kick(10);
          break;
        case "hole":
          e.ring(v.x, v.y, 150, 30, RGB.energy, 0.35, 6);
          break;
        case "kill":
          e.flash(v.x, v.y, 70, RGB.foe, 0.22);
          e.debris(v.x, v.y, 7, 300);
          e.spark(v.x, v.y, 20, RGB.ember, 400, 0.5);
          e.ring(v.x, v.y, 8, 60, RGB.foe, 0.35, 5);
          this.kick(5);
          break;
        case "break":
          e.debris(v.x, v.y, 14, 280, undefined, "#6B5A46");
          e.flash(v.x, v.y, 80, RGB.gold, 0.2);
          this.kick(5);
          break;
        case "crash":
          e.debris(v.x, v.y, 8, 260);
          e.spark(v.x, v.y, 26, RGB.ember, 460, 0.5);
          e.ring(v.x, v.y, 20, 100, RGB.metal, 0.4, 6);
          this.kick(14);
          break;
        case "teleport":
          e.ring(v.x, v.y, v.v ? 90 : 20, v.v ? 20 : 90, RGB.energy, 0.35, 5);
          e.spark(v.x, v.y, 20, RGB.energy, 320, 0.5);
          break;
        case "erase":
          e.spark(v.x, v.y, 2, RGB.foe, 120, 0.25);
          break;
        case "heal":
          e.spark(v.x, v.y, 12, RGB.heal, 200, 0.5);
          e.text(v.x, v.y - 24, `+${count(v.v!)}`, C.heal, 18);
          break;
        case "revive":
        case "stop":
          e.ring(v.x, v.y, 20, 420, v.type === "stop" ? RGB.frost : RGB.gold, 0.8, 12);
          e.flash(v.x, v.y, 300, v.type === "stop" ? RGB.frost : RGB.gold, 0.4);
          this.kick(8);
          break;
        case "morph":
          e.ring(v.x, v.y, 30, 460, RGB.foe, 0.9, 14);
          e.flash(v.x, v.y, 240, RGB.foe, 0.6);
          e.debris(v.x, v.y, 18, 420);
          this.kick(16);
          break;
        case "terrain":
          this.kick(16);
          break;
        case "evade":
          if (Math.random() < 0.3) e.spark(v.x, v.y, 2, RGB.white, 220, 0.25);
          break;
        case "win":
          this.wreck = 1;
          e.flash(v.x, v.y, 220, RGB.white, 0.3);
          this.kick(18);
          break;
        case "dead":
          e.debris(v.x, v.y, 22, 380, undefined, "#C8D5F5");
          e.flash(v.x, v.y, 200, RGB.player, 0.5);
          e.ring(v.x, v.y, 10, 240, RGB.player, 0.7, 8);
          e.spark(v.x, v.y, 60, RGB.player, 560, 0.9);
          this.kick(16);
          break;
      }
    }
  }

  /** ahead는 마지막 걸음에서 지난 시간. dt는 그림이 흐르는 시간. */
  draw(world: World, ahead: number, dt: number, attract = false) {
    const { ctx } = this;
    const p = world.player;
    const f = world.foe;
    this.time += dt;
    const { time } = this;
    this.effects.update(dt);
    this.recoil = Math.max(0, this.recoil - dt * 9);
    this.danger = Math.max(0, this.danger - dt * 2.4);
    this.jolt = Math.max(0, this.jolt - dt * 42);
    const moving = world.status === "fight" || world.status === "intro";
    const px = p.x + (moving ? p.vx * ahead : 0);
    const py = p.y + (moving ? p.vy * ahead : 0);
    const fx = f.x + (f.stun > 0 ? 0 : f.vx * ahead);
    const fy = f.y + (f.stun > 0 ? 0 : f.vy * ahead);

    // 카메라: 다 보이면 가운데에 두고, 아니면 플레이어와 적 사이를 따라간다.
    const seeW = this.width / this.k;
    const seeH = (this.height - this.inset) / this.k;
    const mix = attract ? 1 : 0.3;
    const wide = seeW >= W + 30;
    const tall = seeH >= H + 30;
    const tx = wide ? W / 2 : clamp(px + (fx - px) * mix, seeW / 2 - 40, W + 40 - seeW / 2);
    const ty = tall ? H / 2 : clamp(py + (fy - py) * mix, seeH / 2 - 40, H + 40 - seeH / 2);
    const ease = attract ? 1 : 1 - Math.exp(-8 * dt);
    // 플레이어가 화면 밖으로 나가지 않도록 끝에서 한 번 더 붙든다.
    this.cx = clamp(this.cx + (tx - this.cx) * ease, px - seeW / 2 + 70, px + seeW / 2 - 70);
    this.cy = clamp(this.cy + (ty - this.cy) * ease, py - seeH / 2 + 70, py + seeH / 2 - 70);
    if (wide) this.cx = W / 2;
    if (tall) this.cy = H / 2;

    let k = this.k;
    if (attract) {
      // 시작 화면에서는 적의 얼굴 앞까지 다가간다. 글이 왼쪽이나 아래에 놓이므로 빈 쪽에 세운다.
      const beside = this.width >= 700;
      k = Math.min(this.height * (beside ? 0.25 : 0.16), this.width * 0.3) / (f.r * LOOM);
      this.cx = fx - ((beside ? 0.76 : 0.5) - 0.5) * (this.width / k);
      this.cy = fy - ((beside ? 0.46 : 0.24) - 0.5) * (this.height / k) + this.inset / 2 / k;
    }
    const s = k * this.dpr;
    const sx = this.jolt ? (Math.random() - 0.5) * this.jolt * this.dpr : 0;
    const sy = this.jolt ? (Math.random() - 0.5) * this.jolt * this.dpr : 0;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = C.back;
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    const base = new DOMMatrix([s, 0, 0, s, this.canvas.width / 2 - this.cx * s + sx, (this.canvas.height + this.inset * this.dpr) / 2 - this.cy * s + sy]);
    ctx.setTransform(base);
    let ground = this.grounds.get(world.arena.id);
    if (!ground) this.grounds.set(world.arena.id, (ground = paintGround(world.arena.id, Math.min(s, 1.6))));
    ctx.drawImage(ground, -PAD, -PAD, W + PAD * 2, H + PAD * 2);

    drawArena(ctx, world.arena, world.clock, time);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, W, H);
    ctx.clip();
    for (const d of world.dangers) drawDanger(ctx, d, time);
    ctx.restore();
    for (const d of world.devices) if (d.kind !== "decoy") drawDevice(ctx, d, time);
    for (const item of world.pickups) {
      const bob = Math.sin(time * 5 + item.x) * 2;
      shine(ctx, item.x, item.y + bob, 22, RGB.heal, 0.7);
      plate(ctx, [item.x - 3, item.y - 9 + bob, item.x + 3, item.y - 9 + bob, item.x + 3, item.y - 3 + bob, item.x + 9, item.y - 3 + bob, item.x + 9, item.y + 3 + bob, item.x + 3, item.y + 3 + bob, item.x + 3, item.y + 9 + bob, item.x - 3, item.y + 9 + bob, item.x - 3, item.y + 3 + bob, item.x - 9, item.y + 3 + bob, item.x - 9, item.y - 3 + bob, item.x - 3, item.y - 3 + bob], C.heal);
    }
    this.effects.under(ctx);
    drawShots(ctx, world.bullets, ahead, true, base);

    for (const m of world.mobs) {
      const mx = m.x + m.vx * ahead;
      const my = m.y + m.vy * ahead;
      if (m.kind === "drone") drawMinion(ctx, mx, my, m.r, m.angle, time, m.hurt);
      else drawFoe(ctx, mx, my, { form: f.form, r: m.r, angle: m.angle, spin: time * 1.4, glow: 0.3, hurt: 0, plates: [], phase: 0, hp: 1, built: 1, alpha: m.hurt > 0 ? 0.9 : 0.55, time, copied: [], thrust: 0.5 });
    }
    this.foe(world, fx, fy, dt, attract);

    if (world.status !== "dead" && !attract) this.hero(world, px, py, dt);
    drawShots(ctx, world.bullets, ahead, false, base);
    this.effects.over(ctx);

    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.edges(world, px, py, fx, fy, attract);
  }

  private foe(world: World, x: number, y: number, dt: number, attract: boolean) {
    const f = world.foe;
    const intro = world.status === "intro" && !attract ? Math.min(1, world.since / (world.introLength * 0.8)) : 1;
    let built = 1 - (1 - intro) ** 2;
    if (f.morph > 0) built = Math.abs(f.morph / 1.3 - 0.5) * 2;
    let alpha = f.fade > 0 ? 0.12 : 1;
    if (world.status === "won") {
      // 부서지는 순서: 떨리며 여기저기 터지다가 크게 한 번.
      const u = world.since / 1.25;
      alpha = u < 1 ? 1 : 0;
      if (u < 1 && Math.random() < dt * 22) {
        const a = Math.random() * 6.283;
        const r = Math.random() * f.r * 1.3;
        this.effects.flash(x + Math.cos(a) * r, y + Math.sin(a) * r, 60, RGB.ember, 0.25);
        this.effects.spark(x + Math.cos(a) * r, y + Math.sin(a) * r, 12, RGB.ember, 380, 0.5);
        this.effects.debris(x, y, 2, 320, a);
        this.kick(6);
      }
      if (u >= 1 && this.wreck) {
        this.wreck = 0;
        this.effects.flash(x, y, 420, RGB.foe, 0.5);
        this.effects.flash(x, y, 200, RGB.white, 0.3);
        this.effects.ring(x, y, 20, 520, RGB.foe, 0.9, 16);
        this.effects.ring(x, y, 10, 300, RGB.gold, 0.7, 8);
        this.effects.debris(x, y, 40, 620);
        this.effects.spark(x, y, 120, RGB.ember, 820, 1);
        this.kick(24);
      }
      x += (Math.random() - 0.5) * 6 * u;
      y += (Math.random() - 0.5) * 6 * u;
    }
    const wreck = world.status === "won";
    drawFoe(this.ctx, x, y, {
      form: f.form, r: f.r, angle: f.angle, spin: f.spin, glow: wreck ? 1 : f.glow, hurt: wreck ? 0 : f.hurt,
      plates: f.plates.map((v) => Math.max(0, v / f.plateMax)), phase: f.phase, hp: f.hp / f.max, built, alpha, time: this.time, copied: f.copied, thrust: attract ? 0.6 : Math.min(1, Math.hypot(f.vx, f.vy) / 180), afloat: attract,
    });
    if (f.shield > 0) drawShield(this.ctx, x, y, f.r * LOOM + 24, f.shield / f.shieldMax, this.time, RGB.energy);
    if (f.stun > 0) {
      for (let i = 0; i < 3; i++) {
        const a = this.time * 5 + (i / 3) * 6.283;
        shine(this.ctx, x + Math.cos(a) * (f.r + 14), y - 6 + Math.sin(a) * 12, 12, RGB.gold, 1);
      }
    }
  }
  private hero(world: World, x: number, y: number, dt: number) {
    const { ctx, time } = this;
    const p = world.player;
    const decoy = world.decoy;
    const thrust = p.dash > 0 ? 1.8 : Math.min(1, Math.hypot(p.vx, p.vy) / world.stats.speed);
    const pose = { aim: p.aim, heading: Math.atan2(p.vy, p.vx), thrust, hp: p.hp / world.stats.maxHp, hurt: p.hurt, recoil: this.recoil, time, build: world.build };
    if (decoy) {
      ctx.globalAlpha = 0.55 + 0.15 * Math.sin(time * 20);
      drawHero(ctx, decoy.x, decoy.y, { ...pose, thrust: 0, hurt: 0 });
      ctx.globalAlpha = 1;
      ctx.strokeStyle = rgba(RGB.player, 0.8);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(decoy.x, decoy.y, 34, -1.57, -1.57 + (decoy.left / decoy.max) * 6.283);
      ctx.stroke();
    }
    if (p.dash > 0) {
      this.ghostWait -= dt;
      if (this.ghostWait <= 0) {
        this.ghostWait = 0.022;
        this.ghosts.push({ x, y, angle: p.aim, age: 0 });
      }
    }
    this.ghosts = this.ghosts.filter((g) => (g.age += dt) < 0.28);
    for (const g of this.ghosts) drawGhost(ctx, g.x, g.y, g.angle, 0.7 * (1 - g.age / 0.28), world.has("thunder") ? RGB.energy : RGB.player);
    const orbit = level(world.build, "orbit");
    for (let i = 0; i < orbit; i++) {
      const a = world.gear.orbit + (i / orbit) * 6.283;
      drawSatellite(ctx, x + Math.cos(a) * ORBIT, y + Math.sin(a) * ORBIT, a, world.has("satellites"));
    }
    if (orbit) {
      ctx.strokeStyle = rgba(RGB.player, 0.12);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(x, y, ORBIT, 0, 7);
      ctx.stroke();
    }
    for (const d of world.gear.drones) drawWingman(ctx, d.x, d.y, d.angle, time);
    // 맞고 나서 봐주는 동안은 깜빡인다.
    if (p.safe > 0 && p.dash <= 0 && Math.floor(time * 18) % 2) ctx.globalAlpha = 0.45;
    drawHero(ctx, x, y, pose);
    ctx.globalAlpha = 1;
    if (p.shield > 0) drawShield(ctx, x, y, 39, p.shield / world.shieldMax, time, RGB.player);
    // 실제로 맞는 크기. 탄막 사이를 지날 때 기준이 된다.
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.arc(x, y, 2.6, 0, 7);
    ctx.fill();
  }
  /** 화면 가장자리: 다친 표시, 멈춘 시간, 밖에 있는 적의 방향. */
  private edges(world: World, px: number, py: number, fx: number, fy: number, attract: boolean) {
    const { ctx, width, height } = this;
    const low = world.status === "fight" && world.player.hp < world.stats.maxHp * 0.3 ? 0.35 + 0.15 * Math.sin(this.time * 6) : 0;
    const red = Math.max(this.feel.calm ? 0 : this.danger * 0.6, low);
    const wash = (color: Rgb, alpha: number) => {
      const g = ctx.createRadialGradient(width / 2, height / 2, Math.min(width, height) * 0.42, width / 2, height / 2, Math.hypot(width, height) * 0.56);
      g.addColorStop(0, rgba(color, 0));
      g.addColorStop(1, rgba(color, alpha));
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, width, height);
    };
    if (red > 0.01 && !attract) wash(RGB.foe, red);
    if (world.stopped > 0) wash(RGB.frost, 0.4);
    if (attract || world.status !== "fight") return;
    const x = (fx - this.cx) * this.k + width / 2;
    const y = (fy - this.cy) * this.k + (height + this.inset) / 2;
    if (x > 10 && x < width - 10 && y > this.inset && y < height - 10) return;
    const a = Math.atan2(fy - py, fx - px);
    const ax = clamp(x, 26, width - 26);
    const ay = clamp(y, this.inset + 26, height - 26);
    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate(a);
    plate(ctx, [15, 0, -8, 11, -3, 0, -8, -11], C.foe, "#fff");
    ctx.restore();
  }

  /** 사망 직전 장면을 다시 그린다. */
  replay(frame: ReplayFrame, bullets: Bullets, world: World, dt: number) {
    const { ctx } = this;
    this.time += dt;
    const s = Math.min(this.width / 720, (this.height - this.inset) / 460) * this.dpr;
    const seeW = this.canvas.width / s;
    const seeH = this.canvas.height / s;
    const cx = clamp(frame.x + (frame.fx - frame.x) * 0.35, seeW / 2 - 60, Math.max(seeW / 2 - 60, W + 60 - seeW / 2));
    const cy = clamp(frame.y + (frame.fy - frame.y) * 0.35, seeH / 2 - 60, Math.max(seeH / 2 - 60, H + 60 - seeH / 2));
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = C.back;
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    const base = new DOMMatrix([s, 0, 0, s, this.canvas.width / 2 - cx * s, this.canvas.height / 2 - cy * s]);
    ctx.setTransform(base);
    let ground = this.grounds.get(world.arena.id);
    if (!ground) this.grounds.set(world.arena.id, (ground = paintGround(world.arena.id, 1)));
    ctx.drawImage(ground, -PAD, -PAD, W + PAD * 2, H + PAD * 2);
    drawArena(ctx, world.arena, frame.clock, this.time);
    for (const d of frame.dangers) drawDanger(ctx, d, this.time);
    drawShots(ctx, bullets, 0, true, base);
    const f = world.foe;
    drawFoe(ctx, frame.fx, frame.fy, { form: f.form, r: f.r, angle: frame.fa, spin: this.time, glow: 0.4, hurt: 0, plates: f.plates.map((v) => Math.max(0, v / f.plateMax)), phase: f.phase, hp: 1, built: 1, alpha: 1, time: this.time, copied: f.copied, thrust: 0.5 });
    drawHero(ctx, frame.x, frame.y, { aim: frame.a, heading: frame.a, thrust: 0.6, hp: frame.hp, hurt: 0, recoil: 0, time: this.time, build: world.build });
    drawShots(ctx, bullets, 0, false, base);
  }
}
export interface ReplayFrame {
  x: number;
  y: number;
  a: number;
  hp: number;
  fx: number;
  fy: number;
  fa: number;
  clock: number;
  dangers: Danger[];
  /** x, y, vx, vy, kind가 이어진다. */
  shots: Float32Array;
}
const clamp = (v: number, low: number, high: number) => (low > high ? (low + high) / 2 : Math.min(high, Math.max(low, v)));
