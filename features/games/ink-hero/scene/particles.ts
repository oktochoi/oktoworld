import { star } from "./octo.ts";
import { X, Y, type Frame } from "./paint.ts";

export type Bit = "dust" | "spark" | "water" | "shard" | "star" | "heart" | "ribbon" | "ring" | "ink" | "smoke";
interface One {
  kind: Bit;
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  size: number;
  turn: number;
  spin: number;
  color: string;
  fall: number;
}
const MOST = 260;
const TAU = Math.PI * 2;
/** 조각들. 정해진 수만큼 만들어 두고 돌려쓴다. */
export class Particles {
  private readonly pool: One[] = [];
  private next = 0;
  /** 1보다 작으면 그만큼 덜 뿌린다. */
  amount = 1;
  add(kind: Bit, x: number, y: number, o: Partial<One> = {}) {
    const one = (this.pool[this.next] ??= {} as One);
    this.next = (this.next + 1) % MOST;
    Object.assign(one, { kind, x, y, vx: 0, vy: 0, age: 0, life: 0.6, size: 0.1, turn: Math.random() * TAU, spin: 0, color: "#fff", fall: 0 }, o);
  }
  burst(kind: Bit, x: number, y: number, n: number, speed: number, o: Partial<One> = {}, up = 0) {
    for (let i = 0; i < n * this.amount; i++) {
      const [a, v] = [Math.random() * TAU, speed * (0.4 + Math.random() * 0.6)];
      this.add(kind, x, y, { vx: Math.cos(a) * v, vy: Math.sin(a) * v + up, spin: (Math.random() - 0.5) * 12, ...o, life: (o.life ?? 0.6) * (0.7 + Math.random() * 0.6), size: (o.size ?? 0.1) * (0.6 + Math.random() * 0.7) });
    }
  }
  clear() {
    for (const p of this.pool) p.age = p.life;
  }
  draw(c: CanvasRenderingContext2D, f: Frame, dt: number) {
    for (const p of this.pool) {
      if (p.age >= p.life) continue;
      p.age += dt;
      const k = Math.min(1, p.age / p.life);
      p.vy -= p.fall * dt;
      const drag = Math.exp(-dt * (p.kind === "ribbon" ? 1.6 : p.kind === "water" ? 0.4 : 2.4));
      p.vx *= drag;
      p.vy *= p.fall ? 1 : drag;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.turn += p.spin * dt;
      const [x, y, s] = [X(f, p.x), Y(f, p.y), p.size * f.s];
      c.globalAlpha = p.kind === "ring" ? (1 - k) * 0.8 : Math.min(1, (1 - k) * 2.2);
      c.fillStyle = p.color;
      switch (p.kind) {
        case "ring":
          c.strokeStyle = p.color;
          c.lineWidth = Math.max(1, s * 0.16 * (1 - k));
          c.beginPath();
          c.arc(x, y, s * (0.3 + k * 1.3), 0, TAU);
          c.stroke();
          break;
        case "star":
          star(c, x, y, s * (1 - k * 0.4), p.turn, 5, 0.52);
          c.fill();
          break;
        case "spark":
          star(c, x, y, s * (1 - k), p.turn, 4, 0.3);
          c.fill();
          break;
        case "heart":
          c.save();
          c.translate(x + Math.sin(p.age * 5 + p.turn) * s * 0.4, y);
          c.scale(s, s);
          c.beginPath();
          c.moveTo(0, 0.7);
          c.bezierCurveTo(-1.4, -0.2, -0.6, -1.1, 0, -0.4);
          c.bezierCurveTo(0.6, -1.1, 1.4, -0.2, 0, 0.7);
          c.fill();
          c.restore();
          break;
        case "ribbon":
          c.save();
          c.translate(x, y);
          c.rotate(p.turn);
          c.scale(1, Math.sin(p.age * 11 + p.turn));
          c.fillRect(-s / 2, -s / 4, s, s / 2);
          c.restore();
          break;
        case "shard":
          c.save();
          c.translate(x, y);
          c.rotate(p.turn);
          c.beginPath();
          c.moveTo(-s, s * 0.5);
          c.lineTo(0, -s);
          c.lineTo(s * 0.8, s * 0.6);
          c.fill();
          c.restore();
          break;
        case "dust":
        case "smoke":
          c.globalAlpha *= 0.55;
          c.beginPath();
          c.arc(x, y, s * (0.6 + k * 0.9), 0, TAU);
          c.fill();
          break;
        default:
          c.beginPath();
          c.arc(x, y, s * (1 - k * 0.5), 0, TAU);
          c.fill();
      }
    }
    c.globalAlpha = 1;
  }
}
