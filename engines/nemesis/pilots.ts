import { createRandom, type Random } from "../random.ts";
import { intercept } from "./aim.ts";
import { glow } from "./arenas.ts";
import { hostile } from "./bullets.ts";
import { H, PLAYER, W } from "./rules.ts";
import type { Input, World } from "./world.ts";

/** 저절로 겨누기. 가장 가까운 적이 지금 빠르기로 갈 자리를 겨눈다. 게임의 자동 조준도 이것을 쓴다. */
export function autoAim(world: World) {
  const p = world.player;
  const target = world.nearest(p.x, p.y) ?? world.foe;
  const rx = target.x - p.x;
  const ry = target.y - p.y;
  const t = Math.max(0, intercept(rx, ry, target.vx, target.vy, world.stats.velocity));
  return Math.atan2(ry + target.vy * t, rx + target.vx * t);
}

/** 실험에 쓰는 모의 플레이어. 사람의 기록이 아니다. */
export const PILOTS = [
  { id: "random", name: "무작위 이동", about: "0.3초마다 아무 쪽으로나 간다" },
  { id: "straight", name: "일정한 방향", about: "한쪽으로 가다 벽에 닿으면 돌아선다" },
  { id: "circle", name: "반복 원형", about: "적을 가운데 두고 시계 방향으로 돈다" },
  { id: "rightward", name: "고정 회피", about: "서 있다가 공격을 받으면 늘 오른쪽으로 피한다" },
  { id: "aggressive", name: "공격적", about: "바짝 붙어 좌우로 흔든다" },
  { id: "defensive", name: "방어적", about: "멀리 떨어져 물러난다" },
  { id: "switcher", name: "중간에 바꿈", about: "25초까지는 시계 방향, 그 뒤로는 반대로 돈다" },
  { id: "careful", name: "신중한 회피", about: "0.5초 앞의 위험을 견주어 가장 안전한 쪽으로 간다" },
] as const;
export type PilotId = (typeof PILOTS)[number]["id"];

export class Pilot {
  private readonly random: Random;
  private readonly input: Input = { x: 0, y: 0, aim: 0, fire: true, special: true, dash: false, skill: false, alt: false };
  private clock = 0;
  private turn = 1;
  private side = 1;
  private hold = 0;
  readonly id: PilotId;
  /** 겨누기의 흔들림(라디안). */
  readonly shake: number;
  constructor(id: PilotId, seed: number, shake = 0.05) {
    this.id = id;
    this.random = createRandom(seed ^ 0x5bd1e995);
    this.shake = shake;
  }
  read(world: World): Input {
    const { input, random } = this;
    const p = world.player;
    const f = world.foe;
    const dx = f.x - p.x;
    const dy = f.y - p.y;
    const d = Math.hypot(dx, dy) || 1;
    const ux = dx / d;
    const uy = dy / d;
    this.clock--;
    input.aim = autoAim(world) + random.gauss() * this.shake;
    input.dash = false;
    /** 적을 끼고 돈다. side가 1이면 시계 방향. */
    const orbit = (side: number, keep: number) => {
      const pull = Math.max(-1, Math.min(1, (d - keep) / 80));
      input.x = ux * pull + uy * side;
      input.y = uy * pull - ux * side;
      if (p.x < 60 || p.x > W - 60 || p.y < 60 || p.y > H - 60) {
        input.x += (W / 2 - p.x) / 400;
        input.y += (H / 2 - p.y) / 250;
      }
    };
    switch (this.id) {
      case "random":
        if (this.clock <= 0) {
          this.clock = 18;
          const a = random() * 6.283;
          const still = random() < 0.15;
          input.x = still ? 0 : Math.cos(a);
          input.y = still ? 0 : Math.sin(a);
          input.dash = random() < 0.05;
        }
        break;
      case "straight":
        if (p.x < 50) this.turn = 1;
        if (p.x > W - 50) this.turn = -1;
        input.x = this.turn;
        input.y = 0;
        break;
      case "circle":
        orbit(1, 300);
        break;
      case "switcher":
        orbit(world.tally.time < 25 ? 1 : -1, 300);
        break;
      case "rightward": {
        // 경고가 켜지고 0.2초 뒤에 0.6초 동안 적을 마주 본 오른쪽으로 간다.
        const cast = world.casts.find((c) => !c.done && c.part >= 1 && c.part < 3);
        if (cast && this.hold <= 0 && this.clock <= 0) this.hold = 48;
        if (this.hold > 0) this.hold--;
        const go = this.hold > 0 && this.hold <= 36;
        if (this.hold === 1) this.clock = 20;
        input.x = go ? -uy : 0;
        input.y = go ? ux : 0;
        break;
      }
      case "aggressive":
        if (this.clock <= 0) {
          this.clock = 24 + random.int(30);
          this.side = random() < 0.5 ? 1 : -1;
          input.dash = d > 260 && random() < 0.4;
        }
        orbit(this.side, 130);
        break;
      case "defensive":
        if (this.clock <= 0) {
          this.clock = 70 + random.int(60);
          if (random() < 0.35) this.side *= -1;
        }
        orbit(this.side, 520);
        break;
      case "careful":
        this.careful(world);
        break;
    }
    return input;
  }

