import * as THREE from "three";
import { ball, Batch, block, cone, PAL, pill, ring, turned, type Paints, type Shared } from "./kit";

export type Act = "play" | "rewind" | "caught" | "won";
export interface Look {
  x: number;
  y: number;
  dir: number;
  sneak: boolean;
  dash: boolean;
  push: boolean;
  hidden: boolean;
  act: Act;
}
/** 시간선마다의 색. 나는 금빛, 분신은 셋이 서로 다르다. */
export const LINES = ["#61F5E3", "#B79BFF", "#FFC46B"] as const;

const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const ease = (dt: number, speed: number) => 1 - Math.exp(-dt * speed);
const ROWS = 7;
const COLS = 7;

/** 관절마다 묶음이 따로 있는 작은 도둑. 걸음은 실제로 움직인 거리에서 나오므로 발이 미끄러지지 않는다. */
export function makeThief(p: Paints, s: Shared, line?: string) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  // 멀리서도 표정이 읽히도록 몸집만 조금 키운다. 부딪힘은 그대로다.
  root.scale.setScalar(1.24);
  const ghost = line ? hologram(s, line) : null;
  const build = (b: Batch) => {
    const g = b.build(p);
    if (ghost)
      g.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        m.material = ghost;
        m.castShadow = m.receiveShadow = false;
        m.renderOrder = 7;
      });
    return g;
  };
  const COAT = "#2C3363";
  const DARK = "#1B2042";
  const joint = (x: number, y: number, z: number, parent: THREE.Object3D, b: Batch) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.add(build(b));
    parent.add(g);
    return g;
  };
  const hips = joint(0, 0.27, 0, body, new Batch()
    .add("matte", turned([[0.001, -0.02], [0.17, 0], [0.185, 0.035], [0.16, 0.13], [0.125, 0.24], [0.085, 0.3], [0.001, 0.31]], 20), COAT, [0, 0, 0], [0, 0, 0], [1, 1, 0.88])
    .add("gold", ring(0.158, 0.014, 28), PAL.gold, [0, 0.12, 0], [Math.PI / 2, 0, 0], [1, 0.88, 1])
    .add("gold", block(0.06, 0.05, 0.02, 0.01), PAL.gold, [0, 0.12, 0.142])
    // 보석을 담는 가방
    .add("matte", block(0.1, 0.12, 0.14, 0.03), "#8A5638", [-0.175, 0.05, 0.0], [0, 0.1, 0.1])
    .add("matte", block(0.108, 0.05, 0.146, 0.02), "#A56B45", [-0.178, 0.1, 0.0], [0, 0.1, 0.1])
    .add("gold", ball(0.016, 8), PAL.gold, [-0.232, 0.075, 0.0])
    // 금색 회중시계와 사슬
    .add("gold", ring(0.046, 0.011, 24), PAL.gold, [0.055, 0.19, 0.127], [-0.25, 0.3, 0])
    .add("glow", turned([[0.001, 0], [0.042, 0], [0.042, 0.008], [0.001, 0.008]], 20), "#FFF1C9", [0.054, 0.19, 0.123], [Math.PI / 2 - 0.25, 0.3, 0])
    .add("gold", block(0.006, 0.034, 0.008, 0.002, 1), DARK, [0.055, 0.2, 0.139], [-0.25, 0.3, 0])
    .add("gold", ring(0.06, 0.005, 18), PAL.gold, [0.005, 0.235, 0.105], [-0.3, 0, 0])
    .add("matte", ring(0.1, 0.034, 20), PAL.purple, [0, 0.295, 0.0], [Math.PI / 2, 0, 0]));
  const legs = [-1, 1].map((side) => {
    const upper = joint(side * 0.078, 0.27, 0, body, new Batch().add("matte", pill(0.052, 0.07), DARK, [0, -0.06, 0]));
    const lower = joint(0, -0.125, 0, upper, new Batch()
      .add("matte", pill(0.046, 0.05), DARK, [0, -0.045, 0])
      .add("matte", ball(0.07, 12), "#4B2F3D", [0, -0.107, 0.026], [0, 0, 0], [0.85, 0.6, 1.3])
      .add("gold", ring(0.049, 0.008, 16), PAL.gold, [0, -0.06, 0], [Math.PI / 2, 0, 0]));
    return { upper, lower };
  });
  const chest = new THREE.Group();
  chest.position.set(0, 0.5, 0);
  body.add(chest);
  const arms = [-1, 1].map((side) => {
    const upper = joint(side * 0.12, 0.0, 0, chest, new Batch().add("matte", pill(0.042, 0.06), COAT, [0, -0.05, 0], [0, 0, 0], 1, 1.12));
    const b = new Batch().add("matte", pill(0.036, 0.05), COAT, [0, -0.04, 0]).add("matte", ball(0.045, 12), "#E9DCCB", [0, -0.095, 0.004]);
    // 왼손목의 시간 장치
    if (side < 0) b.add("glow", ring(0.043, 0.012, 18), PAL.cyan, [0, -0.06, 0], [Math.PI / 2, 0, 0]).add("gold", ball(0.022, 10), PAL.gold, [-0.04, -0.06, 0]);
    else b.add("gold", ring(0.041, 0.008, 18), PAL.gold, [0, -0.06, 0], [Math.PI / 2, 0, 0]);
    return { upper, lower: joint(0, -0.105, 0, upper, b), side };
  });
  const head = joint(0, 0.62, 0, body, new Batch()
    // 두건. 뒤로 늘어진 끝과 얼굴을 두른 테가 있다.
    .add("matte", ball(0.2, 22), COAT, [0, 0.12, -0.012], [0, 0, 0], [1, 1.02, 1.02], 1.04)
    .add("matte", cone(0.115, 0.24, 16), COAT, [0, 0.21, -0.16], [-1.05, 0, 0], 1, 1.0)
    .add("matte", ring(0.139, 0.032, 28), COAT, [0, 0.105, 0.123], [-0.12, 0, 0], [1, 1.05, 1], 1.25)
    .add("gold", ring(0.144, 0.007, 30), PAL.gold, [0, 0.105, 0.15], [-0.12, 0, 0], [1, 1.05, 1])
    .add("matte", ball(0.138, 18), "#0D1026", [0, 0.103, 0.082], [0, 0, 0], [1, 1.03, 0.72]));
  const eyes = joint(0, 0.108, 0.176, head, new Batch()
    .add("glow", ball(0.03, 12), "#FFE9A8", [-0.055, 0, 0], [0, -0.25, 0], [0.8, 1.25, 0.5], 1.5)
    .add("glow", ball(0.03, 12), "#FFE9A8", [0.055, 0, 0], [0, 0.25, 0], [0.8, 1.25, 0.5], 1.5));

  // 망토. 어깨에서 아래로 갈수록 늦게 따라온다.
  const cloth = new THREE.PlaneGeometry(1, 1, COLS - 1, ROWS - 1);
  const capeMaterial = ghost ?? p.matte;
  if (!ghost) {
    const c = new THREE.Color(PAL.purple).multiplyScalar(1.25);
    const edge = new THREE.Color(PAL.gold);
    cloth.setAttribute("color", new THREE.Float32BufferAttribute(Array.from({ length: ROWS * COLS }, (_, i) => (Math.floor(i / COLS) === ROWS - 1 ? edge : c).toArray()).flat(), 3));
  }
  const two = capeMaterial.clone();
  two.side = THREE.DoubleSide;
  if (!ghost) two.onBeforeCompile = capeMaterial.onBeforeCompile;
  const cape = new THREE.Mesh(cloth, two);
  cape.castShadow = !ghost;
  cape.frustumCulled = false;
  body.add(cape);

  const v = { x: 0, y: 0, dir: 0, walk: 0, speed: 0, crouch: 0, run: 0, dash: 0, reach: 0, lift: 0, hit: 0, joy: 0, tilt: 0, roll: 0, swing: 0, blink: 2, t: 0, still: 0, first: true, push: 0 };
  const at = cloth.attributes.position as THREE.BufferAttribute;
  return {
    root,
    material: ghost,
    /** 손을 뻗거나 줍는 짧은 몸짓. */
    gesture() {
      v.reach = 1;
    },
    jump() {
      v.first = true;
    },
    update(dt: number, k: Look): void {
      const dx = k.x - v.x;
      const dy = k.y - v.y;
      const far = Math.hypot(dx, dy);
      if (v.first || far > 0.9) {
        v.first = false;
        v.x = k.x;
        v.y = k.y;
        v.dir = k.dir;
        return this.update(dt, k);
      }
      v.t += dt;
      v.walk += (k.act === "rewind" ? -far : far) * 1;
      const speed = dt > 0 ? far / dt : 0;
      const ahead = (dx * Math.cos(k.dir) + dy * Math.sin(k.dir)) / Math.max(dt, 1e-3);
      const pull = Math.max(-1, Math.min(1, (speed - v.speed) * 0.28));
      v.speed = lerp(v.speed, Math.min(6, speed), ease(dt, 16));
      let turn = k.dir - v.dir;
      turn -= Math.PI * 2 * Math.round(turn / Math.PI / 2);
      v.dir += turn * ease(dt, 18);
      v.x = k.x;
      v.y = k.y;
      const moving = v.speed > 0.15 ? 1 : 0;
      v.still = moving ? 0 : v.still + dt;
      v.crouch = lerp(v.crouch, k.sneak || k.hidden ? 1 : 0, ease(dt, 12));
      v.run = lerp(v.run, Math.min(1, v.speed / 3), ease(dt, 14));
      v.dash = lerp(v.dash, k.dash ? 1 : 0, ease(dt, k.dash ? 30 : 9));
      v.lift = lerp(v.lift, k.act === "rewind" ? 1 : 0, ease(dt, 9));
      v.hit = lerp(v.hit, k.act === "caught" ? 1 : 0, ease(dt, 10));
      v.joy = lerp(v.joy, k.act === "won" ? 1 : 0, ease(dt, 8));
      v.push = lerp(v.push, k.push ? 1 : 0, ease(dt, 12));
      v.reach = Math.max(0, v.reach - dt * 2.6);
      v.tilt = lerp(v.tilt, pull, ease(dt, 10));
      v.roll = lerp(v.roll, Math.max(-0.5, Math.min(0.5, turn * 1.6)) * v.run, ease(dt, 9));
      v.swing = lerp(v.swing, ahead * 0.16, ease(dt, 6));

      const w = (v.walk / 0.72) * Math.PI;
      const step = Math.sin(w);
      const breathe = Math.sin(v.t * 2.1) * (1 - v.run);
      const amp = v.run * (0.78 - v.crouch * 0.2) * (1 - v.dash);
      root.position.set(k.x, 0, k.y);
      root.rotation.y = Math.PI / 2 - v.dir;
      const bob = Math.abs(Math.cos(w)) * 0.045 * v.run * (1 - v.dash);
      body.position.y = bob - v.crouch * 0.075 + v.lift * (0.12 + Math.sin(v.t * 5) * 0.02) + v.joy * Math.abs(Math.sin(v.t * 6)) * 0.16 - v.hit * 0.03;
      body.position.x = step * 0.014 * v.run;
      body.rotation.set(v.run * 0.13 + v.tilt * 0.3 + v.crouch * 0.24 + v.dash * 0.62 + v.push * 0.35 - v.hit * 0.5 - v.lift * 0.14, 0, -v.roll * 0.35);
      const squash = 1 + breathe * 0.012 - v.crouch * 0.04;
      hips.scale.set(1 / Math.sqrt(squash), squash, 1 / Math.sqrt(squash));
      hips.rotation.y = step * 0.16 * v.run;
      chest.rotation.y = -step * 0.24 * v.run;
      legs.forEach(({ upper, lower }, i) => {
        const q = i ? -1 : 1;
        const s2 = Math.sin(w) * q;
        const c2 = Math.cos(w) * q;
        upper.rotation.x = -s2 * amp - v.crouch * 0.55 + v.dash * (i ? 0.9 : -0.5) + v.lift * (i ? 0.35 : -0.15) - body.rotation.x * 0.7;
        lower.rotation.x = Math.max(0, c2) * amp * 1.3 + v.crouch * 0.85 + v.dash * 0.5 + v.lift * 0.5;
      });
      arms.forEach(({ upper, lower, side }, i) => {
        const q = i ? 1 : -1;
        const swing = Math.sin(w) * q * amp * 0.95;
        const cheer = v.joy * (2.6 + Math.sin(v.t * 12 + i) * 0.2);
        const reach = i ? Math.sin(Math.min(1, v.reach * 1.4) * Math.PI * 0.5) * 1.5 : 0;
        upper.rotation.x = swing - v.crouch * 0.5 + v.dash * 1.3 - reach - v.push * 1.4 - cheer - v.lift * (i ? 0.3 : 1.7) - v.hit * 2.2 + breathe * 0.04;
        upper.rotation.z = side * (0.22 + v.crouch * 0.12 + v.lift * 0.4 + v.hit * 0.45 + v.joy * 0.25 + breathe * 0.02);
        lower.rotation.x = -0.25 - amp * 0.7 - v.crouch * 0.7 - v.lift * 0.4 + v.dash * 0.3 + reach * 0.15;
      });
      v.blink -= dt;
      if (v.blink < 0) v.blink = 2 + ((v.t * 7.13) % 3);
      const shut = v.blink < 0.11 ? 0.12 : 1;
      eyes.scale.set(1 + v.hit * 0.25, shut * (1 - v.crouch * 0.35 + v.hit * 0.35 - v.joy * 0.45), 1);
      // 가만히 있으면 이쪽저쪽을 살핀다.
      const peek = v.still > 1.2 ? Math.sin(v.t * 0.9) * 0.5 * Math.min(1, v.still - 1.2) : 0;
      head.rotation.set(-body.rotation.x * 0.6 - v.lift * 0.25 + v.hit * 0.3, peek - v.roll * 0.4 + step * 0.05 * v.run, v.roll * 0.25);
      head.position.y = 0.62 + breathe * 0.006 - bob * 0.15;

      const back = v.swing + v.dash * 1.1 + v.crouch * 0.1 + v.lift * 0.9;
      for (let j = 0; j < ROWS; j++) {
        const d = j / (ROWS - 1);
        const spread = 0.13 + d * (0.13 + v.lift * 0.08);
        const flap = Math.sin(v.t * (5 + v.run * 9) - d * 4.2) * d * (0.02 + v.run * 0.045 + v.lift * 0.07 + v.dash * 0.05);
        const angle = Math.min(1.45, d * Math.max(0.02, back) * 1.35);
        for (let i = 0; i < COLS; i++) {
          const u = (i / (COLS - 1)) * 2 - 1;
          const wrapA = u * (1.25 - d * 0.35);
          const r = spread + Math.cos(u * 9 + 1) * 0.012 * d;
          const fall = 0.36 * d;
          at.setXYZ(j * COLS + i, Math.sin(wrapA) * r - v.roll * d * 0.12, 0.575 - fall * Math.cos(angle), -Math.cos(wrapA) * r * 0.92 - Math.sin(angle) * fall - flap + 0.01);
        }
      }
      at.needsUpdate = true;
      cloth.computeVertexNormals();
    },
  };
}
export type Thief = ReturnType<typeof makeThief>;

