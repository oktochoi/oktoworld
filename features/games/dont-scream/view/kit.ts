import * as THREE from "three";
import { RECTS, type SignId } from "./textures";

/** 어떤 겉면인지. 겉면마다 재질이 하나다. */
export type Surface = "wall" | "floor" | "ceiling" | "metal" | "sign" | "lamp" | "screen" | "glass" | "red" | "tube";
const linear = new THREE.Color();
const v = new THREE.Vector3();
const n = new THREE.Vector3();
const local = new THREE.Vector3();
const face = new THREE.Vector3();
const normals = new THREE.Matrix3();

export interface Part {
  position: number[];
  normal: number[];
  uv: number[];
  color: number[];
  index: number[];
}
/** 모서리를 깎은 상자. 꼭짓점 24개로 빛이 모서리를 타고 흐르게 한다. */
function bevelled(w: number, h: number, d: number, b: number) {
  const half = [w / 2, h / 2, d / 2];
  const inset = Math.min(b, w / 2.2, h / 2.2, d / 2.2);
  const position: number[] = [];
  const normal: number[] = [];
  const at = (corner: number, axis: number) => corner * 3 + axis;
  for (let corner = 0; corner < 8; corner++)
    for (let axis = 0; axis < 3; axis++) {
      for (let k = 0; k < 3; k++) {
        const s = corner & (1 << k) ? 1 : -1;
        position.push(s * (half[k] - (k === axis ? 0 : inset)));
        normal.push(k === axis ? s : 0);
      }
    }
  const index: number[] = [];
  const [a, b2, c, m] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const tri = (i: number, j: number, k: number) => {
    a.fromArray(position, i * 3);
    b2.fromArray(position, j * 3);
    c.fromArray(position, k * 3);
    m.copy(a).add(b2).add(c);
    b2.sub(a);
    c.sub(a);
    if (b2.cross(c).dot(m) >= 0) index.push(i, j, k);
    else index.push(i, k, j);
  };
  const quad = (i: number, j: number, k: number, l: number) => {
    tri(i, j, k);
    tri(i, k, l);
  };
  for (let axis = 0; axis < 3; axis++) {
    const [p, q] = [1 << ((axis + 1) % 3), 1 << ((axis + 2) % 3)];
    for (const side of [0, 1 << axis]) quad(at(side, axis), at(side | p, axis), at(side | p | q, axis), at(side | q, axis));
    // axis 방향으로 뻗은 모서리 넷.
    const [pa, qa] = [(axis + 1) % 3, (axis + 2) % 3];
    for (const s of [0, p, q, p | q]) quad(at(s, pa), at(s | (1 << axis), pa), at(s | (1 << axis), qa), at(s, qa));
  }
  for (let corner = 0; corner < 8; corner++) tri(at(corner, 0), at(corner, 1), at(corner, 2));
  return { position, normal, index };
}

export interface Lathe {
  axis?: "x" | "y" | "z";
  top?: number;
  seg?: number;
  open?: boolean;
}
export class Kit {
  readonly parts = new Map<Surface, Part>();
  private matrix = new THREE.Matrix4();
  /** 쇠 무늬의 배율. 1이면 두 칸에 한 장. */
  grain = 0.5;
  /** 겹친 물건마다 무늬의 자리를 달리한다. */
  private shift = 0;

