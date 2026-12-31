import * as THREE from "three";
import { ROOM, type Bag } from "@/engines/airport/baggage";
import { itemOf, type Material, type Thing } from "@/engines/airport/items";
import { rayBag, shellSize } from "../models/bags";
import { itemGeometry } from "../models/items";

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}
/**
 * 두께를 재는 붓. 뒷면의 깊이는 더하고 앞면의 깊이는 빼면, 한 점을 지나는 빛이 물질 속을 지난 길이가 남는다.
 * 재질이 삼키는 양을 곱해 그대로 더하므로 그리는 순서와 관계없이 같은 답이 나온다.
 */
const VERT = /* glsl */ `
attribute vec3 ray; varying vec3 vRay; varying float vDepth; varying vec3 vN;
uniform float middle;
void main() {
  vRay = ray;
  vec4 p = modelViewMatrix * vec4(position, 1.0);
  vDepth = -p.z - middle;
  vN = normalMatrix * normal;
  gl_Position = projectionMatrix * p;
}`;
const FRAG = /* glsl */ `
varying vec3 vRay; varying float vDepth; varying vec3 vN;
uniform float dim, edge, line, glow;
void main() {
  float side = gl_FrontFacing ? -1.0 : 1.0;
  vec3 a = vRay * side * vDepth;
  if (gl_FrontFacing) {
    float rim = pow(1.0 - min(1.0, abs(normalize(vN).z)), 3.0);
    a += vRay * rim * edge + vec3(0.55, 0.5, 0.4) * smoothstep(0.55, 1.0, rim) * line * step(0.001, vRay.r);
    a += vec3(0.0, 0.5, 0.0) * glow * step(0.001, vRay.r) * rim;
  }
  gl_FragColor = vec4(a * dim, 0.0);
}`;
/** 쌓인 양을 화면의 빛으로. 남는 빛 = e^-(쌓인 양). */
const LIGHT = /* glsl */ `
varying vec2 vUv;
uniform sampler2D sum; uniform vec2 cell; uniform float noise, sharp, mono, sweep, time, on, dark;
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  vec3 a = texture2D(sum, vUv).rgb;
  if (sharp > 0.0) {
    vec3 near = 0.25 * (texture2D(sum, vUv + vec2(cell.x, 0.0)).rgb + texture2D(sum, vUv - vec2(cell.x, 0.0)).rgb + texture2D(sum, vUv + vec2(0.0, cell.y)).rgb + texture2D(sum, vUv - vec2(0.0, cell.y)).rgb);
    a = max(vec3(0.0), a + (a - near) * sharp);
  }
  vec3 paper = mix(vec3(0.93, 0.975, 0.985), vec3(0.86, 0.93, 0.95), length(vUv - 0.5) * 1.1);
  float grain = hash(floor(vUv / cell) + floor(time * 12.0));
  vec3 c = paper * exp(-a * 1.18 * (1.0 + (grain - 0.5) * noise * 1.6)) + (grain - 0.5) * noise * 0.35;
  // 아직 지나지 않은 쪽은 비어 있다
  float shown = step(vUv.x, sweep);
  c = mix(paper * 0.94, c, shown);
  float beam = exp(-abs(vUv.x - sweep) * 60.0) * step(sweep, 0.999);
  c += vec3(-0.35, 0.05, 0.12) * beam;
  c *= 1.0 - 0.018 * step(0.5, fract(gl_FragCoord.y / 3.0));
  float g = dot(c, vec3(0.3, 0.59, 0.11));
  c = mix(c, vec3(g) * vec3(0.96, 1.0, 1.02), mono);
  c = mix(vec3(0.035, 0.11, 0.17), c, on);
  gl_FragColor = vec4(c, 1.0);
}`;
export interface ScanLook {
  /** 선명한 화면의 단계 0~3. */
  clarity: number;
  outline: boolean;
  glow: boolean;
  keep: Material | null;
  mono: boolean;
  /** 왼쪽부터 드러난 비율. */
  sweep: number;
  on: boolean;
  zoom: number;
  panX: number;
  panY: number;
}
const DEPTH = 20;

