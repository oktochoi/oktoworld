import * as THREE from "three";
import type { Plan, Thing } from "@/engines/heist/level";
import { ball, Batch, block, cone, gear, glowSprite, jewel, PAL, ring, rod, turned, type Paints, type Shared, type Theme } from "./kit";
import { MID } from "./hall";
import { hologram, LINES } from "./thief";

/** 장치 하나의 지금. 상태 배열에서 읽은 숫자 그대로다. */
export interface Now {
  on: number;
  t: number;
  x: number;
  y: number;
  v: number;
  n: number;
  /** 층 전체의 사정. 레이저의 단계, 나갈 수 있는가, 핵을 끌 수 있는가. */
  mode: number;
  gone: boolean;
}
export interface View {
  group: THREE.Group;
  update(now: Now, dt: number, time: number): void;
}
const flat = [Math.PI / 2, 0, 0] as const;
const glowBatch = (p: Paints, g: THREE.BufferGeometry, tint: string, at: [number, number, number], turn: readonly [number, number, number] = [0, 0, 0]) => {
  // 켜짐에 따라 밝기가 바뀌는 것은 재질을 따로 쓴다.
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: tint, toneMapped: false }));
  m.position.set(...at);
  m.rotation.set(...(turn as [number, number, number]));
  return m;
};
const mixTo = (m: THREE.MeshBasicMaterial, a: THREE.Color, b: THREE.Color, k: number) => m.color.copy(a).lerp(b, k);

