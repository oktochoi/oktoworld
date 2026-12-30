import { KIND } from "./bullets.ts";
import { DT, H, PLAYER, W } from "./rules.ts";
import { level } from "./upgrades.ts";
import type { Input, World } from "./world.ts";
import type { Mob } from "./foe.ts";

/** 저절로 도는 무기들의 남은 시간과 자리. */
export interface Gear {
  missile: number;
  laser: number;
  blade: number;
  strike: number;
  orbit: number;
  touch: number[];
  drones: { x: number; y: number; angle: number; cool: number }[];
  shots: number;
}
export const createGear = (): Gear => ({ missile: 1, laser: 2, blade: 0.5, strike: 3, orbit: 0, touch: [], drones: [], shots: 0 });
export const ORBIT = 76;

/** 누른 것에 따라 나가는 무기. */
export function fire(world: World, input: Input) {
  const { player: p, stats: s, build, bullets, gear } = world;
  const might = world.might;
  p.fire -= DT;
  if (input.fire && p.fire <= 0) {
    // 남은 시간을 버리지 않고 이어 세어야 빠르기가 걸음 크기에 묶이지 않는다.
    p.fire = Math.max(-DT, p.fire) + 1 / s.rate;
    const n = 1 + level(build, "multishot");
    const damage = might * 0.85 ** (n - 1);
    const boom = level(build, "explosion");
    const burst = boom && ++gear.shots % (8 - boom) === 0 ? 70 + boom * 14 : 0;
    for (let i = 0; i < n; i++) {
      const a = p.aim + (i - (n - 1) / 2) * 0.095;
      const side = (i - (n - 1) / 2) * 7;
      bullets.add(p.x + Math.cos(a) * 22 - Math.sin(a) * side, p.y + Math.sin(a) * 22 + Math.cos(a) * side, Math.cos(a) * s.velocity, Math.sin(a) * s.velocity, { kind: KIND.shot, damage, r: 5, life: 1.8, pierce: level(build, "piercing"), bounce: level(build, "ricochet"), burst });
    }
    world.emit("shoot", p.x + Math.cos(p.aim) * 24, p.y + Math.sin(p.aim) * 24, { angle: p.aim, v: n });
  } else if (p.fire < 0) p.fire = 0;

  if (input.special && p.special <= 0) {
    const over = level(build, "overcharge");
    p.special = PLAYER.specialCooldown * (1 - over * 0.1);
    bullets.add(p.x + Math.cos(p.aim) * 26, p.y + Math.sin(p.aim) * 26, Math.cos(p.aim) * 520, Math.sin(p.aim) * 520, { kind: KIND.special, damage: might * 5 * (1 + over * 0.4), r: 15, life: 1.1 });
    world.emit("special", p.x, p.y, { angle: p.aim });
  }
  if (input.skill && p.skill <= 0) {
    const n = level(build, "pulse");
    const r = 150 + n * 26;
    p.skill = s.skillCooldown;
    world.wipe(p.x, p.y, r);
    world.burst(p.x, p.y, r, might * (2 + n), "pulse");
    for (const t of world.targets()) {
      const dx = t.x - p.x;
      const dy = t.y - p.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d > r + t.r) continue;
      if ("form" in t) {
        t.kx += (dx / d) * 420;
        t.ky += (dy / d) * 420;
      } else {
        t.vx += (dx / d) * 600;
        t.vy += (dy / d) * 600;
      }
    }
    world.emit("pulse", p.x, p.y, { v: r });
  }
  if (input.alt && p.alt <= 0) {
    p.alt = PLAYER.altCooldown;
    const left = 2.6 + level(build, "decoy") * 0.8;
    world.devices.push({ kind: "decoy", x: p.x, y: p.y, r: 120, left, max: left, damage: might * 2 * level(build, "decoy"), eaten: 0 });
    world.emit("decoy", p.x, p.y);
  }
}