  private part(surface: Surface) {
    let p = this.parts.get(surface);
    if (!p) this.parts.set(surface, (p = { position: [], normal: [], uv: [], color: [], index: [] }));
    return p;
  }
  /** 자리와 도는 각(위에서 볼 때 시계 방향)을 옮겨 놓고 그 안에서 만든다. */
  at(x: number, y: number, z: number, turn: number, make: () => void) {
    return this.under(new THREE.Matrix4().makeRotationY(-turn).setPosition(x, y, z), make);
  }
  tilt(x: number, y: number, z: number, rx: number, ry: number, rz: number, make: () => void) {
    return this.under(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z), make);
  }
  private under(m: THREE.Matrix4, make: () => void) {
    const before = this.matrix;
    this.matrix = before.clone().multiply(m);
    make();
    this.matrix = before;
    return this;
  }
  private push(surface: Surface, position: ArrayLike<number>, normal: ArrayLike<number>, index: ArrayLike<number>, color: string | number, uv?: ArrayLike<number>, offset?: THREE.Matrix4) {
    const p = this.part(surface);
    const base = p.position.length / 3;
    const m = offset ? this.matrix.clone().multiply(offset) : this.matrix;
    normals.getNormalMatrix(m);
    linear.set(color);
    this.shift = (this.shift + 0.377) % 1;
    for (let i = 0; i < position.length; i += 3) {
      local.fromArray(position as number[], i);
      face.fromArray(normal as number[], i);
      v.copy(local).applyMatrix4(m);
      n.copy(face).applyMatrix3(normals).normalize();
      p.position.push(v.x, v.y, v.z);
      p.normal.push(n.x, n.y, n.z);
      p.color.push(linear.r, linear.g, linear.b);
      if (uv) p.uv.push(uv[(i / 3) * 2], uv[(i / 3) * 2 + 1]);
      else {
        const [ax, ay, az] = [Math.abs(face.x), Math.abs(face.y), Math.abs(face.z)];
        const s = this.grain;
        if (ax >= ay && ax >= az) p.uv.push(local.z * s + this.shift, local.y * s + this.shift);
        else if (ay >= az) p.uv.push(local.x * s + this.shift, local.z * s + this.shift);
        else p.uv.push(local.x * s + this.shift, local.y * s + this.shift);
      }
    }
    for (let i = 0; i < index.length; i++) p.index.push(base + index[i]);
  }
  private geometry(surface: Surface, g: THREE.BufferGeometry, color: string | number, offset?: THREE.Matrix4, keepUv = false) {
    this.push(surface, g.attributes.position.array, g.attributes.normal.array, g.index!.array, color, keepUv ? g.attributes.uv.array : undefined, offset);
    return this;
  }
  /** x, z는 가운데, y는 밑면. */
  box(surface: Surface, color: string | number, x: number, y: number, z: number, w: number, h: number, d: number, bevel = 0.012) {
    const b = bevelled(w, h, d, bevel);
    this.push(surface, b.position, b.normal, b.index, color, undefined, new THREE.Matrix4().setPosition(x, y + h / 2, z));
    return this;
  }
  /** y축이면 y가 밑면, 아니면 가운데. */
  cyl(surface: Surface, color: string | number, x: number, y: number, z: number, r: number, h: number, { axis = "y", top = r, seg = 14, open = false }: Lathe = {}) {
    const g = new THREE.CylinderGeometry(top, r, h, seg, 1, open);
    const m = new THREE.Matrix4();
    if (axis === "x") m.makeRotationZ(-Math.PI / 2);
    if (axis === "z") m.makeRotationX(Math.PI / 2);
    return this.geometry(surface, g, color, m.setPosition(x, axis === "y" ? y + h / 2 : y, z));
  }
  ball(surface: Surface, color: string | number, x: number, y: number, z: number, r: number, squash = 1, seg = 12) {
    return this.geometry(surface, new THREE.SphereGeometry(r, seg, Math.ceil(seg * 0.7)), color, new THREE.Matrix4().makeScale(1, squash, 1).setPosition(x, y, z));
  }
  ring(surface: Surface, color: string | number, x: number, y: number, z: number, r: number, thick: number, axis: "x" | "y" | "z" = "y", arc = Math.PI * 2, seg = 18) {
    const m = new THREE.Matrix4();
    if (axis === "y") m.makeRotationX(Math.PI / 2);
    if (axis === "x") m.makeRotationY(Math.PI / 2);
    return this.geometry(surface, new THREE.TorusGeometry(r, thick, 7, seg, arc), color, m.setPosition(x, y, z));
  }
  /** 점들을 부드럽게 잇는 관. sharp면 꺾인 자리를 살린다. */
  tube(surface: Surface, color: string | number, points: readonly (readonly [number, number, number])[], r: number, seg = 8, smooth = true) {
    const list = points.map((p) => new THREE.Vector3(...p));
    let path: THREE.Curve<THREE.Vector3>;
    if (smooth) path = new THREE.CatmullRomCurve3(list, false, "catmullrom", 0.35);
    else {
      const bent = new THREE.CurvePath<THREE.Vector3>();
      let from = list[0];
      for (let i = 1; i < list.length; i++) {
        const [here, next] = [list[i], list[i + 1]];
        if (!next) {
          bent.add(new THREE.LineCurve3(from, here));
          break;
        }
        const cut = Math.min(r * 3, here.distanceTo(from) * 0.45, here.distanceTo(next) * 0.45);
        const a = here.clone().lerp(from, cut / here.distanceTo(from));
        const b = here.clone().lerp(next, cut / here.distanceTo(next));
        bent.add(new THREE.LineCurve3(from, a));
        bent.add(new THREE.QuadraticBezierCurve3(a, here, b));
        from = b;
      }
      path = bent;
    }
    const steps = Math.min(90, Math.max(4, Math.ceil(path.getLength() * (smooth ? 5 : 4))));
    return this.geometry(surface, new THREE.TubeGeometry(path, steps, r, seg), color);
  }
  /** 돌려 만든 모양. 점은 [반지름, 높이]. */
  spin(surface: Surface, color: string | number, x: number, y: number, z: number, points: readonly (readonly [number, number])[], seg = 20) {
    const g = new THREE.LatheGeometry(points.map(([r, h]) => new THREE.Vector2(r, h)), seg);
    return this.geometry(surface, g, color, new THREE.Matrix4().setPosition(x, y, z));
  }
  /** 표지 한 장. 남쪽(+z)을 본다. x와 z는 가운데, y도 가운데. */
  sign(id: SignId, x: number, y: number, z: number, w: number, h: number, { flat = false, surface = "sign" as Surface, color = "#ffffff", roll = 0 } = {}) {
    const [u0, v0, u1, v1] = RECTS[id];
    const [cos, sin] = [Math.cos(roll), Math.sin(roll)];
    const corner = [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]].map(([a, b]) => [a * cos - b * sin, a * sin + b * cos]);
    const position = corner.flatMap(([a, b]) => (flat ? [x + a, y, z - b] : [x + a, y + b, z]));
    this.push(surface, position, [0, 1, 2, 3].flatMap(() => (flat ? [0, 1, 0] : [0, 0, 1])), [0, 1, 2, 0, 2, 3], color, [u0, v0, u1, v0, u1, v1, u0, v1]);
    return this;
  }
  /** 네 점으로 만든 면을 잘게 나눈다. 굽는 빛이 꼭짓점에 담기므로 큰 면은 촘촘해야 한다. */
  sheet(surface: Surface, o: readonly [number, number, number], a: readonly [number, number, number], b: readonly [number, number, number], na: number, nb: number, uv: (x: number, y: number, z: number) => [number, number], color: string | number = "#ffffff") {
    const [va, vb] = [new THREE.Vector3(...a), new THREE.Vector3(...b)];
    const up = va.clone().cross(vb).normalize();
    const [position, normal, uvs, index]: number[][] = [[], [], [], []];
    for (let j = 0; j <= nb; j++)
      for (let i = 0; i <= na; i++) {
        const p = [0, 1, 2].map((k) => o[k] + (a[k] * i) / na + (b[k] * j) / nb) as [number, number, number];
        position.push(...p);
        normal.push(up.x, up.y, up.z);
        uvs.push(...uv(...p));
        if (i < na && j < nb) {
          const q = j * (na + 1) + i;
          index.push(q, q + 1, q + na + 2, q, q + na + 2, q + na + 1);
        }
      }
    this.push(surface, position, normal, index, color, uvs);
    return this;
  }
}
/** 굽는 빛. 자리마다 비상등 때의 빛과 전력이 돌아왔을 때의 빛을 준다. */
export type Bake = (x: number, y: number, z: number, nx: number, ny: number, nz: number, out: Float32Array) => void;
export function build(part: Part, bake: Bake) {
  const count = part.position.length / 3;
  const g = new THREE.BufferGeometry();
  const [a, b, out] = [new Float32Array(count * 3), new Float32Array(count * 3), new Float32Array(6)];
  const { position: p, normal: q } = part;
  for (let i = 0; i < count; i++) {
    bake(p[i * 3], p[i * 3 + 1], p[i * 3 + 2], q[i * 3], q[i * 3 + 1], q[i * 3 + 2], out);
    for (let k = 0; k < 3; k++) {
      a[i * 3 + k] = out[k];
      b[i * 3 + k] = out[k + 3];
    }
  }
  g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(q, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(part.uv, 2));
  g.setAttribute("color", new THREE.Float32BufferAttribute(part.color, 3));
  g.setAttribute("glowA", new THREE.BufferAttribute(a, 3));
  g.setAttribute("glowB", new THREE.BufferAttribute(b, 3));
  g.setIndex(count > 65535 ? new THREE.Uint32BufferAttribute(part.index, 1) : new THREE.Uint16BufferAttribute(part.index, 1));
  g.computeBoundingSphere();
  return g;
}
