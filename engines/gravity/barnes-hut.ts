import type { ForceSolver } from "./forces.ts";
import { G, SOFTENING } from "./units.ts";

/**
 * Barnes-Hut 나무. 멀리 있는 천체 무리를 질량중심에 있는 하나로 본다. O(N log N).
 * 칸의 한 변 s를 질량중심까지의 거리 d로 나눈 값이 theta보다 작으면 뭉뚱그린다.
 * theta = 0이면 직접 계산과 같다.
 *
 * 게임은 쓰지 않는다. 천체 1,000개까지는 직접 더하는 편이 빨랐고, 글의 비교 실험에 쓴다.
 * 칸을 객체로 만들지 않고 TypedArray의 번호로 가리켜 단계마다 다시 쓴다.
 */
export function createBarnesHut(theta = 0.5): ForceSolver & { nodes(): number } {
  let size = 0;
  /** 첫 자식의 번호. 넷이 나란히 있다. 0이면 자식이 없다. */
  let child = new Int32Array(0);
  /** 잎에 든 첫 천체의 번호 + 1. 같은 칸의 천체는 next로 잇는다. */
  let first = new Int32Array(0);
  let cx = new Float64Array(0);
  let cy = new Float64Array(0);
  let mass = new Float64Array(0);
  let next = new Int32Array(0);
  let used = 0;
  const stack = new Int32Array(512);
  const MAX_DEPTH = 40;

  const reserve = (count: number) => {
    if (count <= size) return;
    size = Math.max(count, size * 2);
    const grow = <T extends Int32Array | Float64Array>(old: T, Type: new (n: number) => T) => {
      const bigger = new Type(size);
      bigger.set(old as never);
      return bigger;
    };
    child = grow(child, Int32Array);
    first = grow(first, Int32Array);
    cx = grow(cx, Float64Array);
    cy = grow(cy, Float64Array);
    mass = grow(mass, Float64Array);
  };
  const clearNode = (node: number) => {
    child[node] = first[node] = 0;
    cx[node] = cy[node] = mass[node] = 0;
  };

  const solve: ForceSolver = (world) => {
    const { count, x, y, ax, ay, mass: m } = world;
    world.dirty = false;
    if (count === 0) return 0;
    reserve(count * 4 + 64);
    if (next.length < count) next = new Int32Array(world.capacity);

    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (let i = 0; i < count; i++) {
      if (x[i] < minX) minX = x[i];
      if (x[i] > maxX) maxX = x[i];
      if (y[i] < minY) minY = y[i];
      if (y[i] > maxY) maxY = y[i];
    }
    const side = Math.max(maxX - minX, maxY - minY, 1e-6) * 1.0001;

    // 1. 나무 만들기. 천체를 하나씩 뿌리에서 잎까지 내려 보낸다.
    used = 1;
    clearNode(0);
    for (let i = 0; i < count; i++) {
      let node = 0;
      let half = side / 2;
      let midX = minX + half;
      let midY = minY + half;
      for (let depth = 0; ; depth++) {
        // 지나는 칸마다 질량과 (질량 × 위치)를 더해 둔다.
        mass[node] += m[i];
        cx[node] += m[i] * x[i];
        cy[node] += m[i] * y[i];
        if (!child[node]) {
          if (!first[node] || depth >= MAX_DEPTH) {
            next[i] = first[node];
            first[node] = i + 1;
            break;
          }
          // 이미 다른 천체가 있으면 칸을 넷으로 나누고 그 천체를 아래로 내린다.
          reserve(used + 4);
          const base = used;
          used += 4;
          for (let k = 0; k < 4; k++) clearNode(base + k);
          const old = first[node] - 1;
          first[node] = 0;
          child[node] = base;
          const to = base + (x[old] >= midX ? 1 : 0) + (y[old] >= midY ? 2 : 0);
          first[to] = old + 1;
          next[old] = 0;
          mass[to] = m[old];
          cx[to] = m[old] * x[old];
          cy[to] = m[old] * y[old];
        }
        const right = x[i] >= midX;
        const top = y[i] >= midY;
        node = child[node] + (right ? 1 : 0) + (top ? 2 : 0);
        half /= 2;
        midX += right ? half : -half;
        midY += top ? half : -half;
      }
    }
    for (let node = 0; node < used; node++) {
      if (mass[node] > 0) {
        cx[node] /= mass[node];
        cy[node] /= mass[node];
      }
    }

    // 2. 천체마다 나무를 훑어 힘을 더한다.
    const soft = SOFTENING * SOFTENING;
    const theta2 = theta * theta;
    let fastest = 0;
    for (let i = 0; i < count; i++) {
      const xi = x[i];
      const yi = y[i];
      let sumX = 0;
      let sumY = 0;
      let top = 0;
      stack[top++] = 0;
      stack[top++] = 0;
      while (top > 0) {
        const depth = stack[--top];
        const node = stack[--top];
        if (mass[node] === 0) continue;
        const base = child[node];
        if (!base) {
          for (let j = first[node] - 1; j >= 0; j = next[j] - 1) {
            if (j === i) continue;
            const dx = x[j] - xi;
            const dy = y[j] - yi;
            const d2 = dx * dx + dy * dy + soft;
            const k = G / (d2 * Math.sqrt(d2));
            sumX += k * m[j] * dx;
            sumY += k * m[j] * dy;
            const rate = k * (m[i] + m[j]);
            if (rate > fastest) fastest = rate;
          }
          continue;
        }
        const dx = cx[node] - xi;
        const dy = cy[node] - yi;
        const near2 = dx * dx + dy * dy;
        const s = side / 2 ** depth;
        if (s * s < theta2 * near2) {
          const d2 = near2 + soft;
          const k = (G * mass[node]) / (d2 * Math.sqrt(d2));
          sumX += k * dx;
          sumY += k * dy;
        } else {
          for (let q = 0; q < 4; q++) {
            stack[top++] = base + q;
            stack[top++] = depth + 1;
          }
        }
      }
      ax[i] = sumX;
      ay[i] = sumY;
    }
    return fastest;
  };

  return Object.assign(solve, { nodes: () => used });
}