export function onDash(world: World) {
  const { player: p, build } = world;
  const mines = level(build, "mines");
  if (mines) world.devices.push({ kind: "mine", x: p.x, y: p.y, r: 80, left: 8, max: 8, damage: world.might * (2 + mines), eaten: 0 });
  if (world.has("thunder")) {
    // 지나갈 길 전체에 번개가 떨어진다. 길은 한 점씩 시차를 두고 켜진다.
    const reach = PLAYER.dashSpeed * PLAYER.dashTime;
    for (let i = 1; i <= 4; i++) world.devices.push({ kind: "strike", x: p.x + p.dashX * reach * (i / 4) * 1.3, y: p.y + p.dashY * reach * (i / 4) * 1.3, r: 84, left: 0.05 + i * 0.05, max: 0.3, damage: world.might * 1.5, eaten: 0 });
  }
}

/** 저절로 도는 무기와 놓아 둔 것. slow는 적의 시간이다. */
export function arm(world: World, slow: number) {
  const { player: p, build, gear, bullets } = world;
  const might = world.might;

  const homing = level(build, "homing");
  if (homing && (gear.missile -= DT) <= 0) {
    gear.missile = 2.6 - homing * 0.3;
    const storm = world.has("missilestorm");
    const n = storm ? 6 : 1 + Math.floor(homing / 2);
    for (let i = 0; i < n; i++) {
      const a = p.aim + Math.PI + (i - (n - 1) / 2) * (storm ? 0.5 : 0.7);
      bullets.add(p.x, p.y, Math.cos(a) * 430, Math.sin(a) * 430, { kind: KIND.missile, damage: might * (1.3 + homing * 0.1), r: 7, life: storm ? 4 : 2.6, burst: storm ? 54 : 0 });
    }
  }
  const laser = level(build, "laser");
  if (laser && (gear.laser -= DT) <= 0) {
    const target = world.nearest(p.x, p.y);
    if (target) {
      gear.laser = 4.4 - laser * 0.5;
      const path = beam(world, p.x, p.y, Math.atan2(target.y - p.y, target.x - p.x), world.has("prism") ? 4 : 0);
      sear(world, path, might * (2.4 + laser * 0.8));
      world.emit("laser", p.x, p.y, { path });
    }
  }
  const blade = level(build, "blade");
  if (blade && (gear.blade -= DT) <= 0) {
    const target = world.nearest(p.x, p.y, 125);
    if (target) {
      gear.blade = 1.5 - blade * 0.2;
      const angle = Math.atan2(target.y - p.y, target.x - p.x);
      for (const t of world.targets()) if (Math.hypot(t.x - p.x, t.y - p.y) - t.r < 125) world.strike(t, might * (1.6 + blade * 0.5), "blade", t.x, t.y);
      world.wipe(p.x + Math.cos(angle) * 60, p.y + Math.sin(angle) * 60, 62);
      world.emit("slash", p.x, p.y, { angle, v: 125 });
    }
  }
  const orbit = level(build, "orbit");
  gear.orbit += 2.7 * DT;
  while (gear.touch.length < orbit) gear.touch.push(0);
  for (let i = 0; i < orbit; i++) {
    const a = gear.orbit + (i / orbit) * 2 * Math.PI;
    const x = p.x + Math.cos(a) * ORBIT;
    const y = p.y + Math.sin(a) * ORBIT;
    world.wipe(x, y, 15);
    if ((gear.touch[i] -= DT) > 0) continue;
    const hit = world.nearest(x, y, 14);
    if (!hit) continue;
    if (world.has("satellites")) {
      gear.touch[i] = 0.7;
      world.explode(x, y, 78, might * 1.7);
    } else {
      gear.touch[i] = 0.35;
      world.strike(hit, might * 0.9, "orbit", x, y);
    }
  }
  const drones = level(build, "drone");
  while (gear.drones.length < drones) gear.drones.push({ x: p.x, y: p.y, angle: 0, cool: gear.drones.length * 0.2 });
  gear.drones.forEach((d, i) => {
    const side = i % 2 ? 1 : -1;
    const back = 34 + Math.floor(i / 2) * 26;
    const tx = p.x - Math.cos(p.aim) * back * 0.5 - Math.sin(p.aim) * side * back;
    const ty = p.y - Math.sin(p.aim) * back * 0.5 + Math.cos(p.aim) * side * back;
    d.x += (tx - d.x) * Math.min(1, 9 * DT);
    d.y += (ty - d.y) * Math.min(1, 9 * DT);
    const target = world.nearest(d.x, d.y);
    if (!target) return;
    d.angle = Math.atan2(target.y - d.y, target.x - d.x);
    if ((d.cool -= DT) <= 0) {
      d.cool = 0.75;
      bullets.add(d.x, d.y, Math.cos(d.angle) * 620, Math.sin(d.angle) * 620, { kind: KIND.drone, damage: might * 0.55, r: 4, life: 1.6 });
    }
  });
  if (world.has("strike") && (gear.strike -= DT) <= 0) {
    gear.strike = 4.5;
    const f = world.foe;
    // 내리꽂히는 데 0.6초가 걸리므로 가던 쪽으로 조금 앞을 겨눈다.
    world.devices.push({ kind: "strike", x: f.x + f.vx * 0.5, y: f.y + f.vy * 0.5, r: 105, left: 0.6, max: 0.6, damage: might * (3 + drones), eaten: 1 });
  }

  for (let i = world.devices.length - 1; i >= 0; i--) {
    const d = world.devices[i];
    d.left -= DT;
    if (d.kind === "hole") {
      d.eaten += world.wipe(d.x, d.y, d.r * 0.55);
      for (let k = 0; k < bullets.count; k++) {
        if (bullets.kind[k] < 10) continue;
        const dx = d.x - bullets.x[k];
        const dy = d.y - bullets.y[k];
        const far = Math.hypot(dx, dy);
        if (far > d.r * 2 || far < 1) continue;
        bullets.vx[k] += (dx / far) * 900 * slow;
        bullets.vy[k] += (dy / far) * 900 * slow;
      }
      if (Math.floor((d.left + DT) * 5) !== Math.floor(d.left * 5)) world.burst(d.x, d.y, d.r, d.damage, "blackhole");
      if (d.left <= 0 && world.has("supernova")) {
        world.emit("explosion", d.x, d.y, { v: 210 });
        world.burst(d.x, d.y, 210, might * (4 + Math.min(8, d.eaten * 0.12)), "blackhole");
      }
    } else if (d.kind === "mine") {
      const near = world.nearest(d.x, d.y, 26);
      if (near) {
        d.left = 0;
        world.emit("explosion", d.x, d.y, { v: d.r });
        world.burst(d.x, d.y, d.r, d.damage, "mine");
      }
    } else if (d.left <= 0) {
      if (d.kind === "strike") {
        world.emit("strike", d.x, d.y, { v: d.r });
        world.burst(d.x, d.y, d.r, d.damage, d.eaten ? "strike" : "lightning");
        world.wipe(d.x, d.y, d.r);
      } else if (d.damage > 0) {
        world.emit("explosion", d.x, d.y, { v: d.r });
        world.burst(d.x, d.y, d.r, d.damage, "decoy");
      }
    }
    if (d.left <= 0) world.devices.splice(i, 1);
  }
  world.mobs = world.mobs.filter((m: Mob) => m.hp > 0);
}

