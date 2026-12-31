import * as THREE from "three";
import { Kit, mesh, outline } from "./kit";

const P = Math.PI;
/** 공항 홀의 자리. x는 오른쪽, z는 앞쪽. 벨트가 z=0을 지나고 스캐너가 x=0에 선다. */
export const SPOT = { desk: { x: -2.75, z: -1.6 }, line: { x: -4.75, z: -1.95, gap: 1.38 }, officer: { x: 4.05, z: -2.35 }, exit: { x: 17, z: -3.6 }, back: { x: -19, z: -4.2 }, belt: 1.12 };

/** 글자와 무늬를 그린 평면. */
export function sign(w: number, h: number, scale: number, draw: (c: CanvasRenderingContext2D, w: number, h: number) => void, glow = true) {
  const canvas = document.createElement("canvas");
  canvas.width = w * scale;
  canvas.height = h * scale;
  const c = canvas.getContext("2d")!;
  const paint = (fn = draw) => {
    c.setTransform(scale, 0, 0, scale, 0, 0);
    c.clearRect(0, 0, w, h);
    fn(c, w, h);
    texture.needsUpdate = true;
  };
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), glow ? new THREE.MeshBasicMaterial({ map: texture, transparent: true, toneMapped: false }) : new THREE.MeshStandardMaterial({ map: texture, roughness: 0.7, transparent: true }));
  paint();
  return { mesh: m, paint, dispose: () => { texture.dispose(); m.geometry.dispose(); (m.material as THREE.Material).dispose(); } };
}
export const FONT = '"Pretendard Variable","Apple SD Gothic Neo",sans-serif';

