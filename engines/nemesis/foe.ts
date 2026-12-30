import { buildArena } from "./arenas.ts";
import { ATTACKS, attackIndex, type AimId, type AttackId } from "./attacks.ts";
import { KIND } from "./bullets.ts";
import { N, IDLE } from "./markov.ts";
import { FORMS, H, PLAYER, W, formOf, isBoss, tier } from "./rules.ts";
import type { Action } from "./utility.ts";
import { level, type UpgradeId } from "./upgrades.ts";
import type { World } from "./world.ts";

export interface Foe {
  readonly id: 0;
  form: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** 밀려나는 빠르기. */
  kx: number;
  ky: number;
  r: number;
  angle: number;
  hp: number;
  max: number;
  shield: number;
  shieldMax: number;
  shieldCool: number;
  shieldLeft: number;
  slow: number;
  hurt: number;
  stun: number;
  /** 고비마다 1씩 오른다. */
  phase: number;
  /** 모습을 바꾸는 동안에는 맞지도 쏘지도 않는다. */
  morph: number;
  /** 순간이동으로 사라져 있는 남은 시간. */
  fade: number;
  plates: number[];
  plateMax: number;
  spin: number;
  /** 핵이 차오른 정도. */
  glow: number;
  rest: number;
  action: Action;
  moving: number;
  strafe: 1 | -1;
  cools: number[];
  /** 플레이어에게서 베낀 공격. */
  copied: AttackId[];
  rush: { vx: number; vy: number; left: number; cast: number; damage: number } | null;
  /** 최근 공격이 맞은 비율. */
  success: number;
}
export interface Mob {
  id: number;
  kind: "drone" | "clone";
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  hp: number;
  max: number;
  angle: number;
  cool: number;
  slow: number;
  hurt: number;
  state: number;
  clock: number;
  cast: number;
}
export interface Cast {
  id: number;
  attack: number;
  aim: AimId | null;
  /** 0 준비, 1 경고, 2 실행, 3 회복. */
  part: number;
  left: number;
  born: number;
  x: number;
  y: number;
  angle: number;
  /** 최대 체력에 대한 피해. */
  dealt: number;
  hits: number;
  shots: number;
  step: number;
  fired: boolean;
  done: boolean;
  power: number;
}
/** 그 모습이 되어야 쓰는 공격이라도 앞 단계의 것은 모두 이어 쓴다. */
const usableAt = (stage: number, i: number) => stage >= ATTACKS[i].from;
/** 플레이어의 능력과 짝이 되는 공격. 스무 번째 스테이지부터 베낀다. */
const COPY: Partial<Record<UpgradeId, AttackId>> = { multishot: "fan", laser: "beam", ricochet: "bounce", homing: "missile", explosion: "blast", lightning: "bolt", blackhole: "well", drone: "drone", mines: "mine", orbit: "ring" };

export function createFoe(world: World): Foe {
  const { stage } = world;
  const form = formOf(stage);
  const t = tier(stage);
  const hp = world.options.fixed?.hp ?? t.hp;
  const plates = [0, 0, 6, 0, 5, 6][form];
  const copied =
    stage < 20
      ? []
      : (Object.entries(COPY) as [UpgradeId, AttackId][])
          .filter(([id]) => level(world.build, id) > 0)
          .sort((a, b) => level(world.build, b[0]) - level(world.build, a[0]))
          .slice(0, 3)
          .map(([, attack]) => attack);
  return {
    id: 0, form, x: W / 2, y: 200, vx: 0, vy: 0, kx: 0, ky: 0, r: FORMS[form].r, angle: Math.PI / 2, hp, max: hp, shield: 0, shieldMax: hp * 0.09, shieldCool: 6, shieldLeft: 0, slow: 0, hurt: 0, stun: 0, phase: 0, morph: 0, fade: 0,
    plates: Array(plates).fill(hp * 0.05), plateMax: hp * 0.05, spin: 0, glow: 0, rest: 0.5, action: "flank", moving: 0, strafe: 1, cools: ATTACKS.map(() => 0), copied, rush: null, success: 0.3,
  };
}

