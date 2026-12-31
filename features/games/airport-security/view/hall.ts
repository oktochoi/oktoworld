import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import type { Verdict } from "@/engines/airport/rules";
import { PLACES } from "@/engines/airport/rules";
import type { Shift, Visit } from "@/engines/airport/shift";
import { levelOf, type Gear } from "@/engines/airport/upgrades";
import { closedBag } from "../models/bags";
import { SPOT, dog as makeDog, extras, FONT, pieces, sign, slime as makeSlime, sock as makeSock } from "../models/hall";
import { itemGeometry } from "../models/items";
import { mesh } from "../models/kit";
import { Actor, type Act, type Role } from "../models/people";
import type { Rect } from "./xray";

const P = Math.PI;
const SMALL = 0.112;
interface Luggage {
  mesh: THREE.Mesh;
  key: number;
  verdict: Verdict | null;
  age: number;
}
const STAFF_LOOKS = { skin: 0.3, hair: 0.1, style: 0, outfit: 0.2, tall: 1.02, wide: 1 };
/** 꾸민 것과 상태를 넘겨받아 공항을 그린다. 규칙과 점수는 모른다. */
export class Hall {
  readonly scene = new THREE.Scene();
  readonly wide = new THREE.PerspectiveCamera(17, 4, 1, 120);
  readonly close = new THREE.PerspectiveCamera(20, 1, 1, 120);
  private readonly sun = new THREE.DirectionalLight("#FFF1DA", 1.9);
  private readonly people = new Map<number, Actor>();
  private readonly fixed: Actor[] = [];
  private bags: Luggage[] = [];
  private readonly gear = new THREE.Group();
  private readonly stripes: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>;
  private readonly board: ReturnType<typeof sign>;
  private readonly plane: THREE.Mesh;
  private readonly clouds: THREE.Mesh[] = [];
  private readonly trash: { dispose(): void }[] = [];
  private lamp: THREE.Mesh<THREE.SphereGeometry, THREE.MeshBasicMaterial> | null = null;
  private pup: ReturnType<typeof makeDog> | null = null;
  private sniffing = 0;
  private officer: Actor | null = null;
  private readonly blob: THREE.Mesh;
  private readonly stuck: THREE.Mesh;
  private readonly bubble: THREE.Mesh<THREE.SphereGeometry, THREE.MeshBasicMaterial>;
  private readonly beam: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private belt = 0;
  private bump = 0;
  private gearKey = "";
  private boardAt = -99;

