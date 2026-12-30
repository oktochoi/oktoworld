import { FONT, RGB, plate, rgba, shine, type Rgb } from "./palette.ts";

const MOST = 900;
const STRIDE = 7;
interface Fade {
  age: number;
  life: number;
}
interface Ring extends Fade {
  x: number;
  y: number;
  from: number;
  to: number;
  color: Rgb;
  width: number;
}
interface Text extends Fade {
  x: number;
  y: number;
  text: string;
  color: string;
  size: number;
  drift: number;
}
interface Bolt extends Fade {
  path: number[];
  color: Rgb;
  width: number;
  rough: boolean;
}
interface Slash extends Fade {
  x: number;
  y: number;
  angle: number;
  r: number;
}
interface Chunk extends Fade {
  x: number;
  y: number;
  vx: number;
  vy: number;
  turn: number;
  spin: number;
  shape: number[];
  color: string;
}
interface Flash extends Fade {
  x: number;
  y: number;
  r: number;
  color: Rgb;
}
/** 불꽃은 미리 잡아 둔 배열을 돌려 쓰고, 나머지는 수에 상한을 둔다. */
export class Effects {
  private readonly at = new Float32Array(MOST * STRIDE);
  private readonly tint = new Uint8Array(MOST);
  private readonly palette: Rgb[] = [RGB.white, RGB.player, RGB.foe, RGB.energy, RGB.gold, RGB.heal, RGB.ember, RGB.metal, RGB.frost];
  private next = 0;
  private rings: Ring[] = [];
  private texts: Text[] = [];
  private bolts: Bolt[] = [];
  private slashes: Slash[] = [];
  private chunks: Chunk[] = [];
  private flashes: Flash[] = [];
  /** 0~1. 움직임 줄이기에서는 줄인다. */
  amount = 1;