export function stepFoe(world: World, dt: number) {
  const f = world.foe;
  const { mind, seen, random } = world;
  const t = world.tier;
  f.hurt = Math.max(0, f.hurt - dt);
  f.slow = Math.max(0, f.slow - dt * 0.25);
  f.spin += dt * (f.form === 2 ? 0.5 : 0.8) * (1 + f.phase * 0.4);
  f.shieldCool -= dt;
  for (let i = 0; i < f.cools.length; i++) f.cools[i] = Math.max(0, f.cools[i] - dt);
  if (f.shield > 0 && (f.shieldLeft -= dt) <= 0) f.shield = 0;

  if (f.morph > 0) {
    f.morph -= dt;
    f.vx = f.vy = 0;
    return;
  }
  if (turnPhase(world)) return;
  stepMobs(world, dt);
  if (f.fade > 0 && (f.fade -= dt) <= 0) appear(world);

  const to = Math.atan2(seen.y - f.y, seen.x - f.x);
  let turn = to - f.angle;
  turn -= Math.round(turn / (2 * Math.PI)) * 2 * Math.PI;
  f.angle += turn * Math.min(1, dt * (f.rush ? 0 : 6));

  const cast = world.casts.find((c) => !c.done);
  if (f.stun > 0) {
    f.stun -= dt;
    // 멎으면 준비하던 공격도 끊긴다. 쏘지 못한 공격이므로 성적에는 넣지 않는다.
    if (cast) cancel(world, cast);
    f.glow = 0;
    move(world, 0, 0, dt);
    return;
  }
  if (cast) stepCast(world, cast, dt);
  else {
    f.glow = Math.max(0, f.glow - dt * 3);
    f.rest -= dt;
    f.moving -= dt;
    if (f.rest <= 0 && f.moving <= 0 && f.fade <= 0) think(world);
  }
  if (f.rush) return rush(world, dt);
  if (Math.hypot(world.player.x - f.x, world.player.y - f.y) < f.r + PLAYER.hit && f.fade <= 0) world.hurt(11 * t.damage, "contact", -1, f.x, f.y);

  // 움직임: 고른 행동에 따라 가고 싶은 쪽을 정하고, 막힌 쪽은 스스로 피한다.
  const d = Math.hypot(seen.x - f.x, seen.y - f.y) || 1;
  const ux = (seen.x - f.x) / d;
  const uy = (seen.y - f.y) / d;
  const keep = mind.plan.keep;
  let along = f.action === "chase" ? 1 : f.action === "retreat" ? -1 : Math.max(-1, Math.min(1, (d - keep) / 140));
  let across = f.action === "flank" ? 1 : f.action === "chase" || f.action === "retreat" ? 0.25 : 0.55;
  if (f.form === 0) across *= 0.5;
  if (random() < dt * 0.35) f.strafe = f.strafe === 1 ? -1 : 1;
  if (d < f.r + PLAYER.body + 26) along = -0.6;
  // 바닥에 길을 그려 둔 공격은 그 자리에 서서 쏜다. 움직이면 보여 준 길과 어긋난다.
  const planted = cast && cast.part > 0 && cast.part < 3 && ["beam", "bolt", "charge"].includes(ATTACKS[cast.attack].id);
  if (planted) {
    f.vx = f.vy = f.kx = f.ky = 0;
    return;
  }
  const speed = FORMS[f.form].speed * (1 + f.phase * 0.12) * (1 - f.slow) * (f.action === "chase" ? 1.35 : 1) * (cast ? (cast.part === 2 ? 0.35 : 0.55) : 1) * Math.min(1.4, 0.9 + world.stage * 0.02);
  let wx = ux * along - uy * across * f.strafe;
  let wy = uy * along + ux * across * f.strafe;
  const far = Math.hypot(wx, wy);
  if (far > 1) {
    wx /= far;
    wy /= far;
  }
  const [sx, sy] = steer(world, wx, wy);
  move(world, sx * speed, sy * speed, dt);
}

