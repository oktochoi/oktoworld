import * as THREE from "three";
import type { Mood } from "@/engines/scream/creature";
import { createRandom } from "@/engines/random";

/**
 * 귀꽃. 눈이 없고, 머리가 있을 자리에 귀가 꽃잎처럼 겹쳐 있다. 꽃이 벌어진 만큼 귀를 기울이고 있다.
 * 몸과 팔다리는 뼈대 대신 가운데 선을 따라 고리를 두른 모양이고, 그 선을 프레임마다 다시 굽힌다.
 */
export interface Pose {
  x: number;
  y: number;
  yaw: number;
  /** 귀가 향한 쪽. */
  ear: number;
  /** 0~1. 꽃이 벌어진 정도. */
  open: number;
  speed: number;
  mood: Mood;
  /** 0~1. 윗몸을 일으킨 정도. */
  rise: number;
}
type V = THREE.Vector3;
const vec = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

/** 가운데 선을 따라 고리를 두른 겉면. */
class Loft {
  readonly geometry = new THREE.BufferGeometry();
  private readonly position: Float32Array;
  private readonly normal: Float32Array;
  private readonly center: V[];
  private readonly rings: number;
  private readonly sides: number;
  private readonly shape: (t: number, a: number) => number;
  constructor(rings: number, sides: number, shape: (t: number, a: number) => number, repeat = 2) {
    this.rings = rings;
    this.sides = sides;
    this.shape = shape;
    const count = rings * (sides + 1);
    this.position = new Float32Array(count * 3);
    this.normal = new Float32Array(count * 3);
    const uv = new Float32Array(count * 2);
    const index: number[] = [];
    for (let i = 0; i < rings; i++)
      for (let j = 0; j <= sides; j++) {
        uv.set([(j / sides) * 0.5, (i / (rings - 1)) * repeat], (i * (sides + 1) + j) * 2);
        if (i < rings - 1 && j < sides) {
          const p = i * (sides + 1) + j;
          index.push(p, p + 1, p + sides + 1, p + 1, p + sides + 2, p + sides + 1);
        }
      }
    this.geometry.setAttribute("position", new THREE.BufferAttribute(this.position, 3).setUsage(THREE.DynamicDrawUsage));
    this.geometry.setAttribute("normal", new THREE.BufferAttribute(this.normal, 3).setUsage(THREE.DynamicDrawUsage));
    this.geometry.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    this.geometry.setIndex(index);
    this.center = Array.from({ length: rings }, () => vec());
  }
  private readonly t = vec();
  private readonly side = vec();
  private readonly up = vec();
  /** 마디를 지나는 부드러운 선으로 굽힌다. hint는 고리의 위쪽. */
  bend(joints: readonly V[], hint: V, breath = 1) {
    const { rings, sides, center, t, side, up } = this;
    const n = joints.length - 1;
    for (let i = 0; i < rings; i++) {
      const at = (i / (rings - 1)) * n;
      const k = Math.min(n - 1, Math.floor(at));
      const u = at - k;
      const [a, b, c, d] = [joints[Math.max(0, k - 1)], joints[k], joints[k + 1], joints[Math.min(n, k + 2)]];
      const [u2, u3] = [u * u, u * u * u];
      for (const e of ["x", "y", "z"] as const) center[i][e] = 0.5 * (2 * b[e] + (c[e] - a[e]) * u + (2 * a[e] - 5 * b[e] + 4 * c[e] - d[e]) * u2 + (3 * b[e] - a[e] - 3 * c[e] + d[e]) * u3);
    }
    for (let i = 0; i < rings; i++) {
      t.copy(center[Math.min(rings - 1, i + 1)]).sub(center[Math.max(0, i - 1)]).normalize();
      side.crossVectors(hint, t);
      if (side.lengthSq() < 1e-4) side.set(1, 0, 0);
      side.normalize();
      up.crossVectors(t, side);
      for (let j = 0; j <= sides; j++) {
        const a = (j / sides) * Math.PI * 2;
        const s = i / (rings - 1);
        const r = this.shape(s, a) * breath;
        const slope = (this.shape(Math.min(1, s + 0.02), a) - this.shape(Math.max(0, s - 0.02), a)) / 0.05;
        const turn = (this.shape(s, a + 0.08) - this.shape(s, a - 0.08)) / 0.16 / Math.max(r, 0.004);
        const [c, q] = [Math.cos(a), Math.sin(a)];
        const o = (i * (sides + 1) + j) * 3;
        // 옆은 cos, 위는 sin. 반지름이 달라지는 만큼 법선을 기울인다.
        const [nc, nq] = [c + q * turn, q - c * turn];
        let len = 0;
        for (const [k, e] of [[0, "x"], [1, "y"], [2, "z"]] as const) {
          this.position[o + k] = center[i][e] + (side[e] * c + up[e] * q) * r;
          this.normal[o + k] = side[e] * nc + up[e] * nq - t[e] * slope;
          len += this.normal[o + k] ** 2;
        }
        len = 1 / Math.sqrt(len || 1);
        for (let k = 0; k < 3; k++) this.normal[o + k] *= len;
      }
    }
    this.geometry.attributes.position.needsUpdate = true;
    this.geometry.attributes.normal.needsUpdate = true;
  }
}
const bump = (t: number, at: number, wide: number) => Math.exp(-(((t - at) / wide) ** 2));
const torso = (t: number, a: number) => {
  const back = Math.max(0, Math.sin(a));
  const belly = Math.max(0, -Math.sin(a));
  const flank = Math.abs(Math.cos(a));
  const base = 0.028 + 0.125 * bump(t, 0.2, 0.15) + 0.17 * bump(t, 0.58, 0.17) + 0.045 * bump(t, 0.86, 0.2) + 0.03 * bump(t, 1, 0.07);
  const ribs = 0.011 * Math.sin(t * 84) * bump(t, 0.57, 0.14) * flank ** 0.6;
  const spine = 0.024 * Math.max(0, Math.sin(t * 104)) * back ** 14 * (1 - bump(t, 1, 0.1)) + 0.014 * back ** 10;
  const blades = 0.036 * bump(t, 0.68, 0.055) * Math.max(0, Math.sin(a)) ** 2 * flank * 2;
  return Math.min(1, 0.08 + t * 14) * base * (1 - 0.3 * belly * bump(t, 0.38, 0.14)) + ribs + spine + blades;
};
const limb = (thick: number) => (t: number, a: number) => {
  const cord = 0.0055 * Math.cos(a * 3 + t * 7) * (1 - bump(t, 0.5, 0.05));
  return thick * (0.026 + 0.034 * bump(t, 0.06, 0.12) + 0.017 * bump(t, 0.22, 0.13) + 0.02 * bump(t, 0.5, 0.045) + 0.014 * bump(t, 0.63, 0.1) + 0.008 * bump(t, 0.93, 0.03) + 0.01 * bump(t, 1, 0.05) + cord);
};