  /** angle이 있으면 그쪽으로 spread만큼 벌어져 튄다. */
  spark(x: number, y: number, count: number, color: Rgb, speed: number, life = 0.4, angle?: number, spread = 0.7) {
    const tint = Math.max(0, this.palette.indexOf(color));
    for (let i = 0; i < Math.ceil(count * this.amount); i++) {
      const k = this.next;
      this.next = (k + 1) % MOST;
      const a = angle === undefined ? Math.random() * 6.283 : angle + (Math.random() - 0.5) * 2 * spread;
      const v = speed * (0.3 + Math.random() * 0.9);
      const l = life * (0.5 + Math.random() * 0.8);
      this.at.set([x, y, Math.cos(a) * v, Math.sin(a) * v, l, l, 1.4 + Math.random() * 1.6], k * STRIDE);
      this.tint[k] = tint;
    }
  }
  private push<T>(list: T[], item: T, most: number) {
    if (list.length >= most) list.shift();
    list.push(item);
  }
  ring(x: number, y: number, from: number, to: number, color: Rgb, life = 0.45, width = 4) {
    this.push(this.rings, { x, y, from, to, color, width, life, age: 0 }, 40);
  }
  text(x: number, y: number, text: string, color: string, size: number) {
    this.push(this.texts, { x, y, text, color, size, drift: (Math.random() - 0.5) * 40, life: 0.75, age: 0 }, 36);
  }
  bolt(path: number[], color: Rgb, width: number, life = 0.22, rough = false) {
    this.push(this.bolts, { path, color, width, rough, life, age: 0 }, 30);
  }
  slash(x: number, y: number, angle: number, r: number) {
    this.push(this.slashes, { x, y, angle, r, life: 0.22, age: 0 }, 8);
  }
  flash(x: number, y: number, r: number, color: Rgb, life = 0.18) {
    this.push(this.flashes, { x, y, r, color, life, age: 0 }, 60);
  }
  /** 떨어져 나가는 쇳조각. */
  debris(x: number, y: number, count: number, speed: number, angle?: number, color = "#59628F") {
    for (let i = 0; i < Math.ceil(count * (0.4 + 0.6 * this.amount)); i++) {
      const a = angle === undefined ? Math.random() * 6.283 : angle + (Math.random() - 0.5) * 1.2;
      const v = speed * (0.4 + Math.random() * 0.8);
      const s = 4 + Math.random() * 9;
      this.push(this.chunks, { x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, turn: Math.random() * 6, spin: (Math.random() - 0.5) * 14, shape: [s, 0, s * 0.2, s * 0.7, -s, s * 0.3, -s * 0.6, -s * 0.6], color, life: 0.7 + Math.random() * 0.7, age: 0 }, 90);
    }
  }
  clear() {
    this.at.fill(0);
    this.rings = [];
    this.texts = [];
    this.bolts = [];
    this.slashes = [];
    this.chunks = [];
    this.flashes = [];
  }
  update(dt: number) {
    const { at } = this;
    const drag = Math.exp(-3.4 * dt);
    for (let k = 0; k < at.length; k += STRIDE) {
      if (at[k + 4] <= 0) continue;
      at[k + 4] -= dt;
      at[k] += at[k + 2] * dt;
      at[k + 1] += at[k + 3] * dt;
      at[k + 2] *= drag;
      at[k + 3] *= drag;
    }
    for (const c of this.chunks) {
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.vx *= Math.exp(-2.6 * dt);
      c.vy *= Math.exp(-2.6 * dt);
      c.turn += c.spin * dt;
    }
    const live = (item: Fade) => (item.age += dt) < item.life;
    this.rings = this.rings.filter(live);
    this.texts = this.texts.filter(live);
    this.bolts = this.bolts.filter(live);
    this.slashes = this.slashes.filter(live);
    this.chunks = this.chunks.filter(live);
    this.flashes = this.flashes.filter(live);
  }
  /** 적탄 아래에 깔리는 것. 폭발이 탄환을 가리지 않게 한다. */
  under(ctx: CanvasRenderingContext2D) {
    for (const f of this.flashes) shine(ctx, f.x, f.y, f.r * (0.7 + 0.3 * (f.age / f.life)), f.color, 1 - f.age / f.life);
    ctx.globalCompositeOperation = "lighter";
    for (const r of this.rings) {
      const u = r.age / r.life;
      const eased = 1 - (1 - u) ** 3;
      ctx.strokeStyle = rgba(r.color, (1 - u) * 0.85);
      ctx.lineWidth = r.width * (1 - u * 0.7);
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.from + (r.to - r.from) * eased, 0, 7);
      ctx.stroke();
    }
    for (const s of this.slashes) {
      const u = s.age / s.life;
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(s.angle - 1.5 + u * 2.4);
      ctx.fillStyle = rgba(RGB.energy, (1 - u) * 0.85);
      ctx.beginPath();
      ctx.arc(0, 0, s.r, -0.2, 1.5);
      ctx.arc(-s.r * 0.12, -s.r * 0.1, s.r * 0.86, 1.4, -0.1, true);
      ctx.fill();
      ctx.restore();
    }
    ctx.globalCompositeOperation = "source-over";
    for (const c of this.chunks) {
      ctx.save();
      ctx.globalAlpha = 1 - (c.age / c.life) ** 3;
      ctx.translate(c.x, c.y);
      ctx.rotate(c.turn);
      plate(ctx, c.shape, c.color, "rgba(255,120,140,0.7)", 1);
      ctx.restore();
    }
    ctx.lineCap = "round";
    ctx.globalCompositeOperation = "lighter";
    for (const b of this.bolts) {
      const u = 1 - b.age / b.life;
      const line = () => {
        ctx.beginPath();
        ctx.moveTo(b.path[0], b.path[1]);
        for (let k = 2; k < b.path.length; k += 2) {
          if (b.rough) {
            const [x0, y0, x1, y1] = [b.path[k - 2], b.path[k - 1], b.path[k], b.path[k + 1]];
            const n = Math.max(2, Math.round(Math.hypot(x1 - x0, y1 - y0) / 26));
            for (let j = 1; j < n; j++) ctx.lineTo(x0 + ((x1 - x0) * j) / n + (Math.random() - 0.5) * 16, y0 + ((y1 - y0) * j) / n + (Math.random() - 0.5) * 16);
          }
          ctx.lineTo(b.path[k], b.path[k + 1]);
        }
        ctx.stroke();
      };
      ctx.strokeStyle = rgba(b.color, 0.35 * u);
      ctx.lineWidth = b.width * 2.4;
      line();
      ctx.strokeStyle = rgba(b.color, 0.9 * u);
      ctx.lineWidth = b.width;
      line();
      ctx.strokeStyle = `rgba(255,255,255,${u})`;
      ctx.lineWidth = Math.max(1, b.width * 0.35);
      line();
    }
    const { at } = this;
    for (let t = 0; t < this.palette.length; t++) {
      let any = false;
      for (let k = 0; k < MOST; k++) {
        const o = k * STRIDE;
        if (at[o + 4] <= 0 || this.tint[k] !== t) continue;
        if (!any) {
          ctx.strokeStyle = rgba(this.palette[t], 0.95);
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          any = true;
        }
        const len = 0.012 + 0.03 * (at[o + 4] / at[o + 5]);
        ctx.moveTo(at[o], at[o + 1]);
        ctx.lineTo(at[o] - at[o + 2] * len - 0.5, at[o + 1] - at[o + 3] * len);
      }
      if (any) ctx.stroke();
    }
    ctx.globalCompositeOperation = "source-over";
  }
  over(ctx: CanvasRenderingContext2D) {
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    for (const t of this.texts) {
      const u = t.age / t.life;
      const pop = u < 0.15 ? 0.6 + (u / 0.15) * 0.6 : 1.2 - Math.min(0.2, (u - 0.15) * 1.2);
      ctx.globalAlpha = u > 0.6 ? 1 - (u - 0.6) / 0.4 : 1;
      ctx.font = `800 ${t.size * pop}px ${FONT}`;
      const x = t.x + t.drift * u;
      const y = t.y - 34 * (1 - (1 - u) ** 2);
      ctx.strokeStyle = "rgba(6,8,18,0.85)";
      ctx.lineWidth = 4;
      ctx.strokeText(t.text, x, y);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, x, y);
    }
    ctx.globalAlpha = 1;
  }
}