/** 열여섯 방향 가운데 가고 싶은 쪽과 가깝고 앞이 트인 쪽을 고른다. */
function steer(world: World, wx: number, wy: number): [number, number] {
  const f = world.foe;
  const want = Math.hypot(wx, wy);
  if (want < 0.05) return [0, 0];
  let best = -Infinity;
  let out: [number, number] = [0, 0];
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * 2 * Math.PI;
    const dx = Math.cos(a);
    const dy = Math.sin(a);
    let score = (dx * wx + dy * wy) / want;
    for (const look of [40, 90]) {
      const x = f.x + dx * look;
      const y = f.y + dy * look;
      const m = f.r + 12;
      if (x < m || x > W - m || y < m || y > H - m) score -= 0.8;
      for (const b of world.arena.blocks) if (x > b.x - m && x < b.x + b.w + m && y > b.y - m && y < b.y + b.h + m) score -= 1.1;
    }
    if (score > best) {
      best = score;
      out = [dx * want, dy * want];
    }
  }
  return out;
}
function move(world: World, vx: number, vy: number, dt: number) {
  const f = world.foe;
  const k = 1 - Math.exp(-5 * dt);
  f.vx += (vx - f.vx) * k;
  f.vy += (vy - f.vy) * k;
  f.x += (f.vx + f.kx) * dt;
  f.y += (f.vy + f.ky) * dt;
  const ease = Math.exp(-7 * dt);
  f.kx *= ease;
  f.ky *= ease;
  world.settle(f, f.r);
}
function rush(world: World, dt: number) {
  const f = world.foe;
  const r = f.rush!;
  f.x += r.vx * dt;
  f.y += r.vy * dt;
  r.left -= dt;
  f.vx = r.vx;
  f.vy = r.vy;
  if (Math.hypot(world.player.x - f.x, world.player.y - f.y) < f.r + PLAYER.hit + 2) world.hurt(r.damage, "charge", r.cast, f.x - r.vx, f.y - r.vy);
  if (world.settle(f, f.r)) {
    world.emit("crash", f.x, f.y);
    f.stun = 1.1;
    f.rush = null;
    const cast = world.casts.find((c) => c.id === r.cast);
    if (cast) cast.done = true;
  } else if (r.left <= 0) f.rush = null;
  if (!f.rush) f.vx = f.vy = 0;
}

/** 보스는 체력 2/3과 1/3에서 모습을 바꾼다. */
function turnPhase(world: World) {
  const f = world.foe;
  if (!isBoss(world.stage) || f.phase >= 2 || f.hp > f.max * (f.phase ? 1 / 3 : 2 / 3)) return false;
  f.phase++;
  f.morph = 1.3;
  f.fade = 0;
  f.rush = null;
  for (const c of world.casts) c.done = true;
  world.dangers = [];
  world.wipe(f.x, f.y, 9999);
  // 떨어져 나간 장갑을 새로 두른다. 두 번째 고비에서는 절반만.
  f.plates = f.plates.map((_, i) => (f.phase === 1 || i % 2 === 0 ? f.plateMax : 0));
  f.rest = 0.4;
  if (f.form === 5) {
    const next = buildArena(world.stage, world.random);
    // 새 구조물이 서 있는 자리를 덮으면 밖으로 밀어낸다.
    world.arena = next;
    world.settle(world.player, PLAYER.body);
    world.settle(f, f.r);
    world.emit("terrain", W / 2, H / 2);
  }
  if (f.form === 3) spawnClones(world);
  world.emit("morph", f.x, f.y, { v: f.phase });
  return true;
}
function cancel(world: World, cast: Cast) {
  cast.done = true;
  for (let i = world.dangers.length - 1; i >= 0; i--) if (world.dangers[i].cast === cast.id && world.dangers[i].warn > 0) world.dangers.splice(i, 1);
}