  /** 화면에 보이는 탄환과 바닥 표시만 보고 여덟 방향과 제자리를 견준다. */
  private careful(world: World) {
    const { input } = this;
    // 사람처럼 0.13초에 한 번만 생각을 바꾼다.
    if (this.clock > 0) return;
    this.clock = 8;
    const p = world.player;
    const b = world.bullets;
    const speed = world.stats.speed;
    const near: number[] = [];
    for (let i = 0; i < b.count; i++) if (hostile(b.kind[i]) && Math.abs(b.x[i] - p.x) < 260 && Math.abs(b.y[i] - p.y) < 260) near.push(i);
    let best = Infinity;
    let choice = [0, 0];
    for (let k = 0; k < 9; k++) {
      const wx = k < 8 ? Math.cos((k * Math.PI) / 4) : 0;
      const wy = k < 8 ? Math.sin((k * Math.PI) / 4) : 0;
      let cost = 0;
      for (const t of [0.12, 0.25, 0.4, 0.6]) {
        const x = p.x + wx * speed * t;
        const y = p.y + wy * speed * t;
        for (const i of near) {
          const gap = Math.hypot(b.x[i] + b.vx[i] * t - x, b.y[i] + b.vy[i] * t - y) - b.r[i] - PLAYER.hit;
          if (gap < 30) cost += gap < 4 ? 6 : (30 - gap) / 12;
        }
        for (const z of world.dangers) {
          if (z.warn > t + 0.2) continue;
          if (z.kind === "sweep") {
            // 도는 광선은 t초 뒤의 각도로 본다.
            const turn = z.angle + z.spin * Math.max(0, t - Math.max(0, z.warn));
            for (let k = 0; k < z.arms; k++) {
              const a = turn + (k / z.arms) * 2 * Math.PI;
              if (line(x, y, [z.x, z.y, z.x + Math.cos(a) * 1500, z.y + Math.sin(a) * 1500]) < z.r + 34) cost += 5;
            }
            continue;
          }
          const gap = z.kind === "blast" || z.kind === "well" || z.kind === "mine" ? Math.hypot(z.x - x, z.y - y) - (z.kind === "well" ? 80 : z.r) : z.path.length ? line(x, y, z.path) - z.r : 99;
          if (gap < 26) cost += 5;
        }
        for (const z of world.arena.zones) if (z.kind === "hazard" && glow(z, world.clock) > 0 && Math.hypot(z.x - x, z.y - y) < z.r + 12) cost += 4;
        const bar = world.arena.barrier;
        if (bar && Math.hypot(bar.x - x, bar.y - y) < bar.length + 24) cost += 1.5;
        if (x < 30 || x > W - 30 || y < 30 || y > H - 30) cost += 1;
      }
      const x = p.x + wx * 90;
      const y = p.y + wy * 90;
      const d = Math.hypot(world.foe.x - x, world.foe.y - y);
      cost += Math.abs(d - 340) / 260 + (d < 140 ? 3 : 0) + Math.hypot(x - W / 2, y - H / 2) / 900;
      if (wx === input.x && wy === input.y) cost -= 0.15;
      if (cost < best) {
        best = cost;
        choice = [wx, wy];
      }
    }
    [input.x, input.y] = choice;
    input.dash = best > 7 && p.charges > 0;
    input.skill = near.length > 14 || (near.length > 6 && p.hp < world.stats.maxHp * 0.4);
    input.alt = p.hp < world.stats.maxHp * 0.6;
  }
}
function line(x: number, y: number, path: readonly number[]) {
  let least = Infinity;
  for (let k = 0; k + 3 < path.length; k += 2) {
    const dx = path[k + 2] - path[k];
    const dy = path[k + 3] - path[k + 1];
    const t = Math.max(0, Math.min(1, ((x - path[k]) * dx + (y - path[k + 1]) * dy) / (dx * dx + dy * dy || 1)));
    least = Math.min(least, Math.hypot(x - path[k] - dx * t, y - path[k + 1] - dy * t));
  }
  return least;
}