export function relicModel(id: string, p: Paints) {
  const b = new Batch();
  if (id === "watch") b.add("gold", rod(0.17, 0.17, 0.05, 32), PAL.gold, [0, 0, 0], flat).add("gloss", rod(0.14, 0.14, 0.055, 32), PAL.ivory, [0, 0, 0.004], flat).add("gold", ring(0.17, 0.022, 32), PAL.gold, [0, 0, 0]).add("gold", ring(0.045, 0.012, 16), PAL.gold, [0, 0.23, 0]).add("matte", block(0.012, 0.1, 0.012, 0.004, 1), "#222", [0, 0.04, 0.035]).add("matte", block(0.07, 0.012, 0.012, 0.004, 1), "#222", [0.03, 0, 0.035]);
  else if (id === "crystal") for (const [x, h, t, c] of [[0, 0.44, 0, PAL.cyan], [0.1, 0.27, -0.4, "#8FD8FF"], [-0.1, 0.3, 0.38, "#B79BFF"]] as const) b.add("gloss", jewel(0.08, 6), c, [x, h * 0.12 - 0.05, 0], [0, 0, t], [1, h * 4.6, 1]);
  else if (id === "crown") {
    b.add("gold", turned([[0.16, 0], [0.17, 0.01], [0.17, 0.09], [0.16, 0.1]], 28), PAL.gold, [0, -0.1, 0]).add("matte", ball(0.15, 16), PAL.velvet, [0, -0.03, 0], [0, 0, 0], [1, 0.8, 1]);
    for (let i = 0; i < 8; i++) b.add("gold", cone(0.035, 0.16, 8), PAL.gold, [Math.cos(i * 0.785) * 0.165, 0.05, Math.sin(i * 0.785) * 0.165]).add("gloss", jewel(0.022, 6), i % 2 ? PAL.cyan : PAL.danger, [Math.cos(i * 0.785) * 0.18, -0.05, Math.sin(i * 0.785) * 0.18]);
  } else if (id === "cat") {
    b.add("gold", turned([[0.11, 0], [0.12, 0.05], [0.09, 0.2], [0.055, 0.27], [0.001, 0.3]], 16), PAL.gold, [0, -0.2, 0]).add("gold", ball(0.085), PAL.gold, [0, 0.13, 0.02]);
    for (const s of [-1, 1]) b.add("gold", cone(0.035, 0.08, 8), PAL.gold, [s * 0.05, 0.22, 0.01], [0, 0, -s * 0.2]).add("glow", ball(0.013, 8), PAL.cyan, [s * 0.03, 0.14, 0.1]);
  } else if (id === "map") b.add("matte", block(0.42, 0.3, 0.012, 0.004), "#EAD9AE", [0, 0, 0]).add("matte", rod(0.022, 0.022, 0.34, 10), "#C7A56A", [-0.21, 0, 0]).add("matte", rod(0.022, 0.022, 0.34, 10), "#C7A56A", [0.21, 0, 0]).add("glow", ring(0.05, 0.007, 20), "#2BB7C4", [0.07, 0.04, 0.01]).add("matte", block(0.2, 0.012, 0.008, 0.002, 1), "#B5503C", [-0.05, -0.04, 0.008], [0, 0, 0.5]);
  else if (id === "painting") b.add("gold", block(0.36, 0.44, 0.04, 0.018), PAL.gold, [0, 0, 0]).add("matte", block(0.28, 0.36, 0.045, 0.004), "#27407F", [0, 0, 0.002]).add("matte", ball(0.055), "#F5E2A8", [0.05, 0.08, 0.02], [0, 0, 0], [1, 1, 0.12]).add("matte", block(0.28, 0.1, 0.006, 0.002, 1), "#8B4F7E", [0, -0.12, 0.024]);
  else if (id === "hourglass") {
    for (const y of [-0.2, 0.2]) b.add("gold", rod(0.13, 0.13, 0.03, 24), PAL.gold, [0, y, 0]);
    for (let i = 0; i < 3; i++) b.add("gold", rod(0.011, 0.011, 0.4, 8), PAL.gold, [Math.cos(i * 2.09) * 0.11, 0, Math.sin(i * 2.09) * 0.11]);
    b.add("glass", turned([[0.09, -0.18], [0.095, -0.12], [0.015, 0], [0.095, 0.12], [0.09, 0.18]], 22), "#fff", [0, 0, 0]).add("glow", cone(0.075, 0.09, 18), "#FFD98A", [0, -0.135, 0]).add("glow", cone(0.05, 0.06, 18), "#FFD98A", [0, 0.06, 0], [Math.PI, 0, 0]);
  } else b.add("gold", ring(0.17, 0.02, 32), PAL.gold, [0, 0, 0]).add("gloss", rod(0.15, 0.15, 0.03, 30), "#1E2A5A", [0, 0, 0], flat).add("glow", cone(0.03, 0.13, 4), PAL.danger, [0, 0.065, 0.025]).add("gloss", cone(0.03, 0.13, 4), PAL.ivory, [0, -0.065, 0.025], [Math.PI, 0, 0]);
  return b.build(p);
}
const pedestal = (b: Batch, big = true) =>
  big
    ? b.add("gloss", block(0.62, 0.08, 0.62, 0.02), "#38326B", [0, 0.04, 0]).add("gloss", turned([[0.24, 0], [0.25, 0.04], [0.17, 0.09], [0.15, 0.3], [0.2, 0.36], [0.22, 0.4], [0.001, 0.4]], 8), PAL.ivory, [0, 0.08, 0]).add("gold", ring(0.205, 0.016, 8), PAL.gold, [0, 0.45, 0], flat).add("matte", turned([[0.001, 0.06], [0.1, 0.055], [0.17, 0.02], [0.18, 0]], 20), PAL.velvet, [0, 0.47, 0])
    : b.add("gloss", turned([[0.2, 0], [0.21, 0.03], [0.13, 0.06], [0.11, 0.18], [0.16, 0.22], [0.001, 0.23]], 8), PAL.ivory, [0, 0, 0]).add("gold", ring(0.15, 0.014, 8), PAL.gold, [0, 0.21, 0], flat);