function think(world: World) {
  const f = world.foe;
  const { mind, seen, random, behavior, bullets } = world;
  const d = Math.hypot(seen.x - f.x, seen.y - f.y);
  let danger = 0;
  for (let i = 0; i < bullets.count; i++) if (bullets.kind[i] < 10 && Math.abs(bullets.x[i] - f.x) < 220 && Math.abs(bullets.y[i] - f.y) < 220) danger++;
  const { action, attack } = mind.decide(
    {
      hp: f.hp / f.max,
      prey: seen.hp,
      distance: d / 1000,
      keep: mind.plan.keep / 1000,
      success: f.success,
      danger: Math.min(1, danger / 12),
      hidden: world.hidden(seen.x, seen.y),
      settled: Math.min(1, behavior.heat.hottest().share * 4),
      circling: Math.min(1, Math.abs(behavior.circling.value)),
      landed: seen.dashing,
      rests: behavior.rests.value,
      helpers: world.mobs.length,
      shieldReady: world.stage >= 10 && f.shieldCool <= 0,
    },
    (i) => usableAt(world.stage, i) && f.cools[i] <= 0 && (ATTACKS[i].id !== "drone" || world.mobs.length < 4) && (ATTACKS[i].id !== "mine" || world.dangers.filter((x) => x.kind === "mine").length < 8),
    random,
  );
  f.action = action;
  if (attack >= 0) return begin(world, attack);
  if (action === "shield") {
    f.shield = f.shieldMax;
    f.shieldLeft = 5;
    f.shieldCool = 15;
    f.moving = 0.3;
    world.emit("shieldHit", f.x, f.y, { v: 0 });
  } else if (action === "flank" && f.form >= 3) {
    // PHANTOM부터는 옆으로 도는 대신 사라졌다가 퇴로 쪽에 나타난다.
    f.fade = 0.55;
    f.moving = 0.75;
    world.emit("teleport", f.x, f.y);
  } else f.moving = 0.55 + random() * 0.45;
}
function appear(world: World) {
  const f = world.foe;
  const { seen, mind, random } = world;
  const base = Math.atan2(seen.y - f.y, seen.x - f.x);
  // 왼쪽(0)이나 오른쪽(1)으로 피하는 버릇이 있으면 그쪽을 막아선다.
  const side = mind.plan.side === 0 ? -1 : mind.plan.side === 1 ? 1 : random() < 0.5 ? -1 : 1;
  for (let k = 0; k < 8; k++) {
    const a = base + side * (Math.PI / 2 - k * 0.35);
    const x = seen.x + Math.cos(a) * 290;
    const y = seen.y + Math.sin(a) * 290;
    if (x < 70 || x > W - 70 || y < 70 || y > H - 70) continue;
    f.x = x;
    f.y = y;
    break;
  }
  world.settle(f, f.r);
  f.fade = 0;
  world.emit("teleport", f.x, f.y, { v: 1 });
}

export function begin(world: World, attack: number) {
  const f = world.foe;
  const a = ATTACKS[attack];
  const copied = f.copied.includes(a.id) ? 1 : 0;
  const cast: Cast = { id: world.nextId++, attack, aim: a.aimed ? world.mind.chooseAim(world.random, world.stage) : null, part: 0, left: a.phases[0], born: world.clock, x: 0, y: 0, angle: f.angle, dealt: 0, hits: 0, shots: 0, step: 0, fired: false, done: false, power: Math.min(7, world.tier.power + f.phase + copied) };
  world.casts.push(cast);
  world.emit("cast", f.x, f.y, { attack: a.id });
  return cast;
}
function target(world: World, cast: Cast, speed: number, wait: number) {
  const f = world.foe;
  [cast.x, cast.y] = world.mind.aim(cast.aim ?? "direct", world.seen, f.x, f.y, speed, wait, true);
  cast.angle = Math.atan2(cast.y - f.y, cast.x - f.x);
  const fly = wait + (speed ? Math.hypot(cast.x - f.x, cast.y - f.y) / speed : 0);
  if (world.tally.guesses.length < 400 && !world.decoy) world.tally.guesses.push({ how: cast.aim ?? "direct", x: cast.x, y: cast.y, at: world.tally.time + fly });
}
/** 배운 퇴로를 막는 쪽. 왼쪽이면 -1, 오른쪽이면 1, 없으면 0. */
const cut = (world: World) => (world.mind.plan.side === 0 ? -1 : world.mind.plan.side === 1 ? 1 : 0);

