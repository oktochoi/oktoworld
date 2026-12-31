import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export const PAL = {
  navy: "#10182B", midnight: "#182745", purple: "#56458B", gold: "#F3C66A", cyan: "#61F5E3", moon: "#CADCFF", danger: "#FF5267", ivory: "#F5F0E6",
  wood: "#4A2F33", velvet: "#8E2746", brass: "#C99543", stone: "#C9C6D6", leaf: "#3F8F78",
} as const;
/** 층마다 바탕색만 바꾼다. 위험과 시간의 색은 어디서나 같다. */
export interface Theme {
  tileA: string;
  tileB: string;
  vein: string;
  wall: string;
  panel: string;
  carpet: string;
  back: [string, string];
}
export const THEMES: Record<string, Theme> = {
  gallery: { tileA: "#E4DFE4", tileB: "#8E94BC", vein: "#6E76A6", wall: "#4C5490", panel: "#5A63A4", carpet: "#9C2C48", back: ["#2A3870", "#0E1530"] },
  hall: { tileA: "#EFE2CC", tileB: "#A8899A", vein: "#A07A62", wall: "#624A86", panel: "#735899", carpet: "#A32B3E", back: ["#43306B", "#140F2B"] },
  vault: { tileA: "#C7D6E4", tileB: "#66799F", vein: "#4C6A92", wall: "#35527F", panel: "#416396", carpet: "#3F3C86", back: ["#1E4465", "#0A1428"] },
  clock: { tileA: "#E6D9C6", tileB: "#7D7696", vein: "#8F6F55", wall: "#574873", panel: "#695887", carpet: "#2F6170", back: ["#3A3168", "#120F27"] },
};

export interface Shared {
  bake: { value: THREE.Texture };
  size: { value: THREE.Vector2 };
  focus: { value: THREE.Vector3 };
  eye: { value: THREE.Vector3 };
  time: { value: number };
  /** 0 지금, 1 되감는 중. */
  rewind: { value: number };
}
export const shared = (): Shared => ({
  bake: { value: new THREE.Texture() },
  size: { value: new THREE.Vector2(1, 1) },
  focus: { value: new THREE.Vector3() },
  eye: { value: new THREE.Vector3(1, 1, 1).normalize() },
  time: { value: 0 },
  rewind: { value: 0 },
});
const VERTEX = `#include <worldpos_vertex>
vWp = (modelMatrix * vec4(transformed, 1.)).xyz;
#ifdef USE_INSTANCING
vWp = (modelMatrix * instanceMatrix * vec4(transformed, 1.)).xyz;
#endif`;
/** 구워 둔 빛(rgb)과 구석의 그늘(a)을 더한다. 벽은 바로 앞 바닥에 구운 빛을 빌려 쓴다. */
const LIGHT = `{
  vec3 wn = inverseTransformDirection(normal, viewMatrix);
  vec4 L = texture2D(uBake, (vWp.xz + wn.xz * .34) / uSize);
  float up = smoothstep(2.6, .1, vWp.y);
  float foot = mix(L.a, 1., smoothstep(-.02, .55, vWp.y));
  outgoingLight *= mix(.42, 1., foot);
  outgoingLight += diffuseColor.rgb * L.rgb * (.35 + .65 * up) * mix(1., .8, metalnessFactor);
}
#include <opaque_fragment>`;
/** 나를 가리는 벽은 그물처럼 비운다. 카메라와 나를 잇는 줄에서 가까운 점만 버린다. */
const FADE = `{
  vec3 rel = vWp - uFocus;
  float along = dot(rel, uEye);
  float side = length(rel - uEye * along);
  float hole = smoothstep(1.05, .62, side) * smoothstep(.25, .7, along) * step(.3, vWp.y);
  vec2 c = floor(mod(gl_FragCoord.xy, 4.));
  float m = mod(c.x * 2. + c.y * 3. + c.x * c.y, 4.) / 4. + .1;
  if (hole * .86 > m) discard;
}
#include <clipping_planes_fragment>`;
export function lit(material: THREE.MeshStandardMaterial, s: Shared, { fade = false, body = "" }: { fade?: boolean; body?: string } = {}) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uBake: s.bake, uSize: s.size, uFocus: s.focus, uEye: s.eye, uTime: s.time });
    shader.vertexShader = `varying vec3 vWp;\n${shader.vertexShader}`.replace("#include <worldpos_vertex>", VERTEX);
    shader.fragmentShader = `varying vec3 vWp;\nuniform sampler2D uBake; uniform vec2 uSize; uniform vec3 uFocus, uEye; uniform float uTime;\n${body ? HASH : ""}${shader.fragmentShader}`
      .replace("#include <opaque_fragment>", LIGHT)
      .replace("#include <color_fragment>", `#include <color_fragment>\n${body}`);
    if (fade) shader.fragmentShader = shader.fragmentShader.replace("#include <clipping_planes_fragment>", FADE);
  };
  material.customProgramCacheKey = () => `${fade}${body}`;
  return material;
}
export const HASH = `
float h2(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float v=0., a=.5; for(int i=0;i<4;i++){ v+=a*n2(p); p=p*2.03+17.1; a*=.5; } return v; }
`;
export interface Paints {
  matte: THREE.MeshStandardMaterial;
  gloss: THREE.MeshStandardMaterial;
  gold: THREE.MeshStandardMaterial;
  glow: THREE.MeshBasicMaterial;
  glass: THREE.MeshPhysicalMaterial | THREE.MeshStandardMaterial;
  /** 가리면 비우는 벽과 기둥. */
  wall: THREE.MeshStandardMaterial;
  trim: THREE.MeshStandardMaterial;
}
export function paints(s: Shared): Paints {
  const std = (o: THREE.MeshStandardMaterialParameters, fade = false, body = "") => lit(new THREE.MeshStandardMaterial({ vertexColors: true, ...o }), s, { fade, body });
  return {
    matte: std({ roughness: 0.78 }),
    gloss: std({ roughness: 0.24, metalness: 0.05 }),
    gold: std({ roughness: 0.27, metalness: 0.88 }),
    glow: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
    glass: new THREE.MeshStandardMaterial({ color: "#BFE6FF", roughness: 0.05, metalness: 0.4, transparent: true, opacity: 0.22, depthWrite: false }),
    // 회벽의 얼룩과 위아래 색 차이. 넓은 면이 한 가지 색으로 비어 보이지 않게 한다.
    wall: std({ roughness: 0.7 }, true, "diffuseColor.rgb *= .86 + .26 * fbm(vWp.xz * 1.7 + vWp.y * 2.3) + .06 * vWp.y;"),
    trim: std({ roughness: 0.3, metalness: 0.85 }, true),
  };
}
export type Kind = keyof Paints;