/** 귀 모양의 꽃잎. 가장자리가 귓바퀴처럼 말린다. */
function petal(length: number, wide: number, seed: number) {
  const random = createRandom(seed);
  const [nu, nv] = [14, 16];
  const [position, color, uv, index]: number[][] = [[], [], [], []];
  const wave = random() * 6;
  for (let j = 0; j <= nv; j++)
    for (let i = 0; i <= nu; i++) {
      const [u, v] = [(i / nu) * 2 - 1, j / nv];
      const w = wide * (0.22 + 0.95 * Math.sin(Math.PI * Math.min(1, v * 0.82 + 0.06)) ** 0.8) * (1 - 0.55 * Math.max(0, v - 0.84) / 0.16);
      const e = Math.abs(u);
      const roll = e ** 3 * 2.3;
      const x = Math.sign(u) * w * (Math.sin(roll) / 2.3 + (e - e ** 3 * 0.5));
      const tip = Math.max(0, v - 0.8) / 0.2;
      // 안쪽의 겹친 골. 진짜 귀의 대이륜을 닮게.
      const fold = Math.sin(u * 5.2 + v * 4 + wave) * 0.018 * Math.sin(Math.PI * v) * (1 - e ** 4);
      const cup = -0.09 * (1 - u * u) * Math.sin(Math.PI * v) * (wide / 0.12);
      const z = cup + fold + (1 - Math.cos(roll)) * w * 0.42 + tip ** 2 * 0.05 + Math.sin(v * 9 + wave) * 0.006;
      const y = v * length - tip ** 2 * 0.03 + Math.sin(u * 3 + wave) * 0.012 * v;
      position.push(x, y, z);
      uv.push(u * 0.25 + 0.3, v * 0.6);
      const deep = (1 - v) ** 1.4 * (1 - e * 0.35);
      const rim = e ** 5 + tip;
      const tone = 0.86 + 0.14 * Math.sin(u * 9 + v * 5 + wave);
      color.push((0.6 - deep * 0.36 + rim * 0.12) * tone, (0.37 - deep * 0.34 + rim * 0.2) * tone, (0.32 - deep * 0.29 + rim * 0.18) * tone);
      if (i < nu && j < nv) {
        const p = j * (nu + 1) + i;
        index.push(p, p + 1, p + nu + 1, p + 1, p + nu + 2, p + nu + 1);
      }
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(color, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}
/** 길고 마른 손. 마디가 굽은 손가락 넷. */
function hand(mirror: number) {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 4; i++) {
    const a = (i - 1.4) * 0.36 * mirror;
    const l = [0.2, 0.27, 0.26, 0.17][i];
    const path = new THREE.CatmullRomCurve3([vec(0, 0.055, 0), vec(Math.sin(a) * l * 0.4, 0.085, -Math.cos(a) * l * 0.4), vec(Math.sin(a) * l * 0.78, 0.04, -Math.cos(a) * l * 0.78), vec(Math.sin(a) * l, 0.0, -Math.cos(a) * l)]);
    const g = new THREE.TubeGeometry(path, 12, 1, 6);
    const p = g.attributes.position;
    const point = vec();
    for (let j = 0; j <= 12; j++) {
      path.getPointAt(j / 12, point);
      const r = 0.0165 * (1 - (j / 12) ** 2.4 * 0.86) + 0.006 * (bump(j / 12, 0.42, 0.07) + bump(j / 12, 0.76, 0.06));
      for (let k = 0; k <= 6; k++) {
        const o = j * 7 + k;
        p.setXYZ(o, point.x + (p.getX(o) - point.x) * r, point.y + (p.getY(o) - point.y) * r, point.z + (p.getZ(o) - point.z) * r);
      }
    }
    parts.push(g);
  }
  return parts;
}

interface Foot {
  at: V;
  from: V;
  to: V;
  t: number;
  side: number;
  front: boolean;
  phase: number;
}
export function createEarBloom(flesh: THREE.Material, petals: THREE.Material, dark: THREE.Material, onStep: (loud: number) => void) {
  const group = new THREE.Group();
  const own: THREE.BufferGeometry[] = [];
  const add = (g: THREE.BufferGeometry, m: THREE.Material, to: THREE.Object3D = group) => {
    own.push(g);
    const mesh = new THREE.Mesh(g, m);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    to.add(mesh);
    return mesh;
  };
  const body = new Loft(52, 20, torso, 2.2);
  add(body.geometry, flesh);
  const feet: Foot[] = [[-1, true], [1, true], [-1, false], [1, false]].map(([side, front], i) => ({ at: vec(), from: vec(), to: vec(), t: 1, side: side as number, front: front as boolean, phase: i === 0 || i === 3 ? 0 : 1 }));
  const limbs = feet.map((f) => {
    const l = new Loft(26, 9, limb(f.front ? 1 : 1.12), 1.6);
    add(l.geometry, flesh);
    const palm = new THREE.Group();
    group.add(palm);
    hand(f.side).forEach((g) => add(g, flesh, palm));
    return { l, palm };
  });
  // 머리
  const head = new THREE.Group();
  group.add(head);
  const layers: { hinge: THREE.Object3D; base: number; most: number; delay: number; wave: number }[] = [];
  for (const [count, length, wide, radius, base, most, z, shift] of [[6, 0.35, 0.15, 0.045, 0.16, 1.32, 0.02, 0], [6, 0.27, 0.12, 0.035, 0.1, 0.98, -0.01, 0.5], [5, 0.18, 0.075, 0.02, 0.05, 0.62, -0.03, 0.2]] as const)
    for (let i = 0; i < count; i++) {
      const around = new THREE.Group();
      around.rotation.z = ((i + shift) / count) * Math.PI * 2;
      const hinge = new THREE.Group();
      hinge.position.set(0, radius, z);
      around.add(hinge);
      head.add(around);
      // 꽃잎은 앞(-z)으로 닫혀 있다가 바깥(+y)으로 벌어진다.
      const mesh = add(petal(length * (0.9 + ((i * 37) % 10) / 48), wide, i + count * 10), petals, hinge);
      mesh.rotation.y = Math.PI;
      layers.push({ hinge, base, most, delay: i / count, wave: i * 1.7 + count });
    }
  add(new THREE.SphereGeometry(0.075, 16, 12).scale(1, 1, 0.8), flesh, head).position.z = 0.03;
  add(new THREE.SphereGeometry(0.052, 14, 10).scale(1, 1, 0.5), dark, head).position.z = -0.035;
  for (let i = 0; i < 15; i++) {
    const [a, r] = [i * 2.4, 0.012 + (i % 4) * 0.009];
    const [x, y] = [Math.cos(a) * r, Math.sin(a) * r];
    const path = new THREE.CatmullRomCurve3([vec(x, y, -0.03), vec(x * 2, y * 2, -0.1), vec(x * 3.6, y * 3.6 - 0.012, -0.15 - (i % 3) * 0.02)]);
    add(new THREE.TubeGeometry(path, 7, 0.0032, 4), petals, head);
  }
  petalsColor(head);

  const spine = Array.from({ length: 7 }, () => vec());
  const [ahead, right, hip, knee, foot, pole, tmp, up] = [vec(), vec(), vec(), vec(), vec(), vec(), vec(), vec(0, 1, 0)];
  let clock = 0;
  let placed = false;
  let open = 0;
  let rise = 0;
  let sway = 0;
  let turnHead = 0;
  const before = vec();
  /** 앞뒤, 옆, 위로 옮긴 자리. */
  const place = (o: V, p: Pose, f: number, s: number, y: number) => o.set(p.x + ahead.x * f + right.x * s, y, p.y + ahead.z * f + right.z * s);
  return {
    group,
    head,
    /** 순간 이동했을 때 발을 다시 놓는다. */
    reset() {
      placed = false;
    },
    update(p: Pose, dt: number) {
      clock += dt;
      ahead.set(Math.sin(p.yaw), 0, -Math.cos(p.yaw));
      right.set(Math.cos(p.yaw), 0, Math.sin(p.yaw));
      open += (p.open - open) * Math.min(1, dt * (p.open > open ? 7 : 2.2));
      rise += (p.rise - rise) * Math.min(1, dt * 3.4);
      const fast = Math.min(1, p.speed / 3);
      sway += (fast - sway) * Math.min(1, dt * 4);
      const moved = Math.hypot(p.x - before.x, p.y - before.z);
      if (moved > 1.5) placed = false;
      before.set(p.x, 0, p.y);

      // 걸음. 엇갈린 두 발이 번갈아 떨어진다.
      const reach = 0.16 + p.speed * 0.13;
      const time = Math.max(0.13, 0.36 - p.speed * 0.065);
      const lead = p.speed * time * 0.75;
      for (const f of feet) {
        const [a, s] = f.front ? [0.66 - rise * 0.24 + sway * 0.1, 0.4 - rise * 0.06] : [-0.66 + rise * 0.3, 0.42];
        place(tmp, p, a + lead, f.side * s, 0);
        if (!placed) {
          f.at.copy(tmp);
          f.t = 1;
          continue;
        }
        if (f.t < 1) {
          f.t = Math.min(1, f.t + dt / time);
          f.to.lerp(tmp, Math.min(1, dt * 9));
          const e = f.t * f.t * (3 - 2 * f.t);
          f.at.lerpVectors(f.from, f.to, e);
          f.at.y = Math.sin(Math.PI * f.t) * (0.1 + sway * 0.12);
          if (f.t === 1) {
            f.at.y = 0;
            onStep(0.4 + sway * 0.6);
          }
          continue;
        }
        const busy = feet.some((o) => o.phase !== f.phase && o.t < 0.72);
        if (!busy && f.at.distanceTo(tmp) > reach) {
          f.from.copy(f.at);
          f.to.copy(tmp);
          f.t = 0.001;
        }
      }
      placed = true;

      const wave = feet.reduce((s, f) => s + f.at.y * f.side, 0);
      const lift = feet.reduce((s, f) => s + f.at.y, 0) * 0.16;
      const breathe = Math.sin(clock * (1.6 + open * 2.4));
      const low = 0.8 - sway * 0.13 + lift + breathe * 0.008;
      const swing = wave * 0.26;
      place(spine[0], p, -0.66 + rise * 0.16, -swing * 0.8, low - 0.12 - rise * 0.1);
      place(spine[1], p, -0.45 + rise * 0.16, -swing * 0.4, low + 0.01 - rise * 0.08);
      place(spine[2], p, -0.12 + rise * 0.12, swing * 0.2, low + 0.1 + rise * 0.14);
      place(spine[3], p, 0.2 - rise * 0.02, swing * 0.5, low + 0.12 + rise * 0.42);
      place(spine[4], p, 0.42 - rise * 0.12, swing * 0.4, low + 0.11 + rise * 0.7);
      const look = Math.atan2(Math.sin(p.ear - p.yaw), Math.cos(p.ear - p.yaw));
      turnHead += (Math.max(-1.5, Math.min(1.5, look)) - turnHead) * Math.min(1, dt * 5);
      const twitch = open > 0.3 ? Math.sin(clock * 31) * 0.012 * open : 0;
      const [nf, ns] = [Math.cos(turnHead), Math.sin(turnHead)];
      place(spine[5], p, 0.56 - rise * 0.14 + nf * 0.05, ns * 0.09 + swing * 0.2, low + 0.17 + rise * 0.86);
      place(spine[6], p, 0.6 - rise * 0.12 + nf * 0.13, ns * 0.2 + twitch, low + 0.2 + rise * 0.93 + breathe * 0.012);
      body.bend(spine, up, 1 + breathe * 0.018);

      head.position.copy(spine[6]);
      head.rotation.set(-0.06 - rise * 0.34 + Math.sin(clock * 0.9) * 0.05, -(p.yaw + turnHead * 1.12) + twitch * 3, Math.sin(clock * 0.63) * 0.14 + swing, "YXZ");
      for (const l of layers) {
        const o = Math.max(0, Math.min(1.08, open * 1.25 - l.delay * 0.16));
        const e = o * o * (3 - 2 * Math.min(1, o));
        // 0이면 앞으로 모인 봉오리, 커지면 바깥으로.
        l.hinge.rotation.x = -Math.PI / 2 + l.base + (l.most - l.base) * e + Math.sin(clock * (2 + open * 9) + l.wave) * (0.02 + 0.035 * open);
      }

      feet.forEach((f, i) => {
        const { l, palm } = limbs[i];
        place(hip, p, f.front ? 0.25 - rise * 0.05 : -0.44 + rise * 0.15, f.side * (f.front ? 0.17 : 0.13), low + (f.front ? 0.1 + rise * 0.48 : 0.02 - rise * 0.06));
        foot.copy(f.at);
        foot.y += 0.07;
        // 두 마디의 역운동학. 팔꿈치는 위와 바깥으로.
        const [a, b] = f.front ? [0.66, 0.74] : [0.68, 0.72];
        const d = Math.min(a + b - 0.01, hip.distanceTo(foot));
        const along = (a * a - b * b + d * d) / (2 * d);
        const out = Math.sqrt(Math.max(0, a * a - along * along));
        tmp.copy(foot).sub(hip).normalize();
        pole.set(right.x * f.side * 0.55 + ahead.x * (f.front ? -0.22 : 0.25), 1, right.z * f.side * 0.55 + ahead.z * (f.front ? -0.22 : 0.25));
        pole.addScaledVector(tmp, -pole.dot(tmp)).normalize();
        knee.copy(hip).addScaledVector(tmp, along).addScaledVector(pole, out);
        // 마디 사이에 점을 하나씩 더 둬 팔꿈치가 뭉개지지 않게.
        const mid1 = hip.clone().lerp(knee, 0.55);
        const mid2 = knee.clone().lerp(foot, 0.45);
        l.bend([hip, mid1, knee, mid2, foot], pole);
        palm.position.set(f.at.x, f.at.y, f.at.z);
        palm.rotation.set(f.at.y * -2.2, -p.yaw + f.side * -0.28, 0, "YXZ");
      });
    },
    dispose() {
      own.forEach((g) => g.dispose());
    },
  };
}
/** 색이 없는 조각에도 꽃잎 재질을 쓰므로 흰색을 채운다. */
function petalsColor(root: THREE.Object3D) {
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const g = o.geometry as THREE.BufferGeometry;
    if (!g.attributes.color) g.setAttribute("color", new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(0.8), 3));
  });
}
export type EarBloom = ReturnType<typeof createEarBloom>;