function plane() {
  const k = new Kit();
  k.pill(0.95, 7.2, "#F7FAFD", { turn: [0, 0, P / 2], surface: "gloss" }).ball(0.95, "#F7FAFD", { at: [3.6, 0, 0], size: [1.7, 1, 1], surface: "gloss" }).ball(0.92, "#F7FAFD", { at: [-3.9, 0.18, 0], size: [2.1, 0.75, 0.8], surface: "gloss" });
  k.box(8.4, 0.24, 1.94, "#326BEE", { at: [-0.1, -0.12, 0], r: 0.1 }).box(8, 0.09, 1.95, "#D9FF72", { at: [-0.1, -0.34, 0], r: 0.04 });
  k.cut(outline([[0, 0], [1.5, 0], [0.5, 1.9], [-0.3, 1.9]]), 0.16, "#326BEE", { at: [-5.3, 0.4, 0] }).disc(0.34, 0.2, "#D9FF72", { at: [-4.75, 1.55, 0] });
  for (const s of [-1, 1]) k.cut(outline([[-0.7, 0], [1.1, 0], [-0.5, 3.4], [-1.2, 3.4]]), 0.14, "#DCE6F0", { at: [0, -0.35, s * 0.6], turn: [(s * P) / 2, 0, 0] }).pill(0.36, 0.9, "#C9D6E4", { at: [0.7, -0.75, s * 1.9], turn: [0, 0, P / 2] }).disc(0.3, 0.1, "#3A4356", { at: [1.5, -0.75, s * 1.9], turn: [0, P / 2, 0] });
  for (let i = 0; i < 12; i++) k.box(0.22, 0.3, 0.06, "#6FA5D8", { at: [-3.2 + i * 0.55, 0.32, 0.89], r: 0.05, surface: "gloss" });
  k.box(0.7, 0.34, 1.3, "#3A4B66", { at: [4.35, 0.36, 0], turn: [0, 0, -0.32], r: 0.12, surface: "gloss" });
  for (const x of [-0.9, 3.4]) k.rod(0.06, 0.8, "#8893A3", { at: [x, -1.2, 0] }).disc(0.24, 0.5, "#2B3142", { at: [x, -1.55, 0] });
  return k.done();
}
function cloud(seed: number) {
  const k = new Kit();
  for (let i = 0; i < 6; i++) k.ball(0.7 + ((i * 37 + seed * 13) % 7) * 0.09, "#FFFFFF", { at: [(i - 2.5) * 0.85, Math.sin(i * 1.9 + seed) * 0.28 + (i > 1 && i < 4 ? 0.4 : 0), 0], size: [1.1, 0.8, 0.6], surface: "glow" });
  return k.done();
}
function plant() {
  const k = new Kit();
  k.spin([[0.001, 0], [0.42, 0], [0.56, 0.75], [0.6, 0.86], [0.46, 0.86], [0.001, 0.8]], "#F5F1E6", { surface: "soft" });
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * P * 2;
    const lean = 0.35 + (i % 3) * 0.25;
    k.ball(0.3, i % 2 ? "#3DA873" : "#2C8A5E", { at: [Math.cos(a) * lean * 0.9, 1.35 + (i % 4) * 0.34, Math.sin(a) * lean * 0.9], turn: [Math.sin(a) * lean, 0, -Math.cos(a) * lean], size: [0.42, 1.7, 0.2], surface: "soft" });
  }
  return k.done();
}
function bench() {
  const k = new Kit();
  for (let i = 0; i < 3; i++) k.box(1.1, 0.16, 0.95, "#5B7DB1", { at: [(i - 1) * 1.2, 0.62, 0], r: 0.07 }).box(1.1, 0.85, 0.16, "#5B7DB1", { at: [(i - 1) * 1.2, 1.14, -0.44], turn: [-0.14, 0, 0], r: 0.07 });
  k.box(3.6, 0.12, 0.16, "#AEBAC8", { at: [0, 0.46, 0], surface: "metal" });
  for (const x of [-1.5, 1.5]) k.box(0.14, 0.46, 0.8, "#AEBAC8", { at: [x, 0.23, 0], surface: "metal" });
  return k.done();
}
/** 줄을 나누는 기둥과 띠. */
function posts(n: number, gap: number) {
  const k = new Kit();
  for (let i = 0; i < n; i++) {
    k.rod(0.055, 1.2, "#DDE3EA", { at: [i * gap, 0.6, 0], surface: "metal" }).rod(0.26, 0.08, "#C5CED8", { at: [i * gap, 0.04, 0], surface: "metal" }).ball(0.1, "#FFD460", { at: [i * gap, 1.24, 0], surface: "metal" });
    if (i) k.tube([[(i - 1) * gap, 1.08, 0], [(i - 0.5) * gap, 0.9, 0], [i * gap, 1.08, 0]], 0.05, "#326BEE", { surface: "matte" });
  }
  return k.done();
}
/** 벨트의 틀. 움직이는 띠는 따로 그린다. */
function belt(length: number, level: number) {
  const k = new Kit();
  const trim = ["#8FA3BA", "#326BEE", "#22B980", "#966BFF"][level];
  k.box(length, 0.3, 1.72, "#33415A", { at: [0, 0.82, 0], r: 0.08 });
  for (const s of [-1, 1]) k.box(length, 0.34, 0.16, "#E6ECF3", { at: [0, 0.94, s * 0.9], r: 0.07, surface: "soft" }).box(length - 0.3, 0.07, 0.03, trim, { at: [0, 0.94, s * 0.985], r: 0.02, surface: level ? "glow" : "soft" });
  for (let i = 0; i < length / 2.2; i++) k.box(0.2, 0.72, 1.3, "#C4CFDB", { at: [-length / 2 + 0.9 + i * 2.2, 0.36, 0], r: 0.05 });
  for (const s of [-1, 1]) k.disc(0.24, 1.6, "#5A6880", { at: [(s * length) / 2, 0.86, 0], surface: "metal" });
  return k.done();
}
/** 스캐너 본체. 선명도 단계마다 겉모습이 커지고 불이 늘어난다. */
function tunnel(clarity: number, zoom: number, outlineOn: boolean, layers: boolean) {
  const k = new Kit();
  const main = ["#D8E1EA", "#E9F0F6", "#F4F8FC", "#22304A"][clarity];
  const band = ["#8FA3BA", "#326BEE", "#326BEE", "#966BFF"][clarity];
  const h = 2.5 + clarity * 0.12;
  const arch = outline([[-1.18, 0], [1.18, 0], [1.18, h - 0.4], [0.86, h], [-0.86, h], [-1.18, h - 0.4]]);
  arch.holes.push(outline([[-0.84, 0.9], [0.84, 0.9], [0.84, 2.02], [-0.84, 2.02]]));
  k.cut(arch, 2.9, main, { turn: [0, P / 2, 0], bevel: 0.1, surface: "gloss" });
  for (const x of [-1.28, 1.28]) {
    const ring = outline([[-1.2, 0.72], [1.2, 0.72], [1.2, h - 0.38], [0.88, h + 0.03], [-0.88, h + 0.03], [-1.2, h - 0.38]]);
    ring.holes.push(outline([[-0.84, 0.9], [0.84, 0.9], [0.84, 2.02], [-0.84, 2.02]]));
    k.cut(ring, 0.3, band, { at: [x, 0, 0], turn: [0, P / 2, 0], bevel: 0.05, surface: "gloss" });
  }
  k.box(2.1, 0.62, 0.05, "#132136", { at: [0, 1.52, 1.27], r: 0.03, surface: "gloss" });
  for (let i = 0; i < 4; i++) k.box(0.3, 0.12, 0.05, i <= clarity ? "#61F5E3" : "#33475F", { at: [-0.62 + i * 0.41, 0.62, 1.29], r: 0.03, surface: i <= clarity ? "glow" : "soft" });
  if (clarity > 1) k.rod(0.36, 0.3, "#AEBAC8", { at: [0.4, h + 0.2, 0], surface: "metal" }).ball(0.34, "#61F5E3", { at: [0.4, h + 0.36, 0], size: [1, 0.6, 1], surface: "glass" });
  if (zoom) k.tube([[-0.9, h, -0.5], [-0.9, h + 0.9, -0.3], [-0.6, h + 1, 0.4]], 0.07, "#8FA3BA", { surface: "metal" }).disc(0.42 + zoom * 0.08, 0.12, "#9BE0FF", { at: [-0.5, h + 0.95, 0.62], turn: [0.3, 0.2, 0], surface: "glass" }).ring(0.43 + zoom * 0.08, 0.07, "#326BEE", { at: [-0.5, h + 0.95, 0.62], turn: [0.3, 0.2, 0] });
  if (outlineOn) for (const s of [-1, 1]) k.box(2.4, 0.06, 0.06, "#FFD460", { at: [0, h - 0.18, s * 1.1], r: 0.02, surface: "glow" });
  if (layers) ["#FF9A3C", "#3C8CFF", "#3CC98A", "#966BFF"].forEach((c, i) => k.rod(0.11, 0.2, c, { at: [-0.3 + i * 0.3, h + 0.1, -0.7], surface: "glow" }));
  return k.done();
}
/** 납 커튼 자리의 늘어진 띠. */
function curtain() {
  const k = new Kit();
  for (let i = 0; i < 7; i++) k.box(0.05, 1.08, 0.21, i % 2 ? "#2A3A52" : "#22314A", { at: [0, 1.48, (i - 3) * 0.235], r: 0.02 });
  return k.done();
}
function desk(tools: number) {
  const k = new Kit();
  k.box(3.1, 0.16, 1.2, "#F4EFE4", { at: [0, 1.22, 0], r: 0.06 }).box(2.9, 1.16, 0.9, "#4A6A97", { at: [0, 0.58, 0], r: 0.08 }).box(2.3, 0.62, 0.06, "#5C7EAE", { at: [0, 0.62, 0.46], r: 0.05 });
  k.disc(0.24, 0.06, "#D9FF72", { at: [0, 0.62, 0.5] });
  k.box(1.25, 0.8, 0.09, "#1D2A3F", { at: [-0.62, 1.84, -0.1], turn: [-0.08, 0.2, 0], r: 0.05, surface: "gloss" }).box(1.12, 0.67, 0.03, "#9BE0FF", { at: [-0.61, 1.84, -0.03], turn: [-0.08, 0.2, 0], r: 0.02, surface: "glow" }).rod(0.06, 0.24, "#8FA3BA", { at: [-0.62, 1.4, -0.1] });
  if (tools) k.box(0.62, 0.34, 0.36, "#EF5B4E", { at: [0.45, 1.47, 0.2], r: 0.05 }).tube([[0.25, 1.64, 0.2], [0.28, 1.82, 0.2], [0.62, 1.82, 0.2], [0.65, 1.64, 0.2]], 0.035, "#2A3142").box(0.18, 0.1, 0.03, "#FFD460", { at: [0.45, 1.52, 0.4], r: 0.02 });
  if (tools > 1) k.ring(0.2, 0.035, "#61F5E3", { at: [0.86, 1.62, 0.12], surface: "glow" }).rod(0.04, 0.36, "#2A3142", { at: [0.98, 1.4, 0.12], turn: [0, 0, 0.5] });
  return k.done();
}
function mug() {
  return new Kit().spin([[0.001, 0], [0.13, 0], [0.15, 0.3], [0.13, 0.3], [0.12, 0.04], [0.001, 0.04]], "#FFFFFF", { surface: "gloss" }).disc(0.125, 0.02, "#5A3420", { at: [0, 0.26, 0], turn: [P / 2, 0, 0] }).ring(0.08, 0.025, "#FFFFFF", { at: [0.18, 0.15, 0] }).done();
}
export function dog() {
  const body = new Kit().ball(0.42, "#E8B26A", { at: [0, 0.62, 0], size: [0.95, 0.9, 1.5], surface: "matte" }).ball(0.32, "#FFF3DF", { at: [0, 0.55, 0.36], size: [0.9, 1, 0.8], surface: "matte" }).box(0.72, 0.36, 0.66, "#326BEE", { at: [0, 0.74, -0.05], r: 0.16, surface: "matte" }).disc(0.1, 0.05, "#FFD460", { at: [0.36, 0.78, -0.05], turn: [0, P / 2, 0], surface: "metal" });
  for (const x of [-0.2, 0.2]) for (const z of [-0.38, 0.36]) body.pill(0.1, 0.3, "#E8B26A", { at: [x, 0.24, z], surface: "matte" }).ball(0.12, "#FFF3DF", { at: [x, 0.08, z + 0.05], size: [1, 0.7, 1.2] });
  const head = new Kit().ball(0.4, "#E8B26A", { surface: "matte" }).ball(0.23, "#FFF3DF", { at: [0, -0.12, 0.3], size: [1, 0.8, 1.1], surface: "matte" }).ball(0.085, "#2A2233", { at: [0, -0.02, 0.54], surface: "gloss" });
  for (const s of [-1, 1]) head.ball(0.06, "#2A2233", { at: [s * 0.16, 0.09, 0.34], surface: "gloss" }).ball(0.2, "#B87A3C", { at: [s * 0.38, 0.05, -0.02], size: [0.45, 1.4, 0.9], turn: [0, 0, s * 0.35], surface: "matte" });
  head.ball(0.09, "#EF6F61", { at: [0, -0.28, 0.4], size: [0.8, 0.35, 1.2] });
  const tail = new Kit().tube([[0, 0, 0], [0, 0.16, -0.16], [0, 0.42, -0.2]], 0.075, "#E8B26A", { surface: "matte" }).ball(0.09, "#FFF3DF", { at: [0, 0.44, -0.2] });
  const g = new THREE.Group();
  const h = new THREE.Group();
  h.add(mesh(head.done()));
  h.position.set(0, 1.12, 0.52);
  const t = new THREE.Group();
  t.add(mesh(tail.done()));
  t.position.set(0, 0.8, -0.58);
  g.add(mesh(body.done()), h, t);
  return { group: g, head: h, tail: t };
}
export function slime() {
  const k = new Kit().spin([[0.001, 0], [0.7, 0], [0.78, 0.1], [0.62, 0.4], [0.34, 0.68], [0.001, 0.78]], "#7BE07F", { surface: "glass" });
  for (const s of [-1, 1]) k.ball(0.13, "#FFFFFF", { at: [s * 0.2, 0.42, 0.42] }).ball(0.065, "#1E2A24", { at: [s * 0.2, 0.42, 0.54], surface: "gloss" });
  k.tube([[-0.12, 0.24, 0.62], [0, 0.18, 0.65], [0.12, 0.24, 0.62]], 0.025, "#1E2A24");
  return k.done();
}
export function sock() {
  return new Kit().tube([[-0.5, 0.1, 0], [0, 0.3, 0.1], [0.3, 0.7, 0], [0.7, 0.75, 0.1]], 0.2, "#EF6F61", { surface: "matte" }).tube([[-0.16, 0.2, 0.05], [-0.04, 0.27, 0.09]], 0.215, "#FFF6D0", { surface: "matte" }).done();
}
/** 창밖의 관제탑과 낮은 건물. */
function town() {
  const k = new Kit();
  k.rod(0.7, 6, "#F3F6FA", { at: [0, 3, 0], r2: 0.5 }).rod(1.5, 0.9, "#326BEE", { at: [0, 6.4, 0], r2: 1.8, surface: "gloss" }).rod(1.85, 0.25, "#F3F6FA", { at: [0, 6.95, 0] }).rod(0.05, 1.2, "#EF6F61", { at: [0, 7.6, 0] }).ball(0.14, "#EF6F61", { at: [0, 8.2, 0], surface: "glow" });
  k.box(9, 2.1, 1.4, "#E4ECF4", { at: [7, 1, 0], r: 0.2 }).box(8.4, 0.55, 1.5, "#8FC3EA", { at: [7, 1.25, 0], r: 0.1, surface: "gloss" }).box(5, 1.4, 1.4, "#D5E0EA", { at: [-5, 0.7, 0], r: 0.2 }).box(4.5, 0.4, 1.5, "#8FC3EA", { at: [-5, 0.85, 0], r: 0.1 });
  for (let i = 0; i < 9; i++) k.ball(0.8 + (i % 3) * 0.25, i % 2 ? "#5FAE76" : "#4C9A66", { at: [-16 + i * 4.3, 0.3, 1.4], size: [1.3, 0.9, 0.6], surface: "matte" });
  return k.done();
}
export const pieces = {
  town, plane, cloud, plant, bench, posts, belt, tunnel, curtain, desk, mug };