function stepCast(world: World, c: Cast, dt: number) {
  const f = world.foe;
  const a = ATTACKS[c.attack];
  c.left -= dt;
  if (c.part === 0) f.glow = Math.min(1, f.glow + dt / a.phases[0]);
  if (c.part === 2) run(world, c);
  if (c.left > 0 || c.done) return;
  c.part++;
  if (c.part === 1) {
    c.left = a.phases[1];
    world.behavior.threat(world.tick, world.seen, f.x, f.y);
    warn(world, c);
    world.emit("warn", f.x, f.y, { attack: a.id });
  } else if (c.part === 2) {
    c.left = a.phases[2];
    c.fired = true;
    launch(world, c);
    f.cools[c.attack] = a.cooldown * (f.copied.includes(a.id) ? 0.7 : 1);
    world.emit("launch", f.x, f.y, { attack: a.id, angle: c.angle });
  } else if (c.part === 3) {
    c.left = a.phases[3];
    f.glow = 0;
    // NEMESIS와 OMEGA는 고비를 넘긴 뒤 쉬지 않고 다른 공격을 잇기도 한다.
    if (f.form >= 4 && f.phase > 0 && world.random() < 0.35) c.left = 0.05;
  } else {
    c.done = true;
    f.success = f.success * 0.8 + (c.hits ? 0.2 : 0);
    f.rest = world.tier.rest * 0.85 ** f.phase * (0.8 + world.random() * 0.4);
  }
}
/** 경고에 들어갈 때. 자리를 미리 보여 주는 공격은 여기서 겨눈 뒤로 바꾸지 않는다. */
function warn(world: World, c: Cast) {
  const f = world.foe;
  const a = ATTACKS[c.attack];
  const wait = a.phases[1];
  const damage = a.damage * world.tier.damage;
  const { random } = world;
  const base = { cast: c.id, cause: a.id, damage };
  switch (a.id) {
    case "snipe":
      target(world, c, a.speed, wait);
      world.danger({ ...base, kind: "mark", x: c.x, y: c.y, r: 26, warn: wait + 0.15, live: 0, damage: 0 });
      break;
    case "beam": {
      target(world, c, a.speed, wait);
      const n = c.power >= 3 ? 3 : 1;
      for (let i = 0; i < n; i++) world.danger({ ...base, kind: "beam", x: f.x, y: f.y, r: 13, path: world.reach(f.x, f.y, c.angle + (i - (n - 1) / 2) * 0.42), warn: wait, live: a.phases[2] });
      break;
    }
    case "sweep": {
      const arms = c.power >= 4 ? 3 : 2;
      const spin = (random() < 0.5 ? -1 : 1) * (0.5 + c.power * 0.03);
      // 처음 켜질 때 플레이어가 두 팔의 한가운데에 있도록 놓는다.
      world.danger({ ...base, kind: "sweep", x: f.x, y: f.y, r: 9, angle: Math.atan2(world.seen.y - f.y, world.seen.x - f.x) + Math.PI / arms, spin, arms, warn: wait, live: a.phases[2] });
      break;
    }
    case "charge": {
      target(world, c, a.speed, wait);
      const reach = Math.min(620, Math.hypot(c.x - f.x, c.y - f.y) + 190);
      world.danger({ ...base, kind: "lane", x: f.x, y: f.y, r: f.r, path: [f.x, f.y, f.x + Math.cos(c.angle) * reach, f.y + Math.sin(c.angle) * reach], warn: wait, live: 0 });
      break;
    }
    case "blast": {
      target(world, c, 0, wait);
      const n = Math.min(7, 2 + c.power);
      const { side, spot } = world.mind.plan;
      for (let i = 0; i < n; i++) {
        let [x, y] = [c.x, c.y];
        if (i === 1 && side >= 0 && side < 2) {
          const s = side === 0 ? -1 : 1;
          x += -Math.sin(c.angle) * s * 150;
          y += Math.cos(c.angle) * s * 150;
        } else if (i === 2 && spot) [x, y] = [spot.x, spot.y];
        else if (i) {
          const turn = random() * 6.283;
          x += Math.cos(turn) * (130 + random() * 190);
          y += Math.sin(turn) * (130 + random() * 190);
        }
        world.danger({ ...base, kind: "blast", x: Math.min(W - 30, Math.max(30, x)), y: Math.min(H - 30, Math.max(30, y)), r: 74, warn: wait + i * 0.05, live: 0.12 });
      }
      break;
    }
    case "bolt": {
      target(world, c, a.speed, wait);
      const n = c.power >= 4 ? 2 : 1;
      for (let i = 0; i < n; i++) {
        const angle = c.angle + (i ? (cut(world) || 1) * 0.4 : 0);
        const reach = Math.hypot(c.x - f.x, c.y - f.y) + 150;
        const path = [f.x, f.y];
        for (let k = 1; k <= 5; k++) {
          const u = k / 5;
          // 겨눈 자리에서는 반드시 길 위에 오도록 흔들림을 줄인다.
          const sway = (random() - 0.5) * 70 * Math.min(1, Math.abs(u * reach - (reach - 150)) / 90);
          path.push(f.x + Math.cos(angle) * reach * u - Math.sin(angle) * sway, f.y + Math.sin(angle) * reach * u + Math.cos(angle) * sway);
        }
        world.danger({ ...base, kind: "bolt", x: f.x, y: f.y, r: 12, path, warn: wait, live: a.phases[2] });
      }
      break;
    }
    case "well":
      target(world, c, 0, wait);
      world.danger({ ...base, kind: "well", x: c.x, y: c.y, r: 215, warn: wait, live: a.phases[2] });
      break;
  }
}
/** 실행에 들어갈 때 한 번. */
function launch(world: World, c: Cast) {
  const f = world.foe;
  const a = ATTACKS[c.attack];
  const damage = a.damage * world.tier.damage;
  const { random } = world;
  switch (a.id) {
    case "straight":
    case "fan":
    case "bounce":
      target(world, c, a.speed * world.tier.bullet, 0);
      break;
    case "snipe":
      // 경고하는 동안 자신이 움직였으므로 찍어 둔 자리를 지금 자리에서 다시 겨눈다.
      c.angle = Math.atan2(c.y - f.y, c.x - f.x);
      break;
    case "charge":
      f.rush = { vx: Math.cos(c.angle) * a.speed, vy: Math.sin(c.angle) * a.speed, left: a.phases[2], cast: c.id, damage };
      break;
    case "mine": {
      const n = Math.min(6, 2 + c.power);
      const spots = [world.mind.plan.spot, landing(world)];
      for (let i = 0; i < n; i++) {
        const near = spots[i];
        let x = near ? near.x : 90 + random() * (W - 180);
        let y = near ? near.y : 90 + random() * (H - 180);
        // 지금 서 있는 자리 바로 밑에는 놓지 않는다.
        const d = Math.hypot(x - world.seen.x, y - world.seen.y);
        if (d < 110) {
          const turn = random() * 6.283;
          x = world.seen.x + Math.cos(turn) * 150;
          y = world.seen.y + Math.sin(turn) * 150;
        }
        world.danger({ kind: "mine", x: Math.min(W - 40, Math.max(40, x)), y: Math.min(H - 40, Math.max(40, y)), r: 80, warn: 0.8, live: 14, damage, cast: c.id, cause: "mine" });
      }
      break;
    }
    case "drone": {
      const n = Math.min(4, 2 + Math.floor(c.power / 3));
      for (let i = 0; i < n; i++) {
        const turn = f.angle + Math.PI / 2 + (i / n) * 2 * Math.PI;
        const hp = 22 * (1 + 0.16 * (world.stage - 1)) * 1.03 ** (world.stage - 1);
        world.mobs.push({ id: world.nextId++, kind: "drone", x: f.x + Math.cos(turn) * 50, y: f.y + Math.sin(turn) * 50, vx: Math.cos(turn) * 200, vy: Math.sin(turn) * 200, r: 15, hp, max: hp, angle: turn, cool: 1.2 + random(), slow: 0, hurt: 0, state: 0, clock: 0, cast: c.id });
      }
      break;
    }
  }
}
const landing = (world: World) => {
  const spot = world.behavior.landing.hottest();
  return spot.share > 0.12 ? { x: spot.x * W, y: spot.y * H } : null;
};
/** 실행하는 동안. 정한 간격마다 한 발씩 센다. */
function run(world: World, c: Cast) {
  const f = world.foe;
  const a = ATTACKS[c.attack];
  const t = world.tier;
  const damage = a.damage * t.damage;
  const speed = a.speed * t.bullet;
  const passed = a.phases[2] - c.left;
  const every = (gap: number, most: number, shoot: (i: number) => void) => {
    while (c.step < most && passed >= c.step * gap) shoot(c.step++);
  };
  const muzzle = (angle: number): [number, number] => [f.x + Math.cos(angle) * f.r * 0.8, f.y + Math.sin(angle) * f.r * 0.8];
  switch (a.id) {
    case "straight": {
      const n = Math.min(8, 3 + c.power);
      every(a.phases[2] / n, n, (i) => {
        const side = cut(world);
        world.shoot(c, ...muzzle(c.angle), c.angle, speed, KIND.foe, damage, 8, 5);
        if (side && i % 2) world.shoot(c, ...muzzle(c.angle), c.angle + side * 0.2, speed, KIND.foe, damage, 8, 5);
      });
      break;
    }
    case "fan": {
      const n = Math.min(11, 5 + 2 * Math.floor(c.power / 2));
      every(0.18, c.power >= 3 ? 2 : 1, (wave) => {
        for (let i = 0; i < n; i++) {
          const angle = c.angle + (i - (n - 1) / 2 + wave * 0.5) * 0.2;
          world.shoot(c, ...muzzle(angle), angle, speed * (1 - wave * 0.12), KIND.foe, damage, 8, 6);
        }
      });
      break;
    }
    case "ring": {
      const n = Math.min(26, 16 + c.power * 2);
      every(0.28, Math.min(3, 2 + Math.floor(c.power / 3)), (wave) => {
        for (let i = 0; i < n; i++) world.shoot(c, f.x, f.y, c.angle + ((i + wave * 0.5) / n) * 2 * Math.PI, speed, KIND.orb, damage, 9, 7);
      });
      break;
    }
    case "spiral": {
      const arms = Math.min(5, 3 + Math.floor(c.power / 2));
      every(0.085, 24, (i) => {
        for (let k = 0; k < arms; k++) world.shoot(c, f.x, f.y, c.angle + i * 0.17 + (k / arms) * 2 * Math.PI, speed, KIND.orb, damage, 8, 7);
      });
      break;
    }
    case "snipe":
      every(0.1, 1, () => {
        const side = cut(world);
        world.shoot(c, ...muzzle(c.angle), c.angle, a.speed, KIND.heavy, damage, 10, 3);
        if (c.power >= 2) world.shoot(c, ...muzzle(c.angle), c.angle + (side || (world.random() < 0.5 ? 1 : -1)) * 0.24, a.speed, KIND.heavy, damage, 10, 3);
      });
      break;
    case "missile": {
      const n = Math.min(6, 3 + Math.floor(c.power / 2));
      every(a.phases[2] / n, n, (i) => {
        const angle = f.angle + (i % 2 ? 1 : -1) * (1 + i * 0.12);
        world.shoot(c, f.x, f.y, angle, speed, KIND.seeker, damage, 9, 4);
      });
      break;
    }
    case "bounce": {
      // 홀수라야 가운데 한 발이 겨눈 자리로 간다.
      const n = Math.min(7, 3 + 2 * Math.floor(c.power / 3));
      every(a.phases[2], 1, () => {
        for (let i = 0; i < n; i++) world.shoot(c, ...muzzle(c.angle), c.angle + (i - (n - 1) / 2) * 0.3, speed, KIND.bouncer, damage, 9, 6, 2);
      });
      break;
    }
    case "charge":
      if (!f.rush) c.left = Math.min(c.left, 0);
      break;
  }
}

