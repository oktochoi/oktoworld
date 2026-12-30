import { FONT, rgba, type Rgb } from "./palette.ts";

const MOST = 420;
interface Text {
  x: number;
  y: number;
  text: string;
  size: number;
  color: string;
  age: number;
}
interface Ring {
  x: number;
  y: number;
  from: number;
  to: number;
  color: Rgb;
  age: number;
  life: number;
  width: number;
}

/** 튀는 조각과 번지는 고리, 떠오르는 글자. 조각은 미리 만든 자리를 돌려 쓴다. */
export class Sparks {
  private readonly at = new Float32Array(MOST * 7);
  private readonly color: Rgb[] = Array.from({ length: MOST }, () => [255, 255, 255] as Rgb);
  private next = 0;
  private texts: Text[] = [];
  private rings: Ring[] = [];
  /** 0이면 조각을 뿌리지 않는다. */
  amount = 1;

  burst(x: number, y: number, count: number, color: Rgb, speed: number, life = 0.5, size = 4) {
    for (let i = 0; i < Math.round(count * this.amount); i++) {
      const k = this.next;
      this.next = (this.next + 1) % MOST;
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.35 + Math.random() * 0.75);
      this.at.set([x, y, Math.cos(a) * v, Math.sin(a) * v, life * (0.6 + Math.random() * 0.6), life, size * (0.6 + Math.random() * 0.8)], k * 7);
      this.color[k] = color;
    }
  }
  ring(x: number, y: number, from: number, to: number, color: Rgb, life = 0.5, width = 4) {
    if (this.rings.length > 24) this.rings.shift();
    this.rings.push({ x, y, from, to, color, age: 0, life, width });
  }
  text(x: number, y: number, text: string, color = "#fff", size = 20) {
    if (this.texts.length > 10) this.texts.shift();
    this.texts.push({ x, y, text, size, color, age: 0 });
  }
  clear() {
    this.at.fill(0);
    this.texts = [];
    this.rings = [];
  }
  update(dt: number) {
    const { at } = this;
    for (let k = 0; k < at.length; k += 7) {
      if (at[k + 4] <= 0) continue;
      at[k + 4] -= dt;
      at[k] += at[k + 2] * dt;
      at[k + 1] += at[k + 3] * dt;
      const drag = Math.exp(-3.4 * dt);
      at[k + 2] *= drag;
      at[k + 3] *= drag;
    }
    for (const ring of this.rings) ring.age += dt;
    for (const text of this.texts) text.age += dt;
    this.rings = this.rings.filter(({ age, life }) => age < life);
    this.texts = this.texts.filter(({ age }) => age < 0.9);
  }
  drawBelow(ctx: CanvasRenderingContext2D) {
    for (const { x, y, from, to, color, age, life, width } of this.rings) {
      const t = age / life;
      const e = 1 - (1 - t) ** 3;
      ctx.strokeStyle = rgba(color, (1 - t) * 0.85);
      ctx.lineWidth = Math.max(0.5, width * (1 - t));
      ctx.beginPath();
      ctx.arc(x, y, from + (to - from) * e, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  drawAbove(ctx: CanvasRenderingContext2D) {
    const { at } = this;
    for (let i = 0, k = 0; k < at.length; i++, k += 7) {
      const left = at[k + 4];
      if (left <= 0) continue;
      const t = Math.min(1, left / at[k + 5]);
      ctx.fillStyle = rgba(this.color[i], Math.min(1, t * 1.6));
      ctx.beginPath();
      ctx.arc(at[k], at[k + 1], at[k + 6] * t, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.textAlign = "center";
    ctx.lineJoin = "round";
    for (const { x, y, text, size, color, age } of this.texts) {
      const pop = age < 0.12 ? 0.6 + (age / 0.12) * 0.55 : Math.max(1, 1.15 - (age - 0.12) * 1.5);
      ctx.globalAlpha = Math.min(1, (0.9 - age) * 4);
      ctx.font = `800 ${size * pop}px ${FONT}`;
      const top = y - 34 - (1 - (1 - age / 0.9) ** 2) * 26;
      ctx.lineWidth = 5;
      ctx.strokeStyle = "rgba(14,17,36,0.85)";
      ctx.strokeText(text, x, top);
      ctx.fillStyle = color;
      ctx.fillText(text, x, top);
    }
    ctx.globalAlpha = 1;
  }
}