const cache = new Map<string, THREE.BufferGeometry>();
const keep = (key: string, make: () => THREE.BufferGeometry) => {
  let g = cache.get(key);
  if (!g) {
    g = make();
    if (g.index) g = g.toNonIndexed();
    for (const name of Object.keys(g.attributes)) if (name !== "position" && name !== "normal") g.deleteAttribute(name);
    cache.set(key, g);
  }
  return g;
};
/** 모서리를 깎은 상자. */
export const block = (w: number, h: number, d: number, r = 0.03, seg = 2) => keep(`b${w},${h},${d},${r},${seg}`, () => new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2.01, h / 2.01, d / 2.01)));
/** 옆모습을 돌려 만든 몸. [반지름, 높이]의 줄. */
export const turned = (profile: readonly (readonly [number, number])[], seg = 20) =>
  keep(`l${seg}${profile.join()}`, () => new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), seg));
export const ball = (r: number, seg = 14) => keep(`s${r},${seg}`, () => new THREE.SphereGeometry(r, seg, Math.round(seg * 0.7)));
export const pill = (r: number, l: number, seg = 10) => keep(`p${r},${l},${seg}`, () => new THREE.CapsuleGeometry(r, l, 4, seg));
export const ring = (r: number, t: number, seg = 24) => keep(`t${r},${t},${seg}`, () => new THREE.TorusGeometry(r, t, 8, seg));
export const rod = (a: number, b: number, h: number, seg = 16) => keep(`c${a},${b},${h},${seg}`, () => new THREE.CylinderGeometry(a, b, h, seg));
export const cone = (r: number, h: number, seg = 12) => keep(`n${r},${h},${seg}`, () => new THREE.ConeGeometry(r, h, seg));
/** 톱니바퀴. 이의 옆면까지 깎인 한 덩이다. */
export const gear = (r: number, teeth: number, h: number) =>
  keep(`g${r},${teeth},${h}`, () => {
    const shape = new THREE.Shape();
    for (let i = 0; i < teeth * 4; i++) {
      const a = (i / (teeth * 4)) * Math.PI * 2;
      const q = r * (i % 4 < 2 ? 1 : 0.84);
      if (i) shape.lineTo(Math.cos(a) * q, Math.sin(a) * q);
      else shape.moveTo(q, 0);
    }
    shape.closePath();
    const hub = new THREE.Path();
    hub.absarc(0, 0, r * 0.2, 0, Math.PI * 2, true);
    shape.holes.push(hub);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const hole = new THREE.Path();
      hole.absarc(Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5, r * 0.17, 0, Math.PI * 2, true);
      shape.holes.push(hole);
    }
    const g = new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 1, curveSegments: 10 });
    g.rotateX(-Math.PI / 2);
    return g;
  });