/** 벽에서 bounces번 꺾이는 광선의 길. */
function beam(world: World, x: number, y: number, angle: number, bounces: number) {
  const path = [x, y];
  let dx = Math.cos(angle);
  let dy = Math.sin(angle);
  for (let k = 0; k <= bounces; k++) {
    // 플레이어의 광선은 구조물을 지나고 바깥 벽에서만 꺾인다.
    const tx = dx > 0 ? (W - x) / dx : dx < 0 ? -x / dx : 1e9;
    const ty = dy > 0 ? (H - y) / dy : dy < 0 ? -y / dy : 1e9;
    const t = Math.min(tx, ty);
    x = Math.min(W, Math.max(0, x + dx * t));
    y = Math.min(H, Math.max(0, y + dy * t));
    path.push(x, y);
    if (tx < ty) dx = -dx;
    else dy = -dy;
  }
  return path;
}
function sear(world: World, path: readonly number[], damage: number) {
  for (let k = 0; k + 3 < path.length; k += 2) {
    for (const t of world.targets()) {
      const dx = path[k + 2] - path[k];
      const dy = path[k + 3] - path[k + 1];
      const u = Math.max(0, Math.min(1, ((t.x - path[k]) * dx + (t.y - path[k + 1]) * dy) / (dx * dx + dy * dy || 1)));
      const x = path[k] + dx * u;
      const y = path[k + 1] + dy * u;
      if (Math.hypot(t.x - x, t.y - y) < t.r + 14) world.strike(t, damage, "laser", x, y);
    }
  }
}