export function makeDevice(plan: Plan, i: number, p: Paints, s: Shared, theme: Theme): View {
  const { thing, x, y } = plan.devices[i];
  const group = new THREE.Group();
  group.position.set(x, 0, y);
  const wallAt = (a: number, c: number) => {
    const k = plan.cells[Math.floor(y + c) * plan.w + Math.floor(x + a)];
    return k === 1;
  };
  switch (thing.type) {
    case "gem":
    case "relic":
    case "crystal":
    case "key":
      return treasure(thing, group, p);
    case "check": {
      group.add(new Batch().add("gold", ring(0.4, 0.02, 40), PAL.gold, [0, 0.01, 0], flat).build(p));
      const g = gear(0.3, 14, 0.015);
      const m = glowBatch(p, g, PAL.cyan, [0, 0.012, 0]);
      group.add(m);
      const off = new THREE.Color("#2C4A78");
      const on = new THREE.Color(PAL.cyan);
      return { group, update: (n, dt) => ((m.rotation.y += dt * (n.on ? 1.2 : 0.2)), mixTo(m.material, off, on, n.on ? 1 : 0.2)) };
    }
    case "plate": {
      const tint = new THREE.Color(thing.echo ? "#B79BFF" : PAL.gold);
      group.add(new Batch().add("gold", block(0.94, 0.05, 0.94, 0.02), PAL.brass, [0, 0.008, 0]).add("matte", block(0.84, 0.06, 0.84, 0.015), "#1B2145", [0, 0.008, 0]).build(p));
      const top = new THREE.Group();
      top.add(new Batch().add("gloss", block(0.74, 0.07, 0.74, 0.03), theme.panel, [0, 0.06, 0], [0, 0, 0], 1, 1.2).add("gold", ring(0.24, 0.014, 32), PAL.gold, [0, 0.097, 0], flat).build(p));
      const mark = glowBatch(p, ring(0.17, 0.02, 32), "#fff", [0, 0.098, 0], flat);
      const dot = glowBatch(p, rod(0.07, 0.07, 0.012, 4), "#fff", [0, 0.097, 0]);
      top.add(mark, dot);
      const halo = glowSprite(thing.echo ? "#B79BFF" : PAL.cyan, 1.7, 0);
      halo.position.y = 0.2;
      group.add(top, halo);
      const on = new THREE.Color(PAL.cyan).multiplyScalar(1.4);
      let k = 0;
      return {
        group,
        update(n, dt, t) {
          k += ((n.on ? 1 : 0) - k) * (1 - Math.exp(-dt * 16));
          top.position.y = -0.048 * k;
          const beat = 0.62 + 0.25 * Math.sin(t * 2.4);
          mixTo(mark.material, tint.clone().multiplyScalar(beat), on, k);
          dot.material.color.copy(mark.material.color);
          halo.material.opacity = k * 0.5;
        },
      };
    }
    case "switch": {
      if (thing.clock) return wallClock(group, p);
      const lamp = glowBatch(p, ball(0.055, 14), PAL.gold, [0, 0.62, 0]);
      group.add(new Batch().add("gloss", block(0.44, 0.08, 0.44, 0.025), "#38326B", [0, 0.04, 0]).add("gloss", turned([[0.15, 0], [0.16, 0.03], [0.1, 0.08], [0.09, 0.36], [0.15, 0.43], [0.15, 0.47], [0.001, 0.47]], 12), thing.echo ? "#8C7CE0" : PAL.ivory, [0, 0.08, 0]).add("gold", ring(0.145, 0.014, 26), PAL.gold, [0, 0.53, 0], flat).build(p), lamp);
      const arm = new THREE.Group();
      arm.position.y = 0.55;
      arm.add(new Batch().add("gold", rod(0.016, 0.02, 0.24, 10), PAL.gold, [0, 0.12, 0]).add("gloss", ball(0.045, 14), PAL.danger, [0, 0.25, 0]).build(p));
      group.add(arm);
      // 남은 시간은 둘레의 고리가 줄어드는 것으로 보인다.
      const left = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.37, 48, 1), dial());
      left.rotation.x = -Math.PI / 2;
      left.position.y = 0.02;
      group.add(left);
      lamp.visible = false;
      const halo = glowSprite(PAL.cyan, 1.2, 0);
      halo.position.y = 0.6;
      group.add(halo);
      let k = 0;
      const all = (thing.secs ?? 1) * 60;
      return {
        group,
        update(n, dt) {
          k += ((n.on ? 1 : 0) - k) * (1 - Math.exp(-dt * 14));
          arm.rotation.z = 0.6 - 1.2 * k;
          left.material.uniforms.uFill.value = thing.secs ? n.t / all : n.on;
          halo.material.opacity = 0.55 * k;
        },
      };
    }
    case "door": {
      // 벽이 양옆(x)에 있으면 문은 x 방향으로 놓인다.
      const across = wallAt(-1, 0) || wallAt(1, 0);
      const slab = new THREE.Group();
      const b = new Batch();
      if (thing.secret) {
        b.add("wall", block(1, MID, 1, 0.03), theme.wall, [0, MID / 2, 0]).add("trim", block(1.02, 0.03, 1.02, 0.01), PAL.gold, [0, MID - 0.09, 0]).add("trim", block(1.02, 0.022, 1.02, 0.008), PAL.gold, [0, 0.165, 0]);
        b.add("glow", block(0.05, 0.05, 0.02, 0.004), PAL.cyan, [0, 0.5, 0.5], [0, 0, Math.PI / 4]).add("glow", block(0.02, 0.05, 0.05, 0.004), PAL.cyan, [0.5, 0.5, 0], [Math.PI / 4, 0, 0]);
        slab.add(b.build(p));
        group.add(slab);
        return { group, update: (n) => void (slab.position.y = -n.t * (MID + 0.02)) };
      }
      const frame = new Batch();
      for (const q of [-1, 1]) {
        frame.add("gloss", block(0.16, 1.16, 0.34, 0.03), theme.panel, [q * 0.46, 0.58, 0], [0, 0, 0], 1, 1.25);
        frame.add("gold", block(0.18, 0.05, 0.38, 0.015), PAL.gold, [q * 0.46, 1.17, 0]).add("gold", block(0.18, 0.05, 0.38, 0.015), PAL.gold, [q * 0.46, 0.05, 0]);
        frame.add("gold", ball(0.06), PAL.gold, [q * 0.46, 1.25, 0]);
      }
      frame.add("gold", block(0.84, 0.03, 0.24, 0.01), PAL.brass, [0, 0.0, 0]);
      const lights = [-1, 1].map((q) => glowBatch(p, ball(0.03, 10), PAL.danger, [q * 0.46, 0.92, 0.18]));
      const lights2 = [-1, 1].map((q) => glowBatch(p, ball(0.03, 10), PAL.danger, [q * 0.46, 0.92, -0.18]));
      for (const q of [-1, 1]) {
        b.add("gloss", block(0.38, 0.98, 0.12, 0.02), thing.lock ? "#7A4B2C" : "#3D4688", [q * 0.195, 0.49, 0]);
        b.add("gold", block(0.29, 0.36, 0.14, 0.015), PAL.gold, [q * 0.195, 0.7, 0]).add("gloss", block(0.23, 0.3, 0.15, 0.012), thing.lock ? "#8E5A36" : "#5560AC", [q * 0.195, 0.7, 0]);
        b.add("gold", block(0.29, 0.3, 0.14, 0.015), PAL.gold, [q * 0.195, 0.26, 0]).add("gloss", block(0.23, 0.24, 0.15, 0.012), thing.lock ? "#8E5A36" : "#5560AC", [q * 0.195, 0.26, 0]);
      }
      b.add("gold", thing.lock ? rod(0.1, 0.1, 0.18, 24) : gear(0.11, 12, 0.18), PAL.gold, thing.lock ? [0, 0.48, 0] : [0, 0.48, -0.09], flat);
      b.add("matte", block(0.03, 0.07, 0.2, 0.01), "#14162F", [0, 0.47, 0]);
      slab.add(b.build(p));
      const turn = new THREE.Group();
      turn.add(frame.build(p), slab, ...lights, ...lights2);
      if (!across) turn.rotation.y = Math.PI / 2;
      group.add(turn);
      const red = new THREE.Color(PAL.danger);
      const go = new THREE.Color(PAL.cyan);
      return {
        group,
        update(n) {
          slab.position.y = -(n.t * n.t * (3 - 2 * n.t)) * 1.0;
          for (const l of [...lights, ...lights2]) mixTo(l.material, red, go, n.t);
        },
      };
    }
    case "laser": {
      const b = new Batch();
      const inWall = wallAt(0, 0);
      const dome = new THREE.Group();
      if (inWall) {
        const a = (thing.dir * Math.PI) / 4;
        const [ox, oz] = [Math.cos(a) * 0.5, Math.sin(a) * 0.5];
        b.add("gold", rod(0.17, 0.17, 0.05, 24), PAL.brass, [ox, 0.4, oz], [Math.PI / 2, 0, Math.PI / 2 - a]);
        b.add("matte", rod(0.12, 0.13, 0.09, 24), "#1B2145", [ox, 0.4, oz], [Math.PI / 2, 0, Math.PI / 2 - a]);
        const lens = glowBatch(p, ball(0.06, 14), PAL.danger, [ox * 1.1, 0.4, oz * 1.1]);
        dome.add(lens);
        const dim = new THREE.Color("#5A2038");
        const full = new THREE.Color(thing.light ? PAL.moon : "#FF8093").multiplyScalar(1.6);
        group.add(b.build(p), dome);
        return { group, update: (n, _dt, t) => void mixTo(lens.material, dim, full, n.mode === 2 ? 1 : n.mode === 1 ? 0.3 + 0.4 * Math.sin(t * 40) : 0) };
      }
      b.add("gloss", turned([[0.3, 0], [0.31, 0.05], [0.2, 0.1], [0.14, 0.26], [0.17, 0.3], [0.001, 0.31]], 20), "#38326B", [0, 0, 0]).add("gold", ring(0.25, 0.018, 30), PAL.gold, [0, 0.08, 0], flat);
      dome.add(new Batch().add("gold", rod(0.13, 0.13, 0.12, 20), PAL.gold, [0, 0.4, 0]).add("matte", rod(0.06, 0.06, 0.16, 14), "#1B2145", [0.1, 0.4, 0], [0, 0, Math.PI / 2]).build(p));
      const lens = glowBatch(p, ball(0.05, 12), "#FF8093", [0.19, 0.4, 0]);
      dome.add(lens);
      group.add(b.build(p), dome);
      return { group, update: (n) => ((dome.rotation.y = -n.v), void (lens.visible = n.mode === 2)) };
    }
    case "mirror": {
      group.add(new Batch().add("gloss", turned([[0.27, 0], [0.28, 0.04], [0.14, 0.09], [0.08, 0.18], [0.001, 0.19]], 24), "#38326B", [0, 0, 0]).add("gold", ring(0.23, 0.016, 32), PAL.gold, [0, 0.055, 0], flat).build(p));
      const plane = new THREE.Group();
      plane.add(new Batch().add("gold", block(0.62, 0.62, 0.05, 0.025), PAL.gold, [0, 0.52, 0]).build(p));
      const glass = new THREE.Mesh(block(0.53, 0.53, 0.066, 0.01), new THREE.MeshStandardMaterial({ color: "#DCEBFF", metalness: 1, roughness: 0.04 }));
      glass.position.y = 0.52;
      plane.add(glass);
      group.add(plane);
      let a = 0;
      let first = true;
      return {
        group,
        update(n, dt) {
          const want = Math.PI / 2 - (n.v * Math.PI) / 4;
          if (first) a = want;
          first = false;
          let d = want - a;
          d -= Math.PI * 2 * Math.round(d / Math.PI / 2);
          a += d * (1 - Math.exp(-dt * 14));
          plane.rotation.y = a;
        },
      };
    }
    case "receiver": {
      group.add(new Batch().add("gloss", turned([[0.26, 0], [0.27, 0.05], [0.15, 0.1], [0.12, 0.24], [0.18, 0.29], [0.001, 0.3]], 20), "#38326B", [0, 0, 0]).add("gold", ring(0.17, 0.018, 28), PAL.gold, [0, 0.29, 0], flat).build(p));
      const core = new THREE.Mesh(jewel(0.17, 6), new THREE.MeshStandardMaterial({ color: "#A9C4FF", roughness: 0.1, metalness: 0.2, emissive: PAL.moon, emissiveIntensity: 0.1 }));
      core.position.y = 0.48;
      core.scale.y = 1.3;
      const halo = glowSprite(PAL.moon, 1.8, 0);
      halo.position.y = 0.48;
      group.add(core, halo);
      let k = 0;
      return {
        group,
        update(n, dt) {
          k += ((n.n ? 1 : 0) - k) * (1 - Math.exp(-dt * 8));
          core.rotation.y += dt * (0.4 + k * 3);
          core.material.emissiveIntensity = 0.12 + k * 2.2;
          halo.material.opacity = k * 0.8;
        },
      };
    }
    case "platform": {
      group.add(new Batch().add("gold", block(1.02, 0.07, 1.02, 0.03), PAL.gold, [0, -0.02, 0]).add("gloss", block(0.86, 0.075, 0.86, 0.02), theme.tileA, [0, -0.015, 0]).add("gold", gear(0.27, 16, 0.02), PAL.brass, [0, 0.016, 0]).add("matte", rod(0.1, 0.16, 0.12, 14), "#2B3264", [0, -0.09, 0]).build(p));
      const halo = glowSprite(PAL.cyan, 1.9, 0.12);
      group.add(halo);
      return { group, update: (n) => ((group.position.set(n.x, 0, n.y)), void (halo.material.opacity = n.mode ? 0.32 : 0.1)) };
    }
    case "crate": {
      const b = new Batch().add("matte", block(0.8, 0.72, 0.8, 0.04), "#A56B45", [0, 0.37, 0]);
      for (const q of [-1, 1]) for (const r of [-1, 1]) b.add("gold", block(0.09, 0.76, 0.09, 0.02), PAL.brass, [q * 0.38, 0.38, r * 0.38]);
      for (const h of [0.05, 0.71]) b.add("gold", block(0.86, 0.06, 0.86, 0.02), PAL.brass, [0, h, 0]).add("matte", block(0.74, 0.07, 0.74, 0.02), "#8A5638", [0, h + (h > 0.5 ? 0.004 : 0), 0]);
      for (const [a, c] of [[0, 1], [1, 0]]) b.add("matte", a ? block(0.03, 0.62, 0.1, 0.01) : block(0.1, 0.62, 0.03, 0.01), "#7A4A30", [a * 0.4, 0.38, c * 0.4], a ? [0.78, 0, 0] : [0, 0, 0.78]).add("gold", gear(0.1, 10, 0.02), PAL.gold, [a * 0.41, 0.38, c * 0.41], a ? [0, 0, -Math.PI / 2] : flat);
      group.add(b.build(p));
      return { group, update: (n) => void group.position.set(n.x, 0, n.y) };
    }
    case "barrier": {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.96, 1.1, 0.96), hologram(s, "#A06BFF"));
      m.position.y = 0.55;
      group.add(m);
      return { group, update: () => {} };
    }
    case "core": {
      const b = new Batch().add("gloss", rod(0.44, 0.48, 0.1, 8), "#38326B", [0, 0.05, 0]).add("gold", ring(0.42, 0.02, 40), PAL.gold, [0, 0.1, 0], flat).add("gloss", turned([[0.2, 0], [0.22, 0.05], [0.12, 0.12], [0.1, 0.2], [0.001, 0.21]], 16), PAL.ivory, [0, 0.1, 0]);
      group.add(b.build(p));
      const heart = new THREE.Mesh(jewel(0.2, 8), new THREE.MeshStandardMaterial({ color: "#6BE8FF", roughness: 0.08, emissive: PAL.cyan, emissiveIntensity: 1.6 }));
      heart.position.y = 0.72;
      const rings = [0, 1].map((q) => {
        const r = new Batch().add("gold", ring(0.32 + q * 0.07, 0.014, 40), PAL.gold, [0, 0, 0]).build(p);
        r.position.y = 0.72;
        return r;
      });
      const shield = new THREE.Mesh(new THREE.IcosahedronGeometry(0.52, 1), hologram(s, "#A06BFF"));
      shield.position.y = 0.72;
      shield.visible = !!thing.shield;
      const halo = glowSprite(PAL.cyan, 2.2, 0.5);
      halo.position.y = 0.72;
      group.add(heart, ...rings, shield, halo);
      const dead = new THREE.Color("#3A3F63");
      const alive = new THREE.Color("#6BE8FF");
      return {
        group,
        update(n, dt, t) {
          shield.visible = !!thing.shield && !n.v && !n.on;
          const live = n.on ? 0 : 1;
          heart.position.y += (0.5 + live * (0.22 + Math.sin(t * 2) * 0.04) - heart.position.y) * Math.min(1, dt * 6);
          heart.rotation.y += dt * live * (n.mode ? 3.4 : 1);
          heart.material.color.copy(live ? alive : dead);
          heart.material.emissiveIntensity = live * (n.mode ? 1.7 + Math.sin(t * 7) * 0.6 : 0.7);
          rings[0].rotation.set(t * 0.8 * live + 0.5, t * live, 0);
          rings[1].rotation.set(0.4, -t * 0.7 * live, t * 0.5 * live);
          halo.material.opacity = live * (n.mode ? 0.65 : 0.25);
        },
      };
    }
    default:
      return { group, update: () => {} };
  }
}
function treasure(thing: Extract<Thing, { type: "gem" | "relic" | "crystal" | "key" }>, group: THREE.Group, p: Paints): View {
  const { type } = thing;
  const big = type === "gem" && !!thing.big;
  const tint = type === "gem" ? (big ? "#FF6FA5" : "#FFB347") : type === "crystal" ? PAL.cyan : type === "relic" ? PAL.gold : "#FFE08A";
  const b = new Batch();
  if (type !== "crystal" && type !== "key") group.add(pedestal(b, big || type === "relic").build(p));
  const item = new THREE.Group();
  const base = type === "gem" ? (big ? 0.78 : 0.46) : type === "relic" ? 0.84 : 0.42;
  const stone: THREE.MeshStandardMaterial[] = [];
  if (type === "gem" || type === "crystal") {
    const m = new THREE.MeshStandardMaterial({ color: tint, roughness: 0.04, metalness: 0.25, emissive: tint, emissiveIntensity: 0.55, flatShading: true });
    const g = new THREE.Mesh(type === "gem" ? jewel(big ? 0.2 : 0.12, 8) : jewel(0.11, 6), m);
    if (type === "crystal") g.scale.set(1, 1.7, 1);
    g.castShadow = true;
    item.add(g);
    stone.push(m);
    if (type === "crystal") item.add(new Batch().add("gold", ring(0.2, 0.012, 32), PAL.gold, [0, 0, 0], [1.2, 0, 0]).build(p));
  } else if (type === "relic") item.add(relicModel(thing.id, p));
  else item.add(new Batch().add("gold", ring(0.075, 0.02, 20), PAL.gold, [0, 0.12, 0]).add("gold", block(0.03, 0.22, 0.03, 0.01), PAL.gold, [0, -0.06, 0]).add("gold", block(0.09, 0.03, 0.03, 0.01), PAL.gold, [0.045, -0.15, 0]).add("gold", block(0.07, 0.03, 0.03, 0.01), PAL.gold, [0.035, -0.09, 0]).build(p));
  const halo = glowSprite(tint, big ? 1.9 : 1.15, 0.6);
  // 위에서 내려오는 전시 조명
  const cone2 = new THREE.Mesh(
    new THREE.CylinderGeometry(0.1, big ? 0.52 : 0.36, 1.9, 28, 1, true).translate(0, 0.95, 0),
    new THREE.ShaderMaterial({
      uniforms: { uTint: { value: new THREE.Color(tint).lerp(new THREE.Color("#FFF3D6"), 0.6) }, uK: { value: 1 } },
      vertexShader: "varying vec2 vUv; varying vec3 vN; void main(){ vUv = uv; vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
      fragmentShader: "varying vec2 vUv; varying vec3 vN; uniform vec3 uTint; uniform float uK; void main(){ float e = pow(abs(vN.z), 1.6); float a = e * .26 * smoothstep(0., .25, vUv.y) * (1. - vUv.y * .6) * uK; gl_FragColor = vec4(uTint * a, a); }",
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    }),
  );
  cone2.renderOrder = 5;
  cone2.visible = type === "gem" || type === "relic";
  item.position.y = base;
  halo.position.y = base;
  group.add(item, halo, cone2);
  let k = 1;
  return {
    group,
    update(n, dt, t) {
      const gone = n.on || n.gone ? 1 : 0;
      k += ((gone ? 0 : 1) - k) * (1 - Math.exp(-dt * (gone ? 9 : 14)));
      item.visible = k > 0.02;
      item.position.y = base + Math.sin(t * 1.9) * 0.035 + (1 - k) * 0.7;
      item.rotation.y = t * 0.9 + (1 - k) * 9;
      item.scale.setScalar(Math.max(0.001, k));
      halo.position.y = item.position.y;
      halo.material.opacity = k * (0.5 + 0.12 * Math.sin(t * 3));
      cone2.material.uniforms.uK.value = 0.25 + 0.75 * k;
      for (const m of stone) m.emissiveIntensity = 0.5 + 0.2 * Math.sin(t * 2.6);
    },
  };
}
function wallClock(group: THREE.Group, p: Paints): View {
  const b = new Batch().add("matte", block(0.4, 1.0, 0.34, 0.05), PAL.wood, [0, 0.5, 0]).add("gold", block(0.44, 0.05, 0.38, 0.015), PAL.gold, [0, 1.0, 0]).add("gold", block(0.44, 0.07, 0.38, 0.015), PAL.gold, [0, 0.04, 0]).add("gloss", rod(0.14, 0.14, 0.03, 28), PAL.ivory, [0, 0.8, 0.175], flat).add("gold", ring(0.145, 0.018, 28), PAL.gold, [0, 0.8, 0.185]).add("matte", block(0.2, 0.42, 0.02, 0.01), "#1A1530", [0, 0.38, 0.17]);
  const hand = new THREE.Group();
  hand.position.set(0, 0.8, 0.2);
  hand.add(new Batch().add("matte", block(0.018, 0.12, 0.012, 0.004, 1), "#1A1530", [0, 0.05, 0]).build(p));
  const bob = new THREE.Group();
  bob.position.set(0, 0.56, 0.19);
  bob.add(new Batch().add("gold", rod(0.008, 0.008, 0.24, 8), PAL.gold, [0, -0.12, 0]).add("gold", ball(0.045), PAL.gold, [0, -0.25, 0], [0, 0, 0], [1, 1, 0.4]).build(p));
  group.add(b.build(p), hand, bob);
  let a = 0;
  return { group, update: (n, dt, t) => ((a += (-n.v * (Math.PI / 2) - a) * Math.min(1, dt * 10)), (hand.rotation.z = a), void (bob.rotation.z = Math.sin(t * 3.1) * 0.3)) };
}
/** 줄어드는 고리. 제한 시간이 있는 장치가 쓴다. */
function dial() {
  return new THREE.ShaderMaterial({
    uniforms: { uFill: { value: 0 }, uTint: { value: new THREE.Color(PAL.cyan) } },
    vertexShader: "varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: "varying vec2 vP; uniform float uFill; uniform vec3 uTint; void main(){ float a = atan(vP.x, vP.y) / 6.2831; a = a < 0. ? a + 1. : a; float on = step(a, uFill); gl_FragColor = vec4(mix(vec3(.12, .15, .34), uTint * 1.5, on), 1.); }",
  });
}

