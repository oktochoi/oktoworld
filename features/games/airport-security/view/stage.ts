import * as THREE from "three";
import type { Color, ItemId } from "@/engines/airport/items";
import { itemOf } from "@/engines/airport/items";
import type { Looks } from "@/engines/airport/people";
import { forgetBags } from "../models/bags";
import { forgetItems, itemGeometry } from "../models/items";
import { forgetPaint, mesh } from "../models/kit";
import { Actor, forgetPeople, type Role } from "../models/people";
import { Hall } from "./hall";
import { Table } from "./table";
import { Xray, type Rect } from "./xray";

/** 렌더러 하나로 홀, 승객 얼굴, 스캐너, 검사대를 정해진 자리에 나눠 그린다. */
export class Stage {
  readonly renderer: THREE.WebGLRenderer;
  readonly hall: Hall;
  readonly xray: Xray;
  readonly table: Table;
  width = 0;
  height = 0;
  dpr = 1;
  private readonly thumbs = new Map<string, string>();
  constructor(canvas: HTMLCanvasElement) {
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" }));
    r.autoClear = false;
    r.toneMapping = THREE.NeutralToneMapping;
    r.toneMappingExposure = 1;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    this.hall = new Hall(r);
    this.xray = new Xray(r);
    this.table = new Table(this.hall.scene.environment);
  }
  resize(width: number, height: number, dpr: number) {
    if (width === this.width && height === this.height && dpr === this.dpr) return;
    this.width = width;
    this.height = height;
    this.dpr = dpr;
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(width, height, false);
  }
  clear() {
    const r = this.renderer;
    r.setScissorTest(false);
    r.setClearColor(0x000000, 0);
    r.clear();
  }
  /** 모형 하나를 작은 그림으로. 한 번 그린 것은 다시 쓴다. */
  private snap(key: string, object: THREE.Object3D, camera: THREE.PerspectiveCamera, w: number, h: number, dispose?: () => void) {
    const scene = new THREE.Scene();
    scene.environment = this.hall.scene.environment;
    scene.environmentIntensity = 0.65;
    const sun = new THREE.DirectionalLight("#FFF3DF", 1.9);
    sun.position.set(-4, 8, 10);
    scene.add(sun, object);
    const r = this.renderer;
    const old = [this.width, this.height, this.dpr] as const;
    r.setPixelRatio(1);
    r.setSize(w, h, false);
    r.setScissorTest(false);
    r.setViewport(0, 0, w, h);
    r.setClearColor(0x000000, 0);
    r.clear();
    r.render(scene, camera);
    const out = document.createElement("canvas");
    out.width = w;
    out.height = h;
    out.getContext("2d")!.drawImage(r.domElement, 0, 0);
    const url = out.toDataURL("image/png");
    this.thumbs.set(key, url);
    dispose?.();
    sun.dispose();
    r.setPixelRatio(old[2]);
    r.setSize(old[0], old[1], false);
    return url;
  }
  item(id: ItemId, color: Color | null = itemOf(id).colors[0] ?? null) {
    const key = `${id}/${color}`;
    const known = this.thumbs.get(key);
    if (known) return known;
    const g = itemGeometry(id, color);
    const m = mesh(g, false);
    const c = g.boundingBox!.getCenter(new THREE.Vector3());
    const size = g.boundingSphere!.radius;
    m.position.copy(c).negate();
    const hold = new THREE.Group();
    hold.add(m);
    hold.rotation.set(0.32, -0.42, 0);
    const camera = new THREE.PerspectiveCamera(20, 1, 1, 200);
    camera.position.z = size / Math.sin(Math.PI / 18) * 0.97;
    return this.snap(key, hold, camera, 112, 112);
  }
  portrait(role: Role, looks: Looks, rank = 0) {
    const key = `p/${role}/${rank}/${JSON.stringify(looks)}`;
    const known = this.thumbs.get(key);
    if (known) return known;
    const a = new Actor(role, looks, rank);
    a.face(role === "chief" ? "flat" : "smile");
    a.update(0.01, 0.6, true);
    a.group.rotation.y = 0.12;
    const camera = new THREE.PerspectiveCamera(20, 0.86, 1, 60);
    camera.position.set(0, 2.7, 8.4);
    camera.lookAt(0, 2.38, 0);
    return this.snap(key, a.group, camera, 206, 240, () => a.dispose());
  }
  dispose() {
    this.hall.dispose();
    this.xray.dispose();
    this.table.dispose();
    forgetItems();
    forgetBags();
    forgetPeople();
    forgetPaint();
    // 돌아오면 같은 캔버스를 다시 쓴다. 남은 설정이 다음 렌더러의 준비를 방해하지 않게 한다.
    const gl = this.renderer.getContext();
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    this.renderer.dispose();
  }
}
export type { Rect };