  constructor(renderer: THREE.WebGLRenderer) {
    const env = new THREE.PMREMGenerator(renderer);
    const room = new RoomEnvironment();
    const target = env.fromScene(room, 0.04);
    this.scene.environment = target.texture;
    this.scene.environmentIntensity = 0.55;
    env.dispose();
    room.dispose();
    this.trash.push(target);
    this.sun.position.set(-7, 13, 9);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 1024);
    Object.assign(this.sun.shadow.camera, { left: -17, right: 15, top: 8, bottom: -7, near: 1, far: 40 });
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.03;
    this.scene.add(this.sun, this.sun.target);
    this.scene.background = new THREE.Color("#BFE0F6");
    const put = (g: THREE.BufferGeometry, x: number, y: number, z: number, ry = 0, shadow = true) => {
      const m = mesh(g, shadow);
      m.position.set(x, y, z);
      m.rotation.y = ry;
      this.scene.add(m);
      this.trash.push(g);
      return m;
    };
    const flat = (w: number, h: number, color: string, x: number, y: number, z: number, lit = true) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), lit ? new THREE.MeshStandardMaterial({ color, roughness: 0.55 }) : new THREE.MeshBasicMaterial({ color }));
      m.position.set(x, y, z);
      m.receiveShadow = lit;
      this.scene.add(m);
      this.trash.push(m.geometry, m.material);
      return m;
    };
    // 바닥: 밝은 석재에 길을 알리는 띠
    const tile = sign(60, 24, 24, (c, w, h) => {
      c.fillStyle = "#C3D1DF";
      c.fillRect(0, 0, w, h);
      for (let x = 0; x < w / 2; x++) for (let y = 0; y < h / 2; y++) {
        c.fillStyle = (x + y) % 2 ? "#C6D4E1" : "#D3DFEA";
        c.fillRect(x * 2 + 0.03, y * 2 + 0.03, 1.94, 1.94);
      }
      c.fillStyle = "#326BEE";
      c.fillRect(0, 9.1, w, 0.13);
      c.fillStyle = "#FFD460";
      for (let x = 0; x < w; x += 1.1) c.fillRect(x, 12.1, 0.75, 0.16);
    }, false);
    tile.mesh.rotation.x = -P / 2;
    tile.mesh.position.set(-2, 0, -3);
    tile.mesh.receiveShadow = true;
    this.scene.add(tile.mesh);
    this.trash.push(tile);
    // 창밖
    flat(90, 26, "#A9D4F2", 0, 12, -34, false);
    flat(90, 7, "#D6EDF9", 0, 2.6, -33.8, false);
    flat(90, 3.2, "#9FC98F", 0, -0.2, -33.5, false);
    flat(90, 3, "#B9C6D2", 0, -1.4, -30, false).rotation.x = -0.9;
    for (let i = 0; i < 5; i++) this.clouds.push(put(pieces.cloud(i), -22 + i * 10, 7 + (i % 3) * 1.1, -31, 0, false));
    for (const x of [-15, 17]) put(pieces.town(), x, 1.2, -32.5, 0, false);
    this.plane = put(pieces.plane(), -30, 2.5, -24, 0, false);
    // 유리벽
    const frame = new THREE.InstancedMesh(new THREE.BoxGeometry(0.2, 15, 0.24), new THREE.MeshStandardMaterial({ color: "#F2F6FA", roughness: 0.4 }), 13);
    for (let i = 0; i < 13; i++) frame.setMatrixAt(i, new THREE.Matrix4().makeTranslation(-24 + i * 4, 7.5, -8));
    this.scene.add(frame);
    this.trash.push(frame.geometry, frame.material as THREE.Material, frame);
    const bar = (y: number, h: number, c: string) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(60, h, 0.3), new THREE.MeshStandardMaterial({ color: c, roughness: 0.5 }));
      m.position.set(-2, y, -8);
      m.receiveShadow = true;
      this.scene.add(m);
      this.trash.push(m.geometry, m.material);
    };
    bar(0.35, 0.7, "#DCE5EE");
    bar(5.6, 0.16, "#F2F6FA");
    for (const [x, z] of [[-13.4, -6.4], [6.4, -6.2], [13.2, -5.2], [-19, -6]]) put(pieces.plant(), x, 0, z, x);
    for (const x of [-7.6, 10.2]) put(pieces.bench(), x, 0, -6.6);
    put(pieces.posts(6, 2.1), -15, 0, -0.72);
    // 벨트의 띠
    const stripe = document.createElement("canvas");
    stripe.width = 64;
    stripe.height = 16;
    const c = stripe.getContext("2d")!;
    c.fillStyle = "#3D4B63";
    c.fillRect(0, 0, 64, 16);
    c.fillStyle = "#4B5B76";
    c.beginPath();
    c.moveTo(22, 0); c.lineTo(34, 0); c.lineTo(44, 8); c.lineTo(34, 16); c.lineTo(22, 16); c.lineTo(32, 8);
    c.fill();
    const tex = new THREE.CanvasTexture(stripe);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.repeat.set(16, 1);
    this.stripes = new THREE.Mesh(new THREE.PlaneGeometry(24, 1.62), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 }));
    this.stripes.rotation.x = -P / 2;
    this.stripes.position.set(0, 0.985, 0);
    this.stripes.receiveShadow = true;
    this.scene.add(this.stripes);
    this.trash.push(tex, this.stripes.geometry, this.stripes.material);
    for (const x of [-1.52, 1.52]) put(pieces.curtain(), x, 0, 0);
    // 전광판
    this.board = sign(5.6, 2.1, 96, () => {});
    this.board.mesh.position.set(8.8, 3.2, -6.4);
    const back = new THREE.Mesh(new THREE.BoxGeometry(5.9, 2.36, 0.24), new THREE.MeshStandardMaterial({ color: "#14243B", roughness: 0.4 }));
    back.position.set(8.8, 3.2, -6.55);
    this.scene.add(this.board.mesh, back);
    this.trash.push(this.board, back.geometry, back.material);
    this.blob = mesh(makeSlime());
    this.stuck = mesh(makeSock());
    this.stuck.position.set(-3.2, 0.98, 0.1);
    this.trash.push(this.blob.geometry, this.stuck.geometry);
    this.bubble = new THREE.Mesh(new THREE.SphereGeometry(1.25, 24, 16), new THREE.MeshBasicMaterial({ color: "#B08CFF", transparent: true, opacity: 0.32, depthWrite: false }));
    this.beam = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 1.1), new THREE.MeshBasicMaterial({ color: "#61F5E3", transparent: true, opacity: 0.8 }));
    this.beam.position.set(0, 1.5, 1.32);
    this.scene.add(this.blob, this.stuck, this.bubble, this.beam, this.gear);
    this.trash.push(this.bubble.geometry, this.bubble.material, this.beam.geometry, this.beam.material);
  }

  /** 장비와 직급에 맞춰 검색대를 다시 꾸민다. */
  dress(gear: Gear, rank: number, more: { flags: ReadonlySet<string>; workers: { role: Role; looks: ConstructorParameters<typeof Actor>[1] }[] }) {
    const key = JSON.stringify([gear, rank, [...more.flags], more.workers]);
    if (key === this.gearKey) return;
    this.gearKey = key;
    for (const child of [...this.gear.children]) child.traverse((o) => o instanceof THREE.Mesh && o.geometry.dispose());
    this.gear.clear();
    for (const a of this.fixed.splice(0)) a.dispose();
    const lv = (id: Parameters<typeof levelOf>[1]) => levelOf(gear, id);
    const put = (g: THREE.BufferGeometry, x: number, y: number, z: number, ry = 0, size = 1) => {
      const m = mesh(g);
      m.position.set(x, y, z);
      m.rotation.y = ry;
      m.scale.setScalar(size);
      this.gear.add(m);
      return m;
    };
    const clarity = lv("clarity");
    put(pieces.belt(24, lv("speed")), 0, 0, 0);
    put(pieces.tunnel(clarity, lv("zoom"), !!lv("outline"), !!lv("layers")), 0, 0, 0);
    put(pieces.desk(lv("tools")), 5.3, 0, -2.05);
    const more3d = extras();
    const place = (name: keyof typeof more3d, on: boolean, x: number, y: number, z: number, ry = 0) => (on ? put(more3d[name], x, y, z, ry) : void more3d[name].dispose());
    place("candy", !!lv("candy"), -4.9, 0, -0.95);
    place("lamp", !!lv("lamp"), 1, 2.5 + clarity * 0.12, 0.3);
    place("ready", !!lv("ready"), -4.6, 1.02, 0);
    place("sorter", !!lv("sorter"), 7.6, 0, 0);
    place("dino", more.flags.has("museum"), 12.8, 0, -6.2, -0.5);
    this.lamp?.material.dispose();
    this.lamp = null;
    if (lv("lamp")) {
      this.lamp = new THREE.Mesh(new THREE.SphereGeometry(0.22, 18, 12), new THREE.MeshBasicMaterial({ color: "#33475F" }));
      this.lamp.position.set(1, 3.2 + clarity * 0.12, 0.3);
      this.gear.add(this.lamp);
    }
    if (lv("coffee")) for (let i = 0; i < lv("coffee"); i++) put(pieces.mug(), 6.1 + i * 0.32, 1.3, -1.75, i);
    if (more.flags.has("duckfriend")) for (let i = 0; i < 3; i++) put(itemGeometry("duck", null).clone(), 4.2 + i * 0.32, 1.45, -1.62, 0.3, 0.15);
    if (more.flags.has("trophycase")) put(itemGeometry("trophy", null).clone(), 6.5, 1.6, -2.35, -0.2, 0.17);
    this.pup = null;
    if (lv("dog")) {
      this.pup = makeDog();
      this.pup.group.position.set(1.9, 0, 1.75);
      this.pup.group.rotation.y = -0.35;
      this.gear.add(this.pup.group);
    }
    const stand = (role: Role, x: number, z: number, facing: number, looks = STAFF_LOOKS, r = rank) => {
      const a = new Actor(role, looks, r);
      a.place(x, z);
      a.facing = facing;
      a.group.rotation.y = facing;
      this.scene.add(a.group);
      this.fixed.push(a);
      return a;
    };
    this.officer = stand("staff", SPOT.officer.x, SPOT.officer.z, -0.35);
    if (lv("guide")) stand("guide", -12.2, 1.5, 2.6, { skin: 0.6, hair: 0.4, style: 1, outfit: 0.5, tall: 0.98, wide: 1 });
    if (lv("helper")) stand("staff", 8.7, -2.3, -0.5, { skin: 0.85, hair: 0, style: 5, outfit: 0.1, tall: 1.04, wide: 1.04 }, 1);
    more.workers.forEach((w, i) => {
      const a = stand(w.role, -10.5 + i * 9, -5.4, 0, w.looks, 2);
      a.group.scale.multiplyScalar(0.92);
      const b = put(pieces.belt(5.2, 1), -10.5 + i * 9, 0, -4.3, 0, 0.8);
      b.receiveShadow = true;
    });
  }
  private write(shift: Shift | null, day: number) {
    const rows: [string, string, string, string][] = shift
      ? [...new Set([shift.now, ...shift.queue].filter((v): v is Visit => !!v).map((v) => v.p.to))].slice(0, 4).map((to, i) => [`${String(9 + ((shift.day + i * 3) % 12)).padStart(2, "0")}:${String((i * 17 + shift.day * 7) % 60).padStart(2, "0")}`, `OK${PLACES[to].code.charCodeAt(0) + i * 7}`, PLACES[to].name, i ? "탑승 준비" : "탑승 중"])
      : (["cloud", "moon", "octo", "polar"] as const).map((to, i) => [`${9 + i * 2}:${10 + i * 12}`.padStart(5, "0"), `OK${71 + i * 8}`, PLACES[to].name, "정시"]);
    this.board.paint((c, w, h) => {
      c.fillStyle = "#0B1829";
      c.fillRect(0, 0, w, h);
      c.fillStyle = "#326BEE";
      c.fillRect(0, 0, w, 0.42);
      c.textBaseline = "middle";
      c.fillStyle = "#fff";
      c.font = `800 0.26px ${FONT}`;
      c.fillText("출발", 0.22, 0.22);
      c.textAlign = "right";
      c.fillText(`${day}일째`, w - 0.22, 0.22);
      c.textAlign = "left";
      rows.forEach((r, i) => {
        const y = 0.65 + i * 0.4;
        c.font = `700 0.27px ${FONT}`;
        [0.2, 1.15, 2.25, 4.1].forEach((x, j) => {
          c.fillStyle = j === 3 ? (r[3] === "탑승 중" ? "#7DF0A8" : "#FFD460") : "#EAF2FF";
          c.fillText(r[j], x, y);
        });
      });
    });
  }
  private spotOf(i: number) {
    // 줄은 기둥 앞에서 살짝 물결치며 뒤로 이어진다.
    return { x: SPOT.line.x - i * SPOT.line.gap, z: SPOT.line.z + (i % 2 ? -0.34 : 0.1) };
  }
  enter(visit: Visit, now: boolean) {
    const a = new Actor(visit.p.kind, visit.p.looks);
    a.place(now ? SPOT.desk.x - 4 : SPOT.back.x, SPOT.back.z + 1.6);
    a.face(visit.p.line.face);
    this.people.set(visit.p.id, a);
    this.scene.add(a.group);
  }
  say(who: number, face: Parameters<Actor["face"]>[0], act?: Act) {
    const a = this.people.get(who);
    a?.face(face);
    if (act) a?.play(act, 2.2);
  }
  load(visit: Visit) {
    const m = mesh(closedBag(visit.bag));
    m.scale.setScalar(SMALL);
    m.position.set(-7.5, 1.02 + this.height(visit), 0);
    this.scene.add(m);
    this.bags.push({ mesh: m, key: visit.p.id, verdict: null, age: 0 });
  }
  private height(visit: Visit) {
    return ({ S: 9.5, M: 10.5, L: 11.5 }[visit.bag.size] / 2 + 0.95) * SMALL;
  }
  judged(who: number, verdict: Verdict, correct: boolean) {
    const bag = this.bags.find((b) => b.key === who);
    if (bag) Object.assign(bag, { verdict, age: 0 });
    const a = this.people.get(who);
    if (a) {
      a.play(verdict === "pass" ? "cheer" : verdict === "special" ? "wave" : "shrug", 0.9);
      a.gone = true;
      a.goal = null;
      a.speed = verdict === "pass" ? 4.6 : 3.2;
      a.facing = 0;
    }
    this.officer?.play(correct ? "salute" : "sigh", 1);
  }
  /** 보조 직원이 데려간 손님. */
  whisk(who: number) {
    const a = this.people.get(who);
    if (a) {
      a.gone = true;
      a.play("cheer", 0.5);
    }
  }
  sniff() {
    this.sniffing = 1.6;
  }
  jolt() {
    this.bump = 1;
  }
  clear() {
    for (const a of this.people.values()) a.dispose();
    this.people.clear();
    for (const b of this.bags) b.mesh.removeFromParent();
    this.bags = [];
  }
  update(dt: number, time: number, calm: boolean, shift: Shift | null, day: number) {
    const moving = shift?.now && (shift.stage === "enter" || this.bags.some((b) => b.verdict)) && !shift.halt && !shift.jam;
    this.belt += (moving ? dt * (3.6 / shift!.perks.travel) : shift ? dt * 0.4 : dt * 0.8) * 0.3;
    this.stripes.material.map!.offset.x = -this.belt % 1;
    if (time - this.boardAt > 1.5) {
      this.boardAt = time;
      this.write(shift, day);
    }
    // 비행기는 활주로를 천천히 지나고, 때로 떠오른다
    const u = calm ? 0.42 : (time / 46) % 1;
    this.plane.position.x = -34 + u * 68;
    this.plane.position.y = 2.4 + Math.max(0, u - 0.62) ** 2 * 46;
    this.plane.rotation.z = Math.max(0, u - 0.62) * 0.7;
    if (!calm) this.clouds.forEach((c, i) => (c.position.x = ((c.position.x + 30 + dt * (0.14 + i * 0.03)) % 60) - 30));
    if (shift) {
      const place = (v: Visit, x: number, z: number, i: number) => {
        const a = this.people.get(v.p.id);
        if (!a) return;
        const p = a.group.position;
        if (Math.hypot(p.x - x, p.z - z) > 0.02) a.goal = { x, z };
        a.facing = i < 0 ? 0 : 0.5;
        a.speed = i < 0 ? 5 : 3.6;
        if (i < 0) return;
        const tired = v.p.waited / v.p.patience;
        if (a.hold <= 0 && Math.floor(time / 2.6 + v.p.id * 0.7) % 2 === 0) a.play(tired > 0.85 ? "sigh" : tired > 0.5 ? (v.p.id % 2 ? "watch" : "tap") : v.p.id % 3 ? "phone" : "idle", 2.4);
        if (tired > 1) a.face("angry");
        else if (tired > 0.7) a.face("sleepy");
      };
      if (shift.now) place(shift.now, SPOT.desk.x, SPOT.desk.z, -1);
      shift.queue.forEach((v, i) => {
        const s = this.spotOf(i);
        place(v, s.x, s.z, i);
      });
    }
    for (const [id, a] of this.people) {
      if (a.gone && a.hold <= 0 && !a.goal) {
        const bag = this.bags.find((b) => b.key === id);
        const back = bag?.verdict === "reject";
        const p = a.group.position;
        const target = back ? SPOT.back : SPOT.exit;
        // 앞사람을 지나지 않게 뒤로 한 걸음 물러난 뒤 걷는다
        if (p.z > -3.2) a.goal = { x: p.x + (back ? -0.6 : 0.8), z: -3.4 };
        else if (Math.abs(p.x - target.x) < 0.1) {
          a.dispose();
          this.people.delete(id);
          continue;
        } else a.goal = { x: target.x, z: target.z };
      }
      a.update(dt, time, calm);
    }
    for (const a of this.fixed) a.update(dt, time, calm);
    this.move(dt, time, calm, shift);
    this.toys(dt, time, calm, shift);
  }
  private move(dt: number, time: number, calm: boolean, shift: Shift | null) {
    this.bubble.visible = false;
    this.bags = this.bags.filter((b) => {
      const p = b.mesh.position;
      b.age += dt;
      if (!b.verdict) {
        // 들어오는 동안 스캐너까지 미끄러지고, 다 비추면 나오는 쪽에 멈춘다
        const at = shift?.now?.p.id === b.key ? (shift.stage === "enter" ? shift.at : 1) : 0;
        const want = -7.5 + at * 8.9 + (shift?.now?.p.id === b.key && shift.stage !== "enter" ? 0.95 : 0);
        p.x += (want - p.x) * Math.min(1, dt * 9);
        b.mesh.rotation.z = calm ? 0 : Math.sin(time * 24) * 0.012 * (shift?.stage === "enter" ? 1 : 0);
        return true;
      }
      if (b.verdict === "special") {
        p.y += dt * (0.5 + b.age * 3);
        p.x += dt * 1.6;
        b.mesh.rotation.y += dt * 1.6;
        this.bubble.visible = true;
        this.bubble.position.copy(p);
        this.bubble.scale.setScalar(Math.min(1, b.age * 4) * (1 + (calm ? 0 : Math.sin(time * 6) * 0.03)));
      } else if (b.verdict === "reject") {
        // 벨트가 거꾸로 밀어낸 가방은 앞쪽 바구니로 미끄러져 내린다
        p.z += dt * (1 + b.age * 6);
        p.y = Math.max(0.65, p.y - dt * b.age * 3.4);
        b.mesh.rotation.z += dt * 0.5;
      } else p.x += dt * (4 + b.age * 7);
      if (b.age < 1.7) return true;
      b.mesh.removeFromParent();
      return false;
    });
    const scanning = shift?.now && shift.stage === "enter" && shift.at > 0.35;
    this.beam.visible = !!scanning;
    if (scanning) this.beam.position.x = -0.9 + (((shift!.at - 0.35) / 0.65) % 1) * 1.8;
  }
  private toys(dt: number, time: number, calm: boolean, shift: Shift | null) {
    this.bump = Math.max(0, this.bump - dt * 4);
    this.stuck.visible = !!shift?.jam;
    this.stuck.rotation.z = Math.sin(time * 30) * 0.12 * this.bump;
    this.stuck.scale.setScalar(1.5 + this.bump * 0.25);
    this.blob.visible = !!shift?.slime;
    if (shift?.slime) {
      const t = calm ? 0.3 : time;
      this.blob.position.set(-4.5 + Math.sin(t * 0.9) * 2.6, 1 + Math.abs(Math.sin(t * 5)) * 0.35, 0.1);
      this.blob.scale.set(1 + Math.sin(t * 10) * 0.12 + this.bump * 0.4, 1 - Math.sin(t * 10) * 0.12 - this.bump * 0.4, 1);
    }
    if (this.lamp) {
      const on = !!shift?.now && shift.stage !== "enter" && shift.now.bag.things.some((t) => t.alive || t.id === "egg" || t.id === "slime");
      this.lamp.material.color.set(on ? (!calm && Math.sin(time * 9) > 0 ? "#7DFFB0" : "#2FE07A") : "#33475F");
    }
    if (this.pup) {
      this.sniffing = Math.max(0, this.sniffing - dt);
      const s = this.sniffing > 0;
      this.pup.tail.rotation.z = calm ? 0 : Math.sin(time * (s ? 20 : 7)) * 0.5;
      this.pup.head.rotation.set(s ? 0.3 + Math.sin(time * 16) * 0.12 : Math.sin(time * 0.8) * 0.06, s ? 0 : Math.sin(time * 0.5) * 0.3, 0);
    }
  }
  render(r: THREE.WebGLRenderer, view: { height: number }, wide: Rect, close: Rect | null, focus: number) {
    const at = (rect: Rect, camera: THREE.PerspectiveCamera) => {
      const y = view.height - rect.y - rect.h;
      r.setScissorTest(true);
      r.setScissor(rect.x, y, rect.w, rect.h);
      r.setViewport(rect.x, y, rect.w, rect.h);
      camera.aspect = rect.w / rect.h;
      camera.updateProjectionMatrix();
      r.clear();
      r.render(this.scene, camera);
    };
    // 넓은 화면은 홀 전체를, 좁은 화면은 검색대와 앞줄을 담는다
    const shape = wide.w / wide.h;
    const tall = shape > 2.05 ? 5.9 : shape > 1 ? 8.6 : 17;
    const span = Math.max(4.6, Math.min(25, (wide.w / wide.h) * tall));
    const far = 27;
    this.wide.fov = (2 * Math.atan(span / (wide.w / wide.h) / 2 / far) * 180) / P;
    const x = focus + (span < 15 ? 0 : -0.3);
    this.wide.position.set(x + 1.2, 6.6, far - 1);
    this.wide.lookAt(x, tall > 9 ? -1.4 : tall > 6 ? 1.7 : 2.3, -1);
    r.shadowMap.autoUpdate = true;
    at(wide, this.wide);
    if (close) {
      r.shadowMap.autoUpdate = false;
      this.close.fov = 15;
      this.close.position.set(SPOT.desk.x - 1.6, 2.7, 9.6);
      this.close.lookAt(SPOT.desk.x, 2.2, SPOT.desk.z);
      at(close, this.close);
    }
    r.setScissorTest(false);
  }
  shadows(on: boolean) {
    this.sun.castShadow = on;
  }
  dispose() {
    this.clear();
    for (const a of this.fixed) a.dispose();
    for (const child of this.gear.children) child.traverse((o) => o instanceof THREE.Mesh && o.geometry.dispose());
    this.lamp?.material.dispose();
    for (const t of this.trash) t.dispose();
    this.sun.dispose();
  }
}