/** 사탕 바구니, 신호등, 대기 롤러, 분류기, 로비의 기념물. */
export function extras() {
  const candy = new Kit().rod(0.08, 0.9, "#8FA3BA", { at: [0, 0.45, 0], surface: "metal" }).rod(0.34, 0.07, "#C5CED8", { at: [0, 0.03, 0] }).spin([[0.001, 0.9], [0.34, 0.9], [0.52, 1.18], [0.48, 1.2], [0.3, 0.96], [0.001, 0.96]], "#C98E52", { surface: "matte" });
  ["#EF6F61", "#FFD460", "#5CC9A7", "#966BFF", "#6FB9F2", "#FF9AC0", "#FFD460", "#EF6F61"].forEach((c, i) => candy.ball(0.12, c, { at: [Math.cos(i * 0.9) * 0.24 * (i % 2 ? 1 : 0.5), 1.16 + (i % 3) * 0.05, Math.sin(i * 0.9) * 0.24], surface: "gloss" }));
  const lamp = new Kit().rod(0.05, 0.5, "#8FA3BA", { at: [0, 0.25, 0], surface: "metal" }).rod(0.24, 0.1, "#2A3142", { at: [0, 0.52, 0] });
  const ready = new Kit().box(2.3, 0.14, 1.5, "#33415A", { at: [0, 0, 0], r: 0.05 });
  for (let i = 0; i < 6; i++) ready.rod(0.12, 1.4, "#D5DEE8", { at: [-0.95 + i * 0.38, 0.1, 0], turn: [P / 2, 0, 0], surface: "metal" });
  const sorter = new Kit().ring(1.35, 0.13, "#966BFF", { turn: [0, P / 2, 0], arc: P, at: [0, 0.9, 0], surface: "gloss" }).ring(1.35, 0.05, "#E4D4FF", { turn: [0, P / 2, 0], arc: P, at: [0.13, 0.9, 0], surface: "glow" });
  for (const s of [-1, 1]) sorter.box(0.4, 0.94, 0.36, "#5C3FA8", { at: [0, 0.46, s * 1.35], r: 0.08 });
  const ribs = new Kit().box(3.4, 0.34, 1.5, "#E8E2D2", { at: [0, 0.17, 0], r: 0.08 });
  ribs.tube([[-2, 1.6, 0], [-1.1, 1.35, 0], [0, 1.7, 0], [0.9, 2.1, 0], [1.3, 2.7, 0]], 0.11, "#F3EAD3").ball(0.42, "#F3EAD3", { at: [1.55, 2.86, 0], size: [1.4, 0.8, 0.7] }).box(0.62, 0.12, 0.36, "#F3EAD3", { at: [1.75, 2.52, 0], turn: [0, 0, -0.2], r: 0.05 });
  for (let i = 0; i < 6; i++) ribs.ring(0.46 - Math.abs(i - 2.5) * 0.05, 0.05, "#F3EAD3", { at: [-0.9 + i * 0.32, 1.25 + i * 0.09, 0], turn: [0, P / 2, 0], arc: P * 1.3 });
  for (const x of [-0.45, 0.45]) ribs.tube([[x, 1.35, 0.2], [x + 0.2, 0.9, 0.28], [x - 0.05, 0.36, 0.26]], 0.09, "#F3EAD3");
  return { candy: candy.done(), lamp: lamp.done(), ready: ready.done(), sorter: sorter.done(), dino: ribs.done() };
}