/** 면이 살아 있는 보석. 윗면과 허리, 뾰족한 밑. */
export const jewel = (r: number, sides = 8) =>
  keep(`j${r},${sides}`, () => {
    const g = new THREE.LatheGeometry([[0, -r * 1.05], [r, r * 0.12], [r * 0.92, r * 0.3], [r * 0.55, r * 0.62], [0, r * 0.62]].map(([x, y]) => new THREE.Vector2(x, y)), sides).toNonIndexed();
    g.computeVertexNormals();
    return g;
  });

const color = new THREE.Color();
const matrix = new THREE.Matrix4();
const quat = new THREE.Quaternion();
const euler = new THREE.Euler();
/** 같은 재질의 모양을 한 덩이로 모은다. 물건이 수백 개여도 그리는 명령은 재질 수만큼이다. */
export class Batch {
  private readonly parts = new Map<Kind, THREE.BufferGeometry[]>();
  add(kind: Kind, geometry: THREE.BufferGeometry, tint: string, at: readonly [number, number, number], turn: readonly [number, number, number] = [0, 0, 0], scale: number | readonly [number, number, number] = 1, shade = 1) {
    const g = geometry.clone();
    const k = typeof scale === "number" ? [scale, scale, scale] : scale;
    matrix.compose(new THREE.Vector3(...at), quat.setFromEuler(euler.set(...turn)), new THREE.Vector3(k[0], k[1], k[2]));
    g.applyMatrix4(matrix);
    color.set(tint).multiplyScalar(shade);
    const n = g.attributes.position.count;
    const c = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) c.set([color.r, color.g, color.b], i * 3);
    g.setAttribute("color", new THREE.BufferAttribute(c, 3));
    const list = this.parts.get(kind);
    if (list) list.push(g);
    else this.parts.set(kind, [g]);
    return this;
  }
  build(p: Paints, { cast = true, receive = true } = {}) {
    const out = new THREE.Group();
    for (const [kind, list] of this.parts) {
      const mesh = new THREE.Mesh(mergeGeometries(list)!, p[kind]);
      list.forEach((g) => g.dispose());
      mesh.castShadow = cast && kind !== "glow" && kind !== "glass";
      mesh.receiveShadow = receive && kind !== "glow" && kind !== "glass";
      if (kind === "glass") mesh.renderOrder = 4;
      out.add(mesh);
    }
    return out;
  }
}
/** 한 번 만든 모양과 재질, 그림을 빠짐없이 돌려준다. 함께 쓰는 모양(cache)은 남긴다. */
export function drop(root: THREE.Object3D, spare: ReadonlySet<unknown> = new Set()) {
  const shapes = new Set(cache.values());
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.geometry && !shapes.has(m.geometry) && !spare.has(m.geometry)) m.geometry.dispose();
    for (const mat of m.material ? (Array.isArray(m.material) ? m.material : [m.material]) : []) {
      if (spare.has(mat)) continue;
      for (const v of Object.values(mat)) if (v instanceof THREE.Texture && !spare.has(v)) v.dispose();
      mat.dispose();
    }
  });
}
export function dropShapes() {
  cache.forEach((g) => g.dispose());
  cache.clear();
}
let halo: THREE.Texture | null = null;
/** 부드러운 빛 덩이. 등불과 보석, 알갱이가 함께 쓴다. */
export function haloMap() {
  if (halo) return halo;
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, "rgba(255,255,255,1)");
  r.addColorStop(0.25, "rgba(255,255,255,.45)");
  r.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  return (halo = new THREE.CanvasTexture(c));
}
export const glowSprite = (tint: string, size: number, opacity = 0.7) => {
  const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloMap(), color: tint, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity }));
  m.scale.setScalar(size);
  m.renderOrder = 6;
  return m;
};
