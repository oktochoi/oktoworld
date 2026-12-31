import * as THREE from "three";
import type { GuardKind } from "@/engines/heist/level";
import { CHASE, DETECTING, INVESTIGATE, SEARCH, STUNNED, SUSPICIOUS } from "@/engines/heist/state";
import { GUARDS } from "@/engines/heist/tuning";
import { ball, Batch, block, gear, glowSprite, PAL, pill, ring, rod, turned, type Paints, type Shared } from "./kit";

export interface GuardLook {
  x: number;
  y: number;
  dir: number;
  state: number;
  t: number;
  gauge: number;
  walk: number;
  phase: number;
}
const CALM = "#8FE9FF";
const WARY = "#FFC65A";
const RAGE = "#FF4A62";
/** 0 평온, 1 의심, 2 발견, 3 추격, 4 멈칫. 눈 모양과 색, 빛이 모두 이것을 따른다. */
export const mood = (state: number) => (state === CHASE ? 3 : state === DETECTING ? 2 : state === SUSPICIOUS || state === INVESTIGATE || state === SEARCH ? 1 : state === STUNNED ? 4 : 0);

/** 화면에 그린 눈. 상태마다 모양이 달라 멀리서도 읽힌다. */
function eyeMaterial(s: Shared, wide: number) {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: s.time, uMood: { value: 0 }, uTint: { value: new THREE.Color(CALM) }, uWide: { value: wide } },
    vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: `
      varying vec2 vUv; uniform float uTime, uMood, uWide; uniform vec3 uTint;
      float pillS(vec2 p, vec2 b, float r){ vec2 d = abs(p) - b; return length(max(d, 0.)) + min(max(d.x, d.y), 0.) - r; }
      void main(){
        vec2 p = (vUv - .5) * vec2(uWide, 1.);
        float side = sign(p.x);
        vec2 q = vec2(abs(p.x) - uWide * .22, p.y);
        float blink = step(.04, fract(uTime * .23));
        float d;
        if (uMood < .5) d = pillS(q, vec2(.02, .13 * blink + .005), .085);
        else if (uMood < 1.5) d = max(pillS(q, vec2(.03, .1), .1), side * .06 + q.y - .04);
        else if (uMood < 3.5) { d = max(pillS(q, vec2(.05, .11), .1), q.y - .03 - q.x * .75 - (uMood > 2.5 ? 0. : .06)); }
        else { vec2 r = vec2(q.x + q.y, q.x - q.y) * .707; d = min(pillS(r, vec2(.15, .012), .03), pillS(r, vec2(.012, .15), .03)); }
        float on = smoothstep(.02, -.02, d);
        float glow = exp(-max(d, 0.) * 9.) * .5;
        float grid = .85 + .15 * step(.5, fract(vUv.y * 22.));
        gl_FragColor = vec4(vec3(.025, .035, .09) + uTint * (on * 2.1 * grid + glow), 1.);
      }`,
  });
}
/** 머리 위의 표시. 눈치가 차오르는 만큼 고리가 채워진다. */
function badgeMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uFill: { value: 0 }, uMood: { value: 0 }, uTint: { value: new THREE.Color(WARY) } },
    vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: `
      varying vec2 vUv; uniform float uFill, uMood; uniform vec3 uTint;
      float seg(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; return length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0., 1.)); }
      void main(){
        vec2 p = (vUv - .5) * 2.;
        float r = length(p);
        float back = smoothstep(.96, .9, r) * .82;
        float a = atan(p.x, p.y) / 6.2831 ; a = a < 0. ? a + 1. : a;
        float band = smoothstep(.03, .0, abs(r - .8) - .1);
        float fill = band * step(a, uFill);
        float mark;
        if (uMood > 1.5) mark = min(seg(p, vec2(0., .42), vec2(0., -.08)) - .1, length(p - vec2(0., -.4)) - .11);
        else { float arc = abs(length(p - vec2(0., .2)) - .23) - .075; if (p.x < 0. && p.y < .2) arc = 1.; mark = min(min(arc, seg(p, vec2(0., -.03), vec2(0., -.12)) - .075), length(p - vec2(0., -.42)) - .1); }
        float m = smoothstep(.03, -.03, mark);
        vec3 c = mix(vec3(.05, .07, .16), uTint, clamp(fill + m + band * .22, 0., 1.));
        gl_FragColor = vec4(c, max(back, band));
        if (gl_FragColor.a < .02) discard;
      }`,
    transparent: true, depthTest: false, depthWrite: false,
  });
}