/** 달빛 문. 보석을 모두 챙기면 빛이 돌기 시작한다. */
export function makeExit(x: number, y: number, p: Paints, s: Shared) {
  const group = new THREE.Group();
  group.position.set(x, 0, y);
  const arch = new THREE.Group();
  arch.rotation.y = Math.PI / 4;
  const b = new Batch();
  for (const q of [-1, 1]) {
    b.add("gloss", block(0.13, 0.95, 0.16, 0.03), PAL.ivory, [q * 0.42, 0.5, -0.3]).add("gold", block(0.17, 0.06, 0.2, 0.02), PAL.gold, [q * 0.42, 0.05, -0.3]).add("gold", block(0.17, 0.05, 0.2, 0.02), PAL.gold, [q * 0.42, 0.97, -0.3]);
  }
  for (let i = 0; i <= 10; i++) {
    const a = (i / 10) * Math.PI;
    b.add("gloss", block(0.155, 0.14, 0.16, 0.025), PAL.ivory, [Math.cos(a) * 0.42, 1.0 + Math.sin(a) * 0.42, -0.3], [0, 0, a], 1, i % 2 ? 0.92 : 1.04);
  }
  b.add("gold", ring(0.12, 0.022, 28), PAL.gold, [0, 1.52, -0.3]).add("glow", rod(0.1, 0.1, 0.03, 24), PAL.moon, [0, 1.52, -0.3], flat);
  arch.add(b.build(p));
  const shape = new THREE.Shape();
  shape.moveTo(-0.36, 0);
  shape.lineTo(0.36, 0);
  shape.lineTo(0.36, 1);
  shape.absarc(0, 1, 0.36, 0, Math.PI, false);
  shape.lineTo(-0.36, 0);
  const portal = new THREE.Mesh(
    new THREE.ShapeGeometry(shape, 20),
    new THREE.ShaderMaterial({
      uniforms: { uTime: s.time, uOn: { value: 0 } },
      vertexShader: "varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
      fragmentShader: "varying vec2 vP; uniform float uTime, uOn; void main(){ vec2 p = vP - vec2(0., .72); float r = length(p), a = atan(p.y, p.x); float swirl = .5 + .5 * sin(a * 3. + r * 14. - uTime * 2.6); float core = exp(-r * 3.); vec3 c = mix(vec3(.07, .1, .24), mix(vec3(.3, .55, 1.), vec3(.85, .95, 1.), core) * (.55 + swirl * .5 + core * 1.3), uOn); gl_FragColor = vec4(c, .95); }",
      side: THREE.DoubleSide, transparent: true,
    }),
  );
  portal.position.set(0, 0, -0.3);
  arch.add(portal);
  const seal = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.46, 48), new THREE.MeshBasicMaterial({ color: PAL.moon, transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false }));
  seal.rotation.x = -Math.PI / 2;
  seal.position.y = 0.035;
  const halo = glowSprite("#9CC4FF", 3, 0);
  halo.position.set(-0.1, 0.8, -0.1);
  group.add(arch, seal, halo);
  let k = 0;
  return {
    group,
    update(open: boolean, dt: number, t: number) {
      k += ((open ? 1 : 0) - k) * (1 - Math.exp(-dt * 4));
      portal.material.uniforms.uOn.value = k;
      halo.material.opacity = k * 0.55;
      seal.material.opacity = 0.12 + k * (0.4 + 0.2 * Math.sin(t * 3));
      seal.scale.setScalar(1 + k * 0.06 * Math.sin(t * 3));
    },
  };
}
export { LINES };