export class Xray {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 60);
  private readonly target = new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType, depthBuffer: false, magFilter: THREE.LinearFilter });
  private readonly brush = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, uniforms: { middle: { value: DEPTH }, dim: { value: 1 }, edge: { value: 0.5 }, line: { value: 0 }, glow: { value: 0 } } });
  private readonly sheet: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private readonly flat = new THREE.Scene();
  private readonly eye = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly holder = new THREE.Group();
  private readonly pickers = new THREE.Raycaster();
  private meshes: { thing: Thing; mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> }[] = [];
  private bag: Bag | null = null;
  constructor(renderer: THREE.WebGLRenderer) {
    this.renderer = renderer;
    this.camera.position.z = DEPTH;
    this.scene.add(this.holder);
    this.sheet = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }", fragmentShader: LIGHT, depthTest: false, depthWrite: false, uniforms: { sum: { value: this.target.texture }, cell: { value: new THREE.Vector2() }, noise: { value: 0 }, sharp: { value: 0 }, mono: { value: 0 }, sweep: { value: 1 }, time: { value: 0 }, on: { value: 1 }, dark: { value: 0 } } }));
    this.flat.add(this.sheet);
  }
  load(bag: Bag | null) {
    for (const { mesh } of this.meshes) mesh.material.dispose();
    this.meshes = [];
    this.holder.clear();
    this.bag = bag;
    if (!bag) return;
    const frame = new THREE.Mesh(rayBag(bag.size), this.brush.clone());
    frame.material.uniforms.edge.value = 0.2;
    this.holder.add(frame);
    const { w, h } = ROOM[bag.size];
    for (const thing of bag.things) {
      const mesh = new THREE.Mesh(itemGeometry(thing.id, thing.color), this.brush.clone());
      mesh.position.set(thing.x - w / 2, h / 2 - thing.y, (thing.layer - 0.5) * 1.4);
      mesh.rotation.z = thing.angle;
      mesh.userData.key = thing.key;
      this.holder.add(mesh);
      this.meshes.push({ thing, mesh });
    }
  }
  /** 가방이 화면에 꽉 차는 배율에 확대와 이동을 더한다. */
  private frame(rect: Rect, look: ScanLook) {
    const { w, h } = shellSize(this.bag?.size ?? "M");
    const span = Math.max((h + 2.4) / 2, (w + 1.2) / 2 / (rect.w / rect.h)) / look.zoom;
    this.camera.top = span;
    this.camera.bottom = -span;
    this.camera.right = (span * rect.w) / rect.h;
    this.camera.left = -this.camera.right;
    const roomX = Math.max(0, w / 2 + 0.6 - this.camera.right);
    const roomY = Math.max(0, h / 2 + 1.2 - span);
    this.camera.position.x = look.panX * roomX;
    this.camera.position.y = look.panY * roomY;
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();
  }
  draw(rect: Rect, view: { height: number; dpr: number }, look: ScanLook, time: number, calm: boolean) {
    const r = this.renderer;
    const width = Math.round(Math.min(rect.w * view.dpr, [330, 520, 860, 1600][look.clarity] * Math.max(1, look.zoom * 0.7)));
    const height = Math.max(2, Math.round((width * rect.h) / rect.w));
    if (this.target.width !== width || this.target.height !== height) this.target.setSize(width, height);
    this.frame(rect, look);
    for (const { thing, mesh } of this.meshes) {
      const u = mesh.material.uniforms;
      const item = itemOf(thing.id);
      u.dim.value = look.keep && item.material !== look.keep ? 0.09 : 1;
      u.edge.value = 0.35 + look.clarity * 0.12;
      u.line.value = look.outline ? 0.9 : 0;
      u.glow.value = look.glow && item.category === "special" ? 1.2 + (calm ? 0 : Math.sin(time * 3) * 0.6) : 0;
      if (thing.alive) {
        const beat = calm ? 0 : Math.sin(time * 5 + thing.key);
        mesh.scale.set(1 + beat * 0.09, 1 - beat * 0.07, 1);
        mesh.rotation.z = thing.angle + (calm ? 0 : Math.sin(time * 3.1 + thing.key) * 0.16);
      }
    }
    const auto = r.autoClear;
    r.autoClear = false;
    r.setRenderTarget(this.target);
    r.setClearColor(0x000000, 0);
    r.clear();
    if (this.bag) r.render(this.scene, this.camera);
    r.setRenderTarget(null);
    const y = view.height - rect.y - rect.h;
    r.setScissorTest(true);
    r.setScissor(rect.x, y, rect.w, rect.h);
    r.setViewport(rect.x, y, rect.w, rect.h);
    const u = this.sheet.material.uniforms;
    u.cell.value.set(1 / width, 1 / height);
    u.noise.value = [0.2, 0.11, 0.05, 0][look.clarity];
    u.sharp.value = [0, 0, 0.5, 1.1][look.clarity];
    u.mono.value = look.mono ? 1 : 0;
    u.sweep.value = look.sweep;
    u.time.value = calm ? 0 : time % 100;
    u.on.value = look.on ? 1 : 0;
    r.render(this.flat, this.eye);
    r.setScissorTest(false);
    r.autoClear = auto;
  }
  /** 화면의 한 점(0~1)에 놓인 물건. 위층부터 본다. */
  pick(u: number, v: number): number | null {
    this.pickers.setFromCamera(new THREE.Vector2(u * 2 - 1, 1 - v * 2), this.camera);
    const hit = this.pickers.intersectObjects(this.meshes.map((m) => m.mesh), false)[0];
    return hit ? (hit.object.userData.key as number) : null;
  }
  /** 물건이 화면에서 놓인 자리와 크기(0~1). */
  where(key: number): Rect | null {
    const found = this.meshes.find((m) => m.thing.key === key);
    if (!found) return null;
    const box = new THREE.Box3().setFromObject(found.mesh);
    const a = box.min.project(this.camera);
    const b = box.max.project(this.camera);
    return { x: (a.x + 1) / 2, y: (1 - b.y) / 2, w: (b.x - a.x) / 2, h: (b.y - a.y) / 2 };
  }
  dispose() {
    this.load(null);
    this.brush.dispose();
    this.target.dispose();
    this.sheet.geometry.dispose();
    this.sheet.material.dispose();
  }
}