export function makeGuard(kind: GuardKind, p: Paints, s: Shared) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  const head = new THREE.Group();
  root.add(body);
  body.add(head);
  const wheels: THREE.Object3D[] = [];
  const spins: { node: THREE.Object3D; axis: "x" | "y" | "z"; speed: number }[] = [];
  const legs: THREE.Object3D[] = [];
  const SHELL = kind === "mirror" ? "#D9DDF0" : kind === "sentinel" ? "#7C84B8" : PAL.ivory;
  let eyeY = 0;
  let tall = 1.1;
  const screen = (w: number, h: number, x: number, y: number, z: number, bend = 0.5) => {
    const g = new THREE.PlaneGeometry(w, h, 10, 1);
    const a = g.attributes.position;
    for (let i = 0; i < a.count; i++) a.setZ(i, -a.getX(i) * a.getX(i) * bend * (1 / w));
    const m = new THREE.Mesh(g, eyeMaterial(s, w / h));
    m.position.set(x, y, z);
    return m;
  };
  let eye: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  if (kind === "watcher" || kind === "mirror") {
    const m = kind === "mirror";
    body.add(new Batch()
      .add("gloss", turned([[0.001, 0.1], [0.2, 0.11], [0.235, 0.17], [0.21, 0.36], [0.15, 0.46], [0.001, 0.47]], 24), SHELL, [0, 0, 0])
      .add("gold", ring(0.226, 0.017, 32), m ? "#B9A6FF" : PAL.gold, [0, 0.24, 0], [Math.PI / 2, 0, 0])
      .add("matte", turned([[0.001, 0.07], [0.17, 0.07], [0.19, 0.11]], 20), "#252C57", [0, 0, 0])
      .add("gold", block(0.12, 0.09, 0.03, 0.015), m ? "#B9A6FF" : PAL.gold, [0, 0.31, 0.205], [-0.18, 0, 0])
      .add("glow", ball(0.018, 8), PAL.cyan, [0, 0.31, 0.225])
      .add("matte", rod(0.07, 0.09, 0.09, 14), "#2B3264", [0, 0.49, 0])
      .add("gold", block(0.1, 0.12, 0.05, 0.02), m ? "#8C7CE0" : PAL.brass, [0, 0.27, -0.215], [0.1, 0, 0])
      .build(p));
    for (const side of [-1, 1]) {
      const w = new Batch().add("matte", ring(0.115, 0.04, 22), "#23294F", [0, 0, 0], [0, Math.PI / 2, 0]).add("gold", rod(0.055, 0.055, 0.06, 14), m ? "#B9A6FF" : PAL.gold, [0, 0, 0], [0, 0, Math.PI / 2]);
      for (let i = 0; i < 5; i++) w.add("gold", block(0.02, 0.19, 0.02, 0.005, 1), PAL.brass, [0, 0, 0], [(i * Math.PI) / 5, 0, 0]);
      const node = w.build(p);
      node.position.set(side * 0.22, 0.15, 0);
      body.add(node);
      wheels.push(node);
    }
    head.position.y = 0.56;
    const h = new Batch()
      .add("gloss", ball(0.2, 24), SHELL, [0, 0.1, 0], [0, 0, 0], [1.12, 0.86, 1])
      .add("matte", block(0.36, 0.2, 0.1, 0.045, 3), "#131935", [0, 0.1, 0.145])
      .add("gold", ring(0.052, 0.012, 18), m ? "#B9A6FF" : PAL.gold, [0.215, 0.1, 0], [0, Math.PI / 2, 0])
      .add("gold", ring(0.052, 0.012, 18), m ? "#B9A6FF" : PAL.gold, [-0.215, 0.1, 0], [0, Math.PI / 2, 0])
      .add("matte", rod(0.008, 0.012, 0.16, 8), "#2B3264", [0.08, 0.32, -0.04], [0.15, 0, -0.2])
      .add("glow", ball(0.028, 10), m ? "#B79BFF" : "#FF8A5A", [0.096, 0.41, -0.052]);
    if (m) for (let i = 0; i < 6; i++) h.add("gold", block(0.02, 0.17, 0.09, 0.008, 1), "#CFC6FF", [Math.sin(i * 1.05) * 0.21, 0.25, Math.cos(i * 1.05) * 0.16 - 0.05], [0, i * 1.05, 0]);
    head.add(h.build(p));
    eye = screen(0.31, 0.165, 0, 0.1, 0.2) as typeof eye;
    head.add(eye);
    eyeY = 0.68;
    tall = 1.22;
  } else if (kind === "seeker") {
    body.add(new Batch()
      .add("gloss", turned([[0.001, -0.12], [0.12, -0.1], [0.22, 0], [0.19, 0.08], [0.1, 0.14], [0.001, 0.155]], 24), "#EAF0FF", [0, 0, 0])
      .add("gold", ring(0.222, 0.018, 34), PAL.gold, [0, 0.005, 0], [Math.PI / 2, 0, 0])
      .add("matte", block(0.3, 0.16, 0.1, 0.04, 3), "#131935", [0, 0.015, 0.165])
      .add("glow", rod(0.07, 0.05, 0.02, 18), PAL.cyan, [0, -0.125, 0])
      .build(p));
    for (const side of [-1, 1]) {
      body.add(new Batch().add("gold", ring(0.12, 0.014, 26), PAL.gold, [side * 0.35, 0.05, 0], [Math.PI / 2, 0, 0]).add("matte", block(0.14, 0.03, 0.05, 0.01), "#2B3264", [side * 0.25, 0.04, 0]).add("matte", rod(0.025, 0.03, 0.06, 10), "#2B3264", [side * 0.35, 0.05, 0]).build(p));
      const fan = new Batch().add("gloss", block(0.2, 0.008, 0.035, 0.003, 1), "#C9D6FF", [0, 0, 0], [0.2, 0, 0]).add("gloss", block(0.035, 0.008, 0.2, 0.003, 1), "#C9D6FF", [0, 0, 0], [0, 0, 0.2]).build(p, { cast: false });
      fan.position.set(side * 0.35, 0.085, 0);
      body.add(fan);
      spins.push({ node: fan, axis: "y", speed: side * 26 });
    }
    eye = screen(0.26, 0.13, 0, 0.015, 0.219) as typeof eye;
    body.add(eye);
    eyeY = 0.95;
    tall = 1.42;
  } else if (kind === "sentinel") {
    body.add(new Batch()
      .add("gloss", block(0.56, 0.42, 0.42, 0.1, 4), SHELL, [0, 0.62, 0])
      .add("gloss", block(0.38, 0.2, 0.32, 0.07, 3), "#59619A", [0, 0.36, 0])
      .add("gold", block(0.58, 0.045, 0.44, 0.02), PAL.gold, [0, 0.47, 0])
      .add("gold", gear(0.1, 12, 0.03), PAL.gold, [0, 0.64, 0.225], [Math.PI / 2, 0, 0])
      .add("glow", ball(0.035, 12), PAL.cyan, [0, 0.64, 0.24])
      .add("matte", block(0.3, 0.28, 0.12, 0.03), "#2B3264", [0, 0.66, -0.24])
      .build(p));
    for (const side of [-1, 1]) {
      const arm = new THREE.Group();
      arm.position.set(side * 0.36, 0.76, 0);
      arm.add(new Batch()
        .add("gloss", ball(0.15, 18), SHELL, [0, 0.02, 0], [0, 0, 0], [0.9, 1, 1.05])
        .add("gold", ring(0.14, 0.015, 26), PAL.gold, [side * 0.02, 0, 0], [0, Math.PI / 2, 0])
        .add("matte", pill(0.06, 0.14), "#2B3264", [side * 0.02, -0.17, 0])
        .add("gloss", block(0.17, 0.2, 0.19, 0.05, 3), SHELL, [side * 0.03, -0.35, 0.03])
        .add("gold", block(0.18, 0.03, 0.2, 0.012), PAL.gold, [side * 0.03, -0.27, 0.03])
        .build(p));
      body.add(arm);
      legs.push(arm);
      const leg = new THREE.Group();
      leg.position.set(side * 0.13, 0.3, 0);
      leg.add(new Batch().add("matte", pill(0.07, 0.08), "#2B3264", [0, -0.06, 0]).add("gloss", block(0.2, 0.15, 0.28, 0.05, 3), SHELL, [0, -0.215, 0.03]).add("gold", block(0.21, 0.025, 0.29, 0.01), PAL.gold, [0, -0.16, 0.03]).build(p));
      root.add(leg);
      legs.push(leg);
    }
    head.position.y = 0.86;
    head.add(new Batch()
      .add("gloss", block(0.36, 0.22, 0.32, 0.08, 4), SHELL, [0, 0.08, 0])
      .add("matte", block(0.31, 0.12, 0.08, 0.03, 3), "#131935", [0, 0.08, 0.14])
      .add("gold", block(0.05, 0.1, 0.3, 0.02), PAL.gold, [0, 0.21, -0.01])
      .build(p));
    eye = screen(0.28, 0.1, 0, 0.08, 0.186, 0.3) as typeof eye;
    head.add(eye);
    eyeY = 0.94;
    tall = 1.42;
  } else {
    // 시간 장치를 지키는 거대한 시계
    body.add(new Batch()
      .add("gloss", turned([[0.001, 0], [0.62, 0], [0.64, 0.06], [0.5, 0.12], [0.34, 0.2], [0.26, 0.42], [0.001, 0.44]], 32), "#3A3370", [0, 0, 0])
      .add("gold", ring(0.6, 0.03, 44), PAL.gold, [0, 0.07, 0], [Math.PI / 2, 0, 0])
      .add("gold", ring(0.3, 0.025, 36), PAL.gold, [0, 0.3, 0], [Math.PI / 2, 0, 0])
      .build(p));
    head.position.y = 1.12;
    const face = new Batch().add("gold", ring(0.66, 0.055, 60), PAL.gold, [0, 0, 0]).add("gloss", rod(0.62, 0.62, 0.1, 48), "#2A2358", [0, 0, -0.03], [Math.PI / 2, 0, 0]).add("matte", rod(0.3, 0.3, 0.12, 36), "#131935", [0, 0, 0], [Math.PI / 2, 0, 0]).add("gold", ring(0.3, 0.025, 40), PAL.gold, [0, 0, 0.06]);
    for (let i = 0; i < 12; i++) face.add("gold", block(i % 3 ? 0.03 : 0.055, 0.13, 0.03, 0.01), PAL.gold, [Math.sin((i * Math.PI) / 6) * 0.52, Math.cos((i * Math.PI) / 6) * 0.52, 0.035], [0, 0, (-i * Math.PI) / 6]);
    for (const side of [-1, 1]) for (let i = 0; i < 4; i++) face.add("gloss", block(0.34 - i * 0.05, 0.07, 0.04, 0.02), i % 2 ? "#6E5BC0" : PAL.ivory, [side * (0.84 - i * 0.02), 0.28 - i * 0.16, -0.05], [0, 0, side * (0.42 - i * 0.24)]);
    head.add(face.build(p));
    for (const [r, x, y, z, sp] of [[0.4, 0, 0, -0.2, 0.7], [0.24, 0.5, -0.5, -0.14, -1.2], [0.2, -0.52, -0.46, -0.14, 1.5]] as const) {
      const g = new Batch().add("gold", gear(r, Math.round(r * 44), 0.05), PAL.brass, [0, 0, 0], [Math.PI / 2, 0, 0]).build(p);
      g.position.set(x, y, z);
      head.add(g);
      spins.push({ node: g, axis: "z", speed: sp });
    }
    for (const [l, sp] of [[0.5, -1.4], [0.36, -0.22]] as const) {
      const hand = new Batch().add("gloss", block(0.035, l, 0.02, 0.008), PAL.ivory, [0, l / 2 + 0.05, 0]).build(p, { cast: false });
      hand.position.z = 0.08;
      head.add(hand);
      spins.push({ node: hand, axis: "z", speed: sp });
    }
    eye = screen(0.46, 0.27, 0, 0, 0.068, 0) as typeof eye;
    head.add(eye);
    eyeY = 1.12;
    tall = 2.1;
  }
  const badge = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.4), badgeMaterial());
  badge.renderOrder = 20;
  badge.position.y = tall + 0.12;
  root.add(badge);
  const glow = glowSprite(CALM, kind === "chronos" ? 2.4 : 0.9, 0.35);
  glow.position.set(0, eyeY, 0.25);
  root.add(glow);
  const tint = new THREE.Color(CALM);
  const goal = new THREE.Color();
  let last = 0;
  let shake = 0;
  return {
    root,
    eye: kind === "chronos" ? null : GUARDS[kind],
    tint,
    update(dt: number, g: GuardLook, camera: THREE.Camera) {
      const m = kind === "chronos" ? (g.state === STUNNED ? 4 : g.state === CHASE ? 3 : g.state === DETECTING ? 2 : g.phase > 0 ? 1 : 0) : mood(g.state);
      goal.set(m === 0 ? (kind === "mirror" ? "#C3AEFF" : CALM) : m === 4 ? "#9AA6D8" : m === 1 ? WARY : m === 2 ? "#FF9A4A" : RAGE);
      tint.lerp(goal, 1 - Math.exp(-dt * 12));
      eye.material.uniforms.uTint.value.copy(tint);
      eye.material.uniforms.uMood.value = m;
      (glow.material as THREE.SpriteMaterial).color.copy(tint);
      (glow.material as THREE.SpriteMaterial).opacity = m === 4 ? 0.1 : m > 1 ? 0.7 : 0.32;
      const t = s.time.value;
      const moved = g.walk - last;
      last = g.walk;
      root.position.set(g.x, 0, g.y);
      root.rotation.y = Math.PI / 2 - g.dir;
      for (const w of wheels) w.rotation.x += moved / 0.15;
      for (const q of spins) q.node.rotation[q.axis] += dt * q.speed * (m === 4 ? 0.1 : m === 3 ? 1.8 : 1);
      shake = m === 2 ? Math.min(1, shake + dt * 5) : Math.max(0, shake - dt * 4);
      const jitter = Math.sin(t * 46) * 0.012 * shake;
      if (kind === "seeker") {
        body.position.set(jitter, 0.95 + Math.sin(t * 2.3) * 0.05 - (m === 4 ? 0.35 : 0), 0);
        body.rotation.set(Math.min(0.35, (moved / Math.max(dt, 1e-3)) * 0.12), 0, Math.sin(t * 1.7) * 0.05 + (m === 4 ? Math.sin(t * 9) * 0.3 : 0));
      } else if (kind === "sentinel") {
        const step = Math.sin((g.walk / 0.42) * Math.PI);
        body.position.set(step * 0.03 + jitter, Math.abs(step) * 0.035 - (m === 4 ? 0.06 : 0), 0);
        body.rotation.z = -step * 0.05;
        legs.forEach((l, i) => (l.rotation.x = (i < 2 ? -1 : 1) * step * (i % 2 ? 1 : -1) * 0.38 - (i < 2 && m === 3 ? 0.8 : 0)));
        head.rotation.y = m === 1 ? Math.sin(t * 2.6) * 0.5 : 0;
      } else if (kind === "chronos") {
        body.position.x = jitter * 2;
        head.position.y = 1.12 + Math.sin(t * 1.3) * 0.05 - (m === 4 ? 0.24 : 0);
        head.rotation.x = m === 4 ? 0.5 : m === 2 ? -0.12 : 0;
      } else {
        body.position.x = jitter;
        body.rotation.x = Math.min(0.2, (moved / Math.max(dt, 1e-3)) * 0.05) * (m === 3 ? 1.3 : 1);
        head.rotation.set(m === 4 ? 0.35 : 0, m === 1 ? Math.sin(t * 3) * 0.45 : m === 4 ? Math.sin(t * 7) * 0.4 : 0, m === 1 ? 0.16 : 0);
        head.position.y = 0.56 + (m > 1 && m < 4 ? 0.05 : 0) + Math.sin(t * 2.2) * 0.006;
      }
      badge.visible = kind !== "chronos" && m > 0 && m < 4;
      if (badge.visible) {
        const u = badge.material.uniforms;
        u.uFill.value = m === 3 ? 1 : g.gauge;
        u.uMood.value = m;
        u.uTint.value.copy(tint);
        badge.quaternion.copy(root.quaternion).invert().multiply(camera.quaternion);
        badge.scale.setScalar(m === 3 ? 1.12 + Math.sin(t * 16) * 0.1 : 1);
      }
    },
  };
}
export type Guard = ReturnType<typeof makeGuard>;