export function spawnClones(world: World) {
  const f = world.foe;
  for (const side of [-1, 1]) {
    if (world.mobs.filter((m) => m.kind === "clone").length >= 2) return;
    const hp = f.max * 0.05;
    world.mobs.push({ id: world.nextId++, kind: "clone", x: Math.min(W - 60, Math.max(60, f.x + side * 170)), y: f.y, vx: 0, vy: 0, r: 26, hp, max: hp, angle: f.angle, cool: 1.5 + world.random(), slow: 0, hurt: 0, state: IDLE, clock: 0, cast: -1 });
  }
}
function stepMobs(world: World, dt: number) {
  const { seen, random } = world;
  const t = world.tier;
  for (const m of world.mobs) {
    m.hurt = Math.max(0, m.hurt - dt);
    m.slow = Math.max(0, m.slow - dt * 0.25);
    const d = Math.hypot(seen.x - m.x, seen.y - m.y) || 1;
    m.angle = Math.atan2(seen.y - m.y, seen.x - m.x);
    let wx: number;
    let wy: number;
    if (m.kind === "drone") {
      // 가까이 맴돈다. 번호에 따라 도는 쪽이 달라 한 덩이로 뭉치지 않는다.
      const side = m.id % 2 ? 1 : -1;
      const pull = Math.max(-1, Math.min(1, (d - 210) / 90));
      wx = Math.cos(m.angle) * pull - Math.sin(m.angle) * side * 0.7;
      wy = Math.sin(m.angle) * pull + Math.cos(m.angle) * side * 0.7;
      for (const o of world.mobs) {
        const gap = Math.hypot(m.x - o.x, m.y - o.y);
        if (o !== m && gap < 60 && gap > 0) {
          wx += ((m.x - o.x) / gap) * 0.8;
          wy += ((m.y - o.y) / gap) * 0.8;
        }
      }
    } else {
      // 분신은 플레이어에게서 배운 전이 확률로 다음 방향을 뽑는다.
      m.clock -= dt;
      if (m.clock <= 0) {
        m.clock = 0.2;
        const model = world.behavior.calm;
        let left = random();
        for (let j = 0; j < N; j++) {
          left -= model.probability(m.state, m.state, j);
          if (left < 0) {
            m.state = j === N - 1 ? random.int(8) : j;
            break;
          }
        }
      }
      wx = m.state < 8 ? Math.cos((m.state * Math.PI) / 4) : 0;
      wy = m.state < 8 ? Math.sin((m.state * Math.PI) / 4) : 0;
    }
    const speed = (m.kind === "drone" ? 150 : 210) * (1 - m.slow);
    const k = 1 - Math.exp(-4 * dt);
    m.vx += (wx * speed - m.vx) * k;
    m.vy += (wy * speed - m.vy) * k;
    m.x += m.vx * dt;
    m.y += m.vy * dt;
    if (world.settle(m, m.r) && m.kind === "clone") m.state = random.int(8);
    if ((m.cool -= dt) > 0) continue;
    m.cool = (m.kind === "drone" ? 2.3 : 1.9) + random() * 0.7;
    const cast = world.casts.find((c) => c.id === m.cast) ?? null;
    const speed2 = ATTACKS[attackIndex("drone")].speed * t.bullet;
    const n = m.kind === "drone" ? 1 : 3;
    for (let i = 0; i < n; i++) world.shoot(cast, m.x, m.y, m.angle + (i - (n - 1) / 2) * 0.24, speed2, KIND.pellet, 7 * t.damage, 7, 5);
    world.emit("shoot", m.x, m.y, { angle: m.angle, v: 0 });
  }
}
