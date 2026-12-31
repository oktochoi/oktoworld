import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { Material } from "@/engines/airport/items";

/** 부품의 겉. 거칠기, 금속, 스스로 내는 빛. */
export type Surface = "matte" | "soft" | "gloss" | "metal" | "glow" | "glass";
const SURFACE: Record<Surface, [number, number, number]> = { matte: [0.85, 0, 0], soft: [0.6, 0, 0], gloss: [0.22, 0.02, 0], metal: [0.28, 0.85, 0], glow: [0.5, 0, 0.9], glass: [0.08, 0.1, 0.12] };
/** 재질마다 1칸 두께가 빛을 얼마나 삼키는지(빨강, 초록, 파랑). 덜 삼킨 색이 화면에 남는다. */
export const ABSORB: Record<Material, [number, number, number]> = {
  organic: [0.03, 0.36, 1.05],
  electronic: [1.15, 0.5, 0.05],
  household: [0.85, 0.1, 0.66],
  special: [0.42, 0.98, 0.03],
  unknown: [0.95, 0.88, 0.82],
};
export type V3 = [number, number, number];
interface At {
  at?: V3;
  turn?: V3;
  size?: V3 | number;
  surface?: Surface;
  /** 스캐너에서의 진하기. 0이면 보이지 않는다. */
  dense?: number;
  /** 물건의 재질과 다른 부품. */
  ray?: Material;
}
const matrix = new THREE.Matrix4();
const euler = new THREE.Euler();
const color = new THREE.Color();

/** 부품을 모아 하나의 모형으로 굳힌다. 색과 겉과 스캐너의 진하기를 꼭짓점에 적어, 물건 하나를 한 번에 그린다. */
export class Kit {
  private readonly parts: THREE.BufferGeometry[] = [];
  private readonly ray: Material;
  constructor(ray: Material = "household") {
    this.ray = ray;
  }
  add(source: THREE.BufferGeometry, tint: string, { at = [0, 0, 0], turn = [0, 0, 0], size = 1, surface = "soft", dense = 1, ray = this.ray }: At = {}) {
    const g = source.index ? source.toNonIndexed() : source.clone();
    const s = typeof size === "number" ? ([size, size, size] as V3) : size;
    matrix.compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(euler.set(...turn)), new THREE.Vector3(...s));
    g.applyMatrix4(matrix);
    for (const name of Object.keys(g.attributes)) if (name !== "position" && name !== "normal") g.deleteAttribute(name);
    const n = g.attributes.position.count;
    color.set(tint);
    const fill = (name: string, v: readonly number[]) => {
      const out = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) out.set(v, i * 3);
      g.setAttribute(name, new THREE.BufferAttribute(out, 3));
    };
    fill("color", [color.r, color.g, color.b]);
    fill("surf", SURFACE[surface]);
    fill("ray", ABSORB[ray].map((a) => a * dense));
    this.parts.push(g);
    source.dispose();
    return this;
  }
  box(w: number, h: number, d: number, tint: string, o: At & { r?: number } = {}) {
    return this.add(new RoundedBoxGeometry(w, h, d, 3, Math.min(o.r ?? 0.12, w / 2.01, h / 2.01, d / 2.01)), tint, o);
  }
  ball(r: number, tint: string, o: At = {}) {
    return this.add(new THREE.SphereGeometry(r, 20, 14), tint, o);
  }
  /** 가로로 누운 원판은 turn으로 세운다. 기본은 화면을 보는 원기둥이다. */
  disc(r: number, d: number, tint: string, o: At & { r2?: number; n?: number } = {}) {
    const g = new THREE.CylinderGeometry(o.r2 ?? r, r, d, o.n ?? 28);
    g.rotateX(Math.PI / 2);
    return this.add(g, tint, o);
  }
  /** 세로로 선 원기둥. */
  rod(r: number, h: number, tint: string, o: At & { r2?: number; n?: number } = {}) {
    return this.add(new THREE.CylinderGeometry(o.r2 ?? r, r, h, o.n ?? 20), tint, o);
  }
  pill(r: number, h: number, tint: string, o: At = {}) {
    return this.add(new THREE.CapsuleGeometry(r, h, 6, 14), tint, o);
  }
  ring(r: number, thick: number, tint: string, o: At & { arc?: number } = {}) {
    return this.add(new THREE.TorusGeometry(r, thick, 10, 32, o.arc ?? Math.PI * 2), tint, o);
  }
  tube(points: readonly V3[], r: number, tint: string, o: At & { closed?: boolean; n?: number } = {}) {
    return this.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), o.closed), o.n ?? 28, r, 8, o.closed), tint, o);
  }
  /** 옆모습을 돌려 만든 모양. [반지름, 높이]. */
  spin(profile: readonly [number, number][], tint: string, o: At & { n?: number } = {}) {
    // 위에서 아래로 적힌 옆모습은 겉과 속이 뒤집혀 스캐너에서 두께가 음수가 된다.
    const volume = profile.slice(1).reduce((sum, [x, y], i) => sum + (x + profile[i][0]) ** 2 * (y - profile[i][1]), 0);
    return this.add(new THREE.LatheGeometry((volume < 0 ? [...profile].reverse() : profile).map(([x, y]) => new THREE.Vector2(Math.max(0.001, x), y)), o.n ?? 28), tint, o);
  }
  /** 평면 그림에 두께를 준다. */
  cut(shape: THREE.Shape, d: number, tint: string, o: At & { bevel?: number } = {}) {
    const b = o.bevel ?? 0.08;
    const g = new THREE.ExtrudeGeometry(shape, { depth: Math.max(0.01, d - b * 2), bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelSegments: 3, curveSegments: 14 });
    g.translate(0, 0, -(d - b * 2) / 2);
    return this.add(g, tint, o);
  }
  done(): THREE.BufferGeometry {
    const g = mergeGeometries(this.parts);
    for (const p of this.parts) p.dispose();
    g.computeBoundingBox();
    g.computeBoundingSphere();
    return g;
  }
}
/** 점을 이은 닫힌 그림. smooth면 부드러운 곡선으로 잇는다. */
export function outline(points: readonly [number, number][], smooth = false) {
  const shape = new THREE.Shape();
  if (smooth) shape.setFromPoints(new THREE.CatmullRomCurve3(points.map(([x, y]) => new THREE.Vector3(x, y, 0)), true).getPoints(points.length * 7).map((p) => new THREE.Vector2(p.x, p.y)));
  else shape.setFromPoints(points.map(([x, y]) => new THREE.Vector2(x, y)));
  return shape;
}

let shared: THREE.MeshStandardMaterial | null = null;
/** 꼭짓점의 겉 정보를 읽는 하나뿐인 재질. */
export function paint() {
  if (shared) return shared;
  shared = new THREE.MeshStandardMaterial({ vertexColors: true });
  shared.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec3 surf;\nvarying vec3 vSurf;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvSurf = surf;");
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vSurf;")
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = vSurf.x;")
      .replace("#include <metalnessmap_fragment>", "float metalnessFactor = vSurf.y;")
      .replace("#include <emissivemap_fragment>", "totalEmissiveRadiance += vColor.rgb * vSurf.z;");
  };
  return shared;
}
export function forgetPaint() {
  shared?.dispose();
  shared = null;
}
export const mesh = (g: THREE.BufferGeometry, shadow = true) => {
  const m = new THREE.Mesh(g, paint());
  m.castShadow = m.receiveShadow = shadow;
  return m;
};