/** 분신의 겉모습. 가장자리가 밝고 줄무늬가 위로 흐른다. 기록과 어긋나면 찢어지듯 흔들린다. */
export function hologram(s: Shared, tint: string) {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: s.time, uTint: { value: new THREE.Color(tint) }, uOff: { value: 0 }, uFade: { value: 1 } },
    vertexShader: `
      varying vec3 vN, vV; varying float vY; uniform float uTime, uOff;
      void main(){
        vec4 w = modelMatrix * vec4(position, 1.);
        float band = floor(w.y * 16. + uTime * 9.);
        w.x += (fract(sin(band * 12.98) * 437.5) - .5) * uOff * .34;
        vY = w.y;
        vec4 v = viewMatrix * w;
        vN = normalize(normalMatrix * normal); vV = -normalize(v.xyz);
        gl_Position = projectionMatrix * v;
      }`,
    fragmentShader: `
      varying vec3 vN, vV; varying float vY; uniform float uTime, uOff, uFade; uniform vec3 uTint;
      void main(){
        float rim = pow(1. - abs(dot(normalize(vN), vec3(0., 0., 1.))), 1.7);
        float line = .72 + .28 * sin(vY * 95. - uTime * 7.);
        float light = .34 + max(0., dot(normalize(vN), normalize(vec3(-.4, .8, .5)))) * .4;
        vec3 c = uTint * (light * line + rim * 1.5) + vec3(1.) * rim * .25;
        float a = (.66 + rim * .4) * uFade * (1. - uOff * .4 * step(.5, fract(uTime * 11.)));
        gl_FragColor = vec4(c * a, a * .92);
      }`,
    transparent: true, depthWrite: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  });
}
