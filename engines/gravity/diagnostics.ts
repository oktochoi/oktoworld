import { G, SOFTENING } from "./units.ts";
import type { World } from "./world.ts";

/** 계산이 얼마나 정확한지 보는 값. 부딪히지 않는 한 변하지 않아야 한다. */
export interface Totals {
  mass: number;
  kinetic: number;
  potential: number;
  energy: number;
  momentumX: number;
  momentumY: number;
  angular: number;
  centerX: number;
  centerY: number;
}

export function measure(world: World): Totals {
  const { count, x, y, vx, vy, mass } = world;
  let total = 0;
  let kinetic = 0;
  let potential = 0;
  let momentumX = 0;
  let momentumY = 0;
  let angular = 0;
  let centerX = 0;
  let centerY = 0;
  for (let i = 0; i < count; i++) {
    const m = mass[i];
    total += m;
    kinetic += 0.5 * m * (vx[i] ** 2 + vy[i] ** 2);
    momentumX += m * vx[i];
    momentumY += m * vy[i];
    angular += m * (x[i] * vy[i] - y[i] * vx[i]);
    centerX += m * x[i];
    centerY += m * y[i];
    for (let j = i + 1; j < count; j++) {
      // 힘에 softening을 넣었으므로 위치 에너지도 같은 거리로 센다.
      const d = Math.sqrt((x[j] - x[i]) ** 2 + (y[j] - y[i]) ** 2 + SOFTENING ** 2);
      potential -= (G * m * mass[j]) / d;
    }
  }
  return {
    mass: total,
    kinetic,
    potential,
    energy: kinetic + potential,
    momentumX,
    momentumY,
    angular,
    centerX: total ? centerX / total : 0,
    centerY: total ? centerY / total : 0,
  };
}

/** i를 가장 세게 끌어당기는 천체의 번호. 없으면 -1. */
export function dominantBody(world: World, x: number, y: number, except = -1) {
  let best = -1;
  let strongest = 0;
  for (let j = 0; j < world.count; j++) {
    if (j === except) continue;
    const pull =
      world.mass[j] / ((world.x[j] - x) ** 2 + (world.y[j] - y) ** 2 + SOFTENING ** 2);
    if (pull > strongest) {
      strongest = pull;
      best = j;
    }
  }
  return best;
}

/**
 * 어느 천체의 위성으로 볼지 고른다. 힘이 가장 센 쪽이 아니라 힐 반지름 안에 있는
 * 가장 작은 권역의 주인이다. 달은 지구보다 태양이 더 세게 당기지만 지구를 돈다.
 */
export function hostBody(world: World, x: number, y: number, mass: number, except = -1) {
  let heaviest = -1;
  for (let j = 0; j < world.count; j++) {
    if (j !== except && world.mass[j] > mass && (heaviest < 0 || world.mass[j] > world.mass[heaviest])) {
      heaviest = j;
    }
  }
  if (heaviest < 0) return -1;
  let host = heaviest;
  let smallest = Infinity;
  for (let j = 0; j < world.count; j++) {
    if (j === except || j === heaviest || world.mass[j] <= mass) continue;
    const toParent = Math.hypot(world.x[j] - world.x[heaviest], world.y[j] - world.y[heaviest]);
    const hill = toParent * Math.cbrt(world.mass[j] / (3 * world.mass[heaviest]));
    const distance = Math.hypot(world.x[j] - x, world.y[j] - y);
    if (distance < hill && hill < smallest) {
      smallest = hill;
      host = j;
    }
  }
  return host;
}

export interface Orbit {
  distance: number;
  /** 묶여 있으면 긴반지름과 주기가 있다. 벗어나는 중이면 null이다. */
  semiMajor: number | null;
  period: number | null;
  eccentricity: number;
  periapsis: number;
}

/** 두 물체만 있다고 보고 지금 위치와 속도에서 궤도를 구한다. 다른 천체의 영향은 뺀 값이다. */
export function orbitAround(world: World, body: number, host: number): Orbit {
  const mu = G * (world.mass[body] + world.mass[host]);
  const dx = world.x[body] - world.x[host];
  const dy = world.y[body] - world.y[host];
  const dvx = world.vx[body] - world.vx[host];
  const dvy = world.vy[body] - world.vy[host];
  const distance = Math.hypot(dx, dy);
  const energy = (dvx * dvx + dvy * dvy) / 2 - mu / distance;
  const spin = dx * dvy - dy * dvx;
  const eccentricity = Math.sqrt(Math.max(0, 1 + (2 * energy * spin * spin) / (mu * mu)));
  const bound = energy < 0;
  const semiMajor = bound ? -mu / (2 * energy) : null;
  return {
    distance,
    semiMajor,
    period: semiMajor === null ? null : 2 * Math.PI * Math.sqrt(semiMajor ** 3 / mu),
    eccentricity,
    periapsis: (spin * spin) / (mu * (1 + eccentricity)),
  };
}

/** 원을 그리며 도는 데 필요한 속력. */
export const circularSpeed = (hostMass: number, distance: number, mass = 0) =>
  Math.sqrt((G * (hostMass + mass) * distance ** 2) / (distance ** 2 + SOFTENING ** 2) ** 1.5);

/** 자리만 정하면 가장 알맞은 천체를 원으로 돌게 하는 속도를 돌려준다. */
export function orbitVelocity(world: World, x: number, y: number, mass: number, clockwise = false) {
  const host = hostBody(world, x, y, mass);
  if (host < 0) return { vx: 0, vy: 0, host };
  const dx = x - world.x[host];
  const dy = y - world.y[host];
  const distance = Math.hypot(dx, dy) || 1;
  const speed = circularSpeed(world.mass[host], distance, mass) * (clockwise ? -1 : 1);
  return {
    vx: world.vx[host] - (dy / distance) * speed,
    vy: world.vy[host] + (dx / distance) * speed,
    host,
  };
}
