import * as THREE from "three";
import { ROOM } from "@/engines/airport/baggage";
import { deep, type Thing } from "@/engines/airport/items";
import type { Visit } from "@/engines/airport/shift";
import { openBag, shellSize } from "../models/bags";
import { itemGeometry } from "../models/items";
import { Kit, mesh } from "../models/kit";
import type { Rect } from "./xray";

interface Piece {
  thing: Thing;
  group: THREE.Group;
  body: THREE.Mesh;
  home: THREE.Vector3;
  size: number;
}
/** 열린 가방을 놓는 검사대. 물건을 집어 돌려 보고 뒷면의 확인표를 찾는다. */
export class Table {
  readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(24, 1.4, 1, 200);
  private readonly holder = new THREE.Group();
  private readonly shade: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private readonly tag: THREE.BufferGeometry;
  private readonly floor: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>;
  private readonly sun = new THREE.DirectionalLight("#FFF3DF", 1.9);
  private readonly ray = new THREE.Raycaster();
  private pieces: Piece[] = [];
  private lid: THREE.Group | null = null;
  private w = 14;
  private h = 10;
  /** 집어 든 물건과 돌린 각도. */
  held: number | null = null;
  private yaw = 0;
  private pitch = 0;
  private turn = 0;
  constructor(environment: THREE.Texture | null) {
    this.scene.environment = environment;
    this.scene.environmentIntensity = 0.6;
    this.scene.background = new THREE.Color("#8FB0CE");
    this.sun.position.set(-8, 14, 26);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024);
    Object.assign(this.sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -12, near: 1, far: 60 });
    this.sun.shadow.bias = -0.001;
    this.sun.shadow.normalBias = 0.05;
    this.scene.add(this.sun);
    this.floor = new THREE.Mesh(new THREE.PlaneGeometry(120, 80), new THREE.MeshStandardMaterial({ color: "#A9C3DB", roughness: 0.8 }));
    this.floor.position.z = -0.3;
    this.floor.receiveShadow = true;
    this.shade = new THREE.Mesh(new THREE.PlaneGeometry(120, 80), new THREE.MeshBasicMaterial({ color: "#10243C", transparent: true, opacity: 0, depthWrite: false }));
    this.shade.position.z = 9.5;
    this.tag = new Kit().disc(0.62, 0.06, "#22B980", { surface: "gloss" }).ring(0.52, 0.05, "#FFFFFF", { at: [0, 0, -0.03] }).tube([[0.26, 0.02, -0.06], [0.06, -0.2, -0.06], [-0.28, 0.2, -0.06]], 0.075, "#FFFFFF").done();
    this.scene.add(this.floor, this.shade, this.holder);
  }
  load(visit: Visit | null) {
    this.holder.clear();
    this.pieces = [];
    this.lid = null;
    this.drop();
    if (!visit) return;
    const { bag } = visit;
    const size = shellSize(bag.size);
    this.w = size.w;
    this.h = size.h;
    const { base, lid } = openBag(bag);
    lid.position.z = 3.2;
    lid.rotation.x = Math.PI;
    this.lid = lid;
    this.holder.add(base, lid);
    const room = ROOM[bag.size];
    for (const thing of bag.things) this.put(thing, thing.x - room.w / 2, room.h / 2 - thing.y, thing.layer);
  }
  private put(thing: Thing, x: number, y: number, layer: number) {
    const geometry = itemGeometry(thing.id, thing.color);
    const box = geometry.boundingBox!;
    const group = new THREE.Group();
    const body = mesh(geometry);
    body.userData.key = thing.key;
    group.add(body);
    if (thing.sticker) {
      const tag = mesh(this.tag, false);
      tag.position.z = box.min.z - 0.02;
      const small = Math.min(1, Math.min(box.max.x - box.min.x, box.max.y - box.min.y) / 1.7);
      tag.scale.setScalar(small);
      group.add(tag);
    }
    const home = new THREE.Vector3(x, y, 0.5 - box.min.z + layer * 1.5);
    group.position.copy(home);
    group.rotation.z = thing.angle;
    this.holder.add(group);
    this.pieces.push({ thing, group, body, home, size: Math.max(box.max.x - box.min.x, box.max.y - box.min.y) });
  }
  /** 상자에서 나온 물건은 상자 옆 빈 자리에 놓는다. */
  unwrap(key: number) {
    const from = this.pieces.find((p) => p.thing.key === key);
    const inner = from?.thing.inside;
    if (!from || !inner || this.pieces.some((p) => p.thing.key === inner.key)) return null;
    this.put(inner, from.home.x + (from.home.x > 0 ? -2.2 : 2.2), from.home.y + 0.6, 2.2);
    this.hold(inner.key);
    return inner.key;
  }
  hold(key: number | null) {
    this.held = this.pieces.some((p) => p.thing.key === key) ? key : null;
    this.yaw = this.pitch = this.turn = 0;
  }
  drop() {
    this.hold(null);
  }
  drag(dx: number, dy: number) {
    this.turn += dx * 0.012;
    this.pitch = Math.max(-1.2, Math.min(1.2, this.pitch + dy * 0.009));
  }
  flip() {
    this.turn += Math.PI;
  }
  /** 뒷면을 보고 있는가. */
  get back() {
    return this.held !== null && Math.cos(this.yaw) < -0.35;
  }
  keys() {
    return this.pieces.map((p) => p.thing.key);
  }
  thing(key: number): Thing | null {
    for (const t of deep(this.pieces.map((p) => p.thing))) if (t.key === key) return t;
    return null;
  }
  update(dt: number, time: number, calm: boolean, open: number) {
    const ease = open < 0.5 ? 2 * open * open : 1 - (2 - 2 * open) ** 2 / 2;
    if (this.lid) this.lid.rotation.x = Math.PI - ease * (Math.PI - 1.05);
    const k = calm ? 1 : Math.min(1, dt * 11);
    this.yaw += (this.turn - this.yaw) * k;
    this.shade.material.opacity += ((this.held !== null ? 0.5 : 0) - this.shade.material.opacity) * k;
    this.shade.visible = this.shade.material.opacity > 0.01;
    const quiet = new THREE.Quaternion();
    for (const p of this.pieces) {
      const held = p.thing.key === this.held;
      const target = held ? new THREE.Vector3(0, this.h * 0.07, 11) : p.home;
      p.group.position.lerp(target, k);
      const scale = held ? Math.min(1.7, 8 / p.size) * (this.h / 10.5) * 0.84 : 1;
      p.group.scale.lerp(new THREE.Vector3(scale, scale, scale), k);
      if (held) quiet.setFromEuler(new THREE.Euler(this.pitch, this.yaw, 0));
      else quiet.setFromEuler(new THREE.Euler(0, 0, p.thing.angle));
      if (held && Math.abs(p.group.position.z - 11) < 0.4) p.group.quaternion.copy(quiet);
      else p.group.quaternion.slerp(quiet, k);
      if (p.thing.alive && !calm) {
        const beat = Math.sin(time * 6 + p.thing.key);
        p.body.scale.set(1 + beat * 0.07, 1 - beat * 0.07, 1);
        p.body.rotation.z = Math.sin(time * 3.4 + p.thing.key) * 0.13;
      }
    }
  }
  render(r: THREE.WebGLRenderer, view: { height: number }, rect: Rect) {
    const aspect = rect.w / rect.h;
    const tall = Math.max(this.h + 5.6, (this.w + 2.4) / aspect);
    const far = tall / 2 / Math.tan((this.camera.fov * Math.PI) / 360) + 2;
    this.camera.aspect = aspect;
    this.camera.position.set(0, -far * 0.3, far * 0.98);
    this.camera.lookAt(0, 1.2, 1);
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();
    const y = view.height - rect.y - rect.h;
    r.setScissorTest(true);
    r.setScissor(rect.x, y, rect.w, rect.h);
    r.setViewport(rect.x, y, rect.w, rect.h);
    r.shadowMap.autoUpdate = true;
    r.clear();
    r.render(this.scene, this.camera);
    r.setScissorTest(false);
  }
  pick(u: number, v: number): number | null {
    this.ray.setFromCamera(new THREE.Vector2(u * 2 - 1, 1 - v * 2), this.camera);
    const hit = this.ray.intersectObjects(this.pieces.map((p) => p.body), false)[0];
    return hit ? (hit.object.userData.key as number) : null;
  }
  dispose() {
    this.load(null);
    for (const m of [this.floor, this.shade]) {
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
    }
    this.tag.dispose();
    this.sun.dispose();
  }
}
