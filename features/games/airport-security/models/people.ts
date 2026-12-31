import * as THREE from "three";
import type { Face, Kind, Looks } from "@/engines/airport/people";
import { Kit, mesh, outline, type V3 } from "./kit";

const P = Math.PI;
const SKIN = ["#FBD9BF", "#F2C19C", "#DFA277", "#BE7F55", "#8D5A3B", "#6A4130"];
const HAIR = ["#2B2430", "#5A3A28", "#8C5A34", "#D9A24C", "#C4573A", "#7A7F90", "#3D4C8C"];
const PANTS = ["#3A4560", "#5B4B43", "#4C6152", "#6B6F80", "#2E3444"];
const at = <T>(list: readonly T[], u: number) => list[Math.min(list.length - 1, Math.floor(u * list.length))];
const HEAD = 0.68;
/** 직급마다 달라지는 근무복. */
export const UNIFORM = ["#7FA7CF", "#4F86C6", "#326BEE", "#2453B8", "#1D3F8C", "#182D4A", "#2A2350", "#3A1F4E", "#14181F"];
export type Role = Kind | "staff" | "chief" | "guide";

interface Built {
  head: THREE.BufferGeometry;
  body: THREE.BufferGeometry;
  arm: [THREE.BufferGeometry, THREE.BufferGeometry];
  leg: THREE.BufferGeometry;
  face: FaceKit;
}
type FaceKit = "round" | "robot" | "alien";

const faces = new Map<string, { eyes: THREE.BufferGeometry; rest: THREE.BufferGeometry }>();
/** 표정. 눈은 따로 두어 깜빡인다. */
function faceOf(face: Face, kit: FaceKit) {
  const key = `${kit}/${face}`;
  const known = faces.get(key);
  if (known) return known;
  const eyes = new Kit();
  const rest = new Kit();
  const robot = kit === "robot";
  const z = (x: number, y: number) => (robot ? 0.6 : Math.sqrt(Math.max(0.05, HEAD ** 2 - x * x - y * y)) + 0.005);
  const ink = robot ? "#61F5E3" : "#2A2233";
  const surface = robot ? ("glow" as const) : ("gloss" as const);
  const line = (k: Kit, pts: [number, number][], r = 0.028, tint = ink, dy = 0) => k.tube(pts.map(([x, y]) => [x, y - dy, z(x, y)] as V3), r, tint, { surface, n: 12 });
  const E = 0.235;
  const up = 0.03;
  for (const s of [-1, 1]) {
    const x = s * E;
    if (face === "grin" && !robot) line(eyes, [[x - 0.1, up - 0.02], [x, up + 0.07], [x + 0.1, up - 0.02]], 0.03, ink, up);
    else if (face === "sleepy") line(eyes, [[x - 0.1, up + 0.02], [x, up - 0.03], [x + 0.1, up + 0.02]], 0.03, ink, up);
    else {
      const big = (face === "wow" ? 1.35 : 1) * (kit === "alien" ? 1.75 : 1);
      if (robot) eyes.box(0.13 * big, 0.17 * big, 0.04, ink, { at: [x, 0, z(x, 0)], r: 0.04, surface });
      else eyes.ball(0.082, ink, { at: [x, 0, z(x, up) - 0.015], size: [big, 1.25 * big, 0.5], surface }).ball(0.026, "#FFFFFF", { at: [x + 0.028, 0.045 * big, z(x, up) + 0.022 * big], surface: "glow" });
    }
    const brow: Record<Face, [number, number]> = { smile: [0, 0], flat: [-0.01, -0.01], worry: [0.05, -0.03], grin: [0.03, 0.02], sleepy: [-0.02, -0.03], angry: [-0.07, 0.05], wow: [0.08, 0.06] };
    const [inner, outer] = brow[face];
    if (kit === "round") line(rest, [[s * 0.13, 0.25 + inner], [s * 0.24, 0.28 + (inner + outer) / 2], [s * 0.34, 0.25 + outer]], 0.026, "#4A3530");
    if (kit !== "robot") rest.ball(0.085, kit === "alien" ? "#7FD08A" : "#FF9C94", { at: [s * 0.38, -0.15, z(0.38, 0.15) - 0.02], size: [1.1, 0.7, 0.3], surface: "matte" });
  }
  const m = -0.2;
  if (face === "smile") line(rest, [[-0.13, m + 0.02], [-0.06, m - 0.04], [0.06, m - 0.04], [0.13, m + 0.02]]);
  else if (face === "flat") line(rest, [[-0.09, m], [0, m], [0.09, m]]);
  else if (face === "worry") line(rest, [[-0.12, m - 0.03], [-0.04, m + 0.02], [0.03, m - 0.02], [0.12, m + 0.01]]);
  else if (face === "angry") line(rest, [[-0.12, m - 0.05], [0, m + 0.02], [0.12, m - 0.05]]);
  else if (face === "sleepy") rest.ball(0.05, ink, { at: [0.02, m, z(0, m) - 0.01], size: [1, 0.8, 0.4], surface });
  else if (face === "wow") rest.ball(0.085, robot ? ink : "#7A2F38", { at: [0, m - 0.03, z(0, m) - 0.02], size: [0.9, 1.15, 0.4], surface });
  else {
    const smile = outline([[-0.17, 0.04], [0.17, 0.04], [0.13, -0.08], [0, -0.14], [-0.13, -0.08]], true);
    rest.cut(smile, 0.05, robot ? ink : "#7A2F38", { at: [0, m, z(0, m) - 0.01], bevel: 0.01, surface: robot ? "glow" : "soft" });
    if (!robot) rest.box(0.22, 0.045, 0.04, "#FFFFFF", { at: [0, m + 0.03, z(0, m) + 0.01], r: 0.015 }).ball(0.06, "#F0807F", { at: [0, m - 0.09, z(0, m) - 0.005], size: [1.2, 0.6, 0.5] });
  }
  const made = { eyes: eyes.done(), rest: rest.done() };
  faces.set(key, made);
  return made;
}
export function forgetPeople() {
  for (const f of faces.values()) {
    f.eyes.dispose();
    f.rest.dispose();
  }
  faces.clear();
}

function hair(k: Kit, style: number, tint: string, hat: boolean) {
  // 이마 위로 덮는 머리. 모자를 쓰면 아래쪽만 남긴다.
  k.add(new THREE.SphereGeometry(HEAD * 1.06, 24, 14, 0, P * 2, 0, P * (hat ? 0.5 : 0.48)), tint, { turn: [-0.42, 0, 0], at: [0, 0.03, -0.03], surface: "matte" });
  if (!hat) for (const [x, y, r] of [[-0.3, 0.42, 0.2], [0.02, 0.5, 0.22], [0.33, 0.4, 0.19]] as const) k.ball(r, tint, { at: [x, y, 0.36], size: [1.2, 0.62, 0.7], surface: "matte" });
  switch (style) {
    case 0: k.ball(0.62, tint, { at: [0, -0.14, -0.26], size: [1.12, 1, 0.75], surface: "matte" }); break;
    case 1: for (const s of [-1, 1]) k.ball(0.25, tint, { at: [s * 0.72, hat ? -0.15 : 0.26, -0.12], surface: "matte" }).ring(0.1, 0.05, "#FFD460", { at: [s * 0.6, hat ? -0.12 : 0.22, -0.1], turn: [0, P / 2, 0] }); break;
    case 2: k.ball(0.6, tint, { at: [0, -0.32, -0.25], size: [1.15, 1.25, 0.7], surface: "matte" }).ball(0.42, tint, { at: [0, -0.85, -0.3], size: [1.3, 0.9, 0.6], surface: "matte" }); break;
    case 3: if (!hat) for (const [x, y, z, a] of [[-0.35, 0.56, 0, 0.5], [-0.12, 0.72, 0, 0.18], [0.14, 0.72, 0, -0.18], [0.37, 0.56, 0, -0.5]] as const) k.rod(0.16, 0.42, tint, { at: [x, y, z], turn: [0, 0, a], r2: 0.02, surface: "matte" }); break;
    case 4: if (!hat) k.ball(0.27, tint, { at: [0, 0.82, -0.1], surface: "matte" }).ring(0.17, 0.05, "#EF6F61", { at: [0, 0.62, -0.08], turn: [P / 2, 0, 0] }); break;
    default: if (!hat) for (let i = 0; i < 9; i++) k.ball(0.23, tint, { at: [Math.cos((i / 9) * P * 2) * 0.48, 0.42 + (i % 2) * 0.12, Math.sin((i / 9) * P * 2) * 0.42 - 0.06], surface: "matte" }); 
  }
}
/** 한 사람의 부품. 키 3 안팎, 앞이 +z, 발이 0이다. */
function build(role: Role, looks: Looks, rank = 0): Built {
  const robot = role === "robot";
  const alien = role === "alien";
  const staff = role === "staff" || role === "chief" || role === "guide";
  const skin = alien ? "#93E29B" : robot ? "#DCE3EC" : at(SKIN, looks.skin);
  const tint = at(HAIR, looks.hair);
  const suit = role === "chief" ? UNIFORM[8] : role === "guide" ? "#F2A53A" : UNIFORM[rank];
  const base: Record<Kind, string> = { tourist: at(["#FF8A5B", "#2FB5A6", "#F2617A"], looks.outfit), business: at(["#39445E", "#5A5166", "#2F5061"], looks.outfit), athlete: at(["#E8483F", "#2F6BE8", "#22A06B"], looks.outfit), musician: at(["#5B3F7A", "#B4473E", "#2E4A5C"], looks.outfit), chef: "#FBFBF7", scientist: "#F5F8FA", magician: "#262036", creator: at(["#FF7DB0", "#7D6BFF", "#22C0C9"], looks.outfit), explorer: "#C9A66B", robot: at(["#6FA8DC", "#F2B14A", "#D9707A"], looks.outfit), alien: at(["#8E63E0", "#E0639E", "#4B7BE0"], looks.outfit) };
  const top = staff ? suit : base[role as Kind];
  const pants = role === "chef" ? "#4A5568" : role === "business" ? "#2E3444" : role === "magician" ? "#262036" : role === "explorer" ? "#8A6B3F" : staff ? "#22304A" : robot ? "#8893A3" : at(PANTS, looks.outfit);
  const sleeve = role === "athlete" || role === "tourist" ? skin : top;

  const h = new Kit();
  const hats: Role[] = ["tourist", "chef", "magician", "creator", "explorer", "musician", "staff", "chief", "guide"];
  if (robot) {
    h.box(1.28, 1.08, 1.05, skin, { r: 0.24, surface: "gloss" }).box(1.02, 0.74, 0.2, "#14202E", { at: [0, 0, 0.48], r: 0.14, surface: "gloss" });
    h.rod(0.035, 0.36, "#8893A3", { at: [0, 0.7, 0] }).ball(0.11, "#FFB547", { at: [0, 0.92, 0], surface: "glow" });
    for (const s of [-1, 1]) h.disc(0.2, 0.16, top, { at: [s * 0.68, 0, 0], turn: [0, P / 2, 0], surface: "metal" });
  } else if (alien) {
    h.ball(HEAD, skin, { size: [1.08, 1, 1], surface: "gloss" });
    for (const s of [-1, 1]) h.tube([[s * 0.2, 0.58, 0], [s * 0.3, 0.85, 0.04], [s * 0.42, 1.02, 0.1]], 0.045, skin).ball(0.12, "#FFD460", { at: [s * 0.43, 1.06, 0.1], surface: "glow" }).ball(0.09, "#6CC97A", { at: [s * 0.36, 0.42, 0.28], size: [1.3, 0.8, 0.5] });
  } else {
    h.ball(HEAD, skin);
    for (const s of [-1, 1]) h.ball(0.13, skin, { at: [s * 0.68, -0.04, 0], size: [0.6, 1, 0.8] });
    h.ball(0.055, skin, { at: [0, -0.07, HEAD], size: [1, 0.8, 0.9] });
    hair(h, looks.style, tint, hats.includes(role));
  }
  const brim = (r: number, y: number, c: string, tilt = 0) => h.spin([[0.5, 0.03], [r, 0], [r + 0.02, 0.03], [0.5, 0.08]], c, { at: [0, y, 0], turn: [tilt, 0, 0], surface: "matte" });
  switch (role) {
    case "tourist":
      brim(1.08, 0.3, "#F0D79A", -0.12);
      h.add(new THREE.SphereGeometry(0.62, 22, 12, 0, P * 2, 0, P / 2), "#F0D79A", { at: [0, 0.32, -0.04], size: [1, 0.78, 1], surface: "matte" }).ring(0.63, 0.055, "#EF6F61", { at: [0, 0.37, -0.03], turn: [P / 2 - 0.1, 0, 0] });
      break;
    case "business":
      for (const s of [-1, 1]) h.ring(0.155, 0.022, "#2A2233", { at: [s * 0.235, 0.02, 0.67], turn: [0, s * 0.28, 0], surface: "metal" });
      h.tube([[-0.09, 0.03, 0.7], [0, 0.05, 0.71], [0.09, 0.03, 0.7]], 0.02, "#2A2233");
      break;
    case "athlete": h.ring(0.66, 0.085, "#FFFFFF", { at: [0, 0.27, -0.02], turn: [P / 2 - 0.2, 0, 0], size: [1, 1.02, 1.3], surface: "matte" }); break;
    case "musician": h.ball(0.62, "#7A2E3A", { at: [0.1, 0.44, -0.04], size: [1.22, 0.42, 1.12], turn: [0, 0, -0.18], surface: "matte" }).rod(0.035, 0.14, "#7A2E3A", { at: [0.17, 0.74, 0] }); break;
    case "chef":
      h.rod(0.56, 0.42, "#FFFFFF", { at: [0, 0.6, -0.04], r2: 0.6, surface: "matte" });
      for (let i = 0; i < 7; i++) h.ball(0.32, "#FFFFFF", { at: [Math.cos((i / 7) * P * 2) * 0.42, 0.98, Math.sin((i / 7) * P * 2) * 0.42 - 0.04], surface: "matte" });
      h.ball(0.4, "#FFFFFF", { at: [0, 1.12, -0.04], surface: "matte" });
      break;
    case "scientist":
      for (const s of [-1, 1]) h.disc(0.19, 0.14, "#8CD6E8", { at: [s * 0.23, 0.4, 0.52], turn: [-0.5, s * 0.2, 0], surface: "glass" }).ring(0.19, 0.045, "#46536A", { at: [s * 0.23, 0.43, 0.57], turn: [-0.5, s * 0.2, 0] });
      h.ring(0.69, 0.05, "#46536A", { at: [0, 0.3, -0.02], turn: [P / 2 - 0.12, 0, 0] });
      break;
    case "magician":
      brim(0.86, 0.42, "#1D1830");
      h.rod(0.5, 0.78, "#1D1830", { at: [0, 0.84, 0], r2: 0.56 }).rod(0.52, 0.16, "#966BFF", { at: [0, 0.56, 0] });
      h.tube([[-0.2, -0.13, 0.67], [-0.08, -0.1, 0.71], [0, -0.13, 0.71], [0.08, -0.1, 0.71], [0.2, -0.13, 0.67]], 0.032, "#2A2233");
      break;
    case "creator":
      h.add(new THREE.SphereGeometry(0.72, 22, 12, 0, P * 2, 0, P / 2), top, { at: [0, 0.14, -0.02], turn: [-0.2, 0, 0], surface: "matte" }).box(0.72, 0.07, 0.5, top, { at: [0, 0.16, -0.82], turn: [0.15, 0, 0], r: 0.03 });
      h.ring(0.74, 0.06, "#FFFFFF", { at: [0, 0.02, 0], arc: P }).ball(0.2, "#FFFFFF", { at: [-0.75, -0.05, 0], size: [0.6, 1, 1] }).ball(0.2, "#FFFFFF", { at: [0.75, -0.05, 0], size: [0.6, 1, 1] });
      break;
    case "explorer":
      brim(0.96, 0.28, "#D9BE86", -0.1);
      h.add(new THREE.SphereGeometry(0.66, 22, 12, 0, P * 2, 0, P / 2), "#D9BE86", { at: [0, 0.3, -0.02], surface: "matte" }).ball(0.08, "#B4935A", { at: [0, 0.97, 0] }).disc(0.12, 0.1, "#FFE58A", { at: [0, 0.5, 0.6], surface: "glow" });
      break;
    case "staff":
    case "chief":
    case "guide":
      h.rod(0.64, 0.2, "#14181F", { at: [0, 0.42, -0.1], turn: [-0.2, 0, 0], n: 32 }).rod(0.645, 0.26, suit, { at: [0, 0.62, -0.14], turn: [-0.2, 0, 0], r2: 0.76, n: 32 }).ball(0.755, suit, { at: [0, 0.74, -0.165], turn: [-0.2, 0, 0], size: [1, 0.2, 1] });
      h.cut(outline([[-0.46, 0], [0.46, 0], [0.34, 0.2], [0, 0.27], [-0.34, 0.2]], true), 0.06, "#14181F", { at: [0, 0.38, 0.47], turn: [P / 2 + 0.05, 0, 0], surface: "gloss" });
      h.disc(0.12, 0.06, "#FFD460", { at: [0, 0.68, 0.55], turn: [0.1, 0, 0], surface: "metal" });
      if (role === "chief") h.ring(0.66, 0.035, "#FFD460", { at: [0, 0.5, -0.11], turn: [P / 2 - 0.2, 0, 0], surface: "metal" });
  }

  const b = new Kit();
  const w = looks.wide;
  if (robot) {
    b.box(1.02 * w, 1.05, 0.74, top, { at: [0, 1.28, 0], r: 0.2, surface: "gloss" }).box(0.62, 0.42, 0.1, "#14202E", { at: [0, 1.38, 0.37], r: 0.08, surface: "gloss" });
    for (let i = 0; i < 3; i++) b.disc(0.06, 0.06, ["#22B980", "#FFB547", "#F05252"][i], { at: [-0.18 + i * 0.18, 1.02, 0.39], surface: "glow" });
    b.tube([[-0.22, 1.36, 0.43], [-0.08, 1.36, 0.43], [-0.02, 1.48, 0.43], [0.06, 1.28, 0.43], [0.12, 1.36, 0.43], [0.24, 1.36, 0.43]], 0.02, "#61F5E3", { surface: "glow" }).rod(0.2, 0.16, "#8893A3", { at: [0, 1.84, 0] });
  } else {
    b.spin([[0.001, 0.68], [0.42, 0.7], [0.5, 0.86], [0.5, 1.2], [0.43, 1.58], [0.26, 1.78], [0.001, 1.82]], top, { size: [w * 1.02, 1, 0.8], surface: "matte" });
    b.rod(0.2, 0.2, skin, { at: [0, 1.8, 0] });
    b.spin([[0.001, 0.6], [0.4, 0.62], [0.505, 0.8], [0.5, 0.9]], pants, { size: [w * 1.025, 1, 0.81], surface: "matte" });
  }
  const front = 0.4;
  const buttons = (n: number, c: string, x = 0) => { for (let i = 0; i < n; i++) b.ball(0.035, c, { at: [x, 1.56 - i * 0.2, front - 0.06 + i * 0.03] }); };
  switch (role) {
    case "tourist":
      for (const [x, y, c] of [[-0.26, 1.36, "#FFF3C4"], [0.24, 1.5, "#FFF3C4"], [0.28, 1.08, "#FFFFFF"], [-0.2, 1.02, "#FFFFFF"]] as const) for (let i = 0; i < 5; i++) b.ball(0.055, c, { at: [x + Math.cos((i / 5) * P * 2) * 0.07, y + Math.sin((i / 5) * P * 2) * 0.07, front - 0.05 + (1.5 - y) * 0.06], size: [1, 1, 0.4] });
      b.tube([[-0.24, 1.72, 0.2], [-0.12, 1.35, 0.4], [0, 1.22, 0.44], [0.12, 1.35, 0.4], [0.24, 1.72, 0.2]], 0.025, "#2A2233").box(0.32, 0.22, 0.16, "#2A2F3D", { at: [0, 1.18, 0.5], r: 0.04 }).disc(0.085, 0.12, "#7FB6E8", { at: [0, 1.18, 0.6], surface: "gloss" });
      break;
    case "business":
      b.cut(outline([[-0.15, 0.3], [0.15, 0.3], [0, -0.32]]), 0.06, "#FFFFFF", { at: [0, 1.46, 0.35], turn: [-0.16, 0, 0], bevel: 0.01 }).cut(outline([[-0.05, 0.26], [0.05, 0.26], [0.085, -0.22], [0, -0.32], [-0.085, -0.22]]), 0.05, at(["#EF6F61", "#F2B23E", "#4A8BE0"], looks.hair), { at: [0, 1.42, 0.4], turn: [-0.12, 0, 0], bevel: 0.01 });
      buttons(1, "#D7DCE6");
      break;
    case "athlete": b.cut(outline([[-0.1, 0.18], [0.08, 0.18], [0.08, -0.18], [-0.02, -0.18], [-0.02, 0.09], [-0.1, 0.09]]), 0.05, "#FFFFFF", { at: [0, 1.28, 0.4], bevel: 0.01 }); for (const s of [-1, 1]) b.tube([[s * 0.32, 1.66, 0.12], [s * 0.44, 1.3, 0.2], [s * 0.48, 0.92, 0.18]], 0.03, "#FFFFFF"); break;
    case "musician":
      b.ball(0.42, "#3A2B22", { at: [0.12, 1, -0.5], size: [1, 1, 0.4] }).ball(0.32, "#3A2B22", { at: [0.02, 1.45, -0.5], size: [1, 1, 0.4] }).box(0.2, 1, 0.16, "#3A2B22", { at: [-0.16, 2.1, -0.5], turn: [0, 0, 0.2], r: 0.06 });
      b.tube([[-0.4, 1.68, 0], [-0.2, 1.52, 0.36], [0.05, 1.34, 0.44], [0.3, 1.12, 0.38], [0.5, 0.96, 0.05]], 0.05, "#D9A24C");
      break;
    case "chef": buttons(3, "#EF6F61", -0.12); buttons(3, "#EF6F61", 0.12); b.ring(0.24, 0.075, "#EF6F61", { at: [0, 1.72, 0.05], turn: [P / 2 - 0.2, 0, 0] }); break;
    case "scientist":
      b.spin([[0.4, 0.42], [0.58, 0.44], [0.52, 0.95], [0.5, 1.2]], "#F5F8FA", { size: [w, 1, 0.84], surface: "matte" }).cut(outline([[-0.12, 0.26], [0.12, 0.26], [0, -0.3]]), 0.05, "#5AA0D9", { at: [0, 1.48, 0.35], turn: [-0.16, 0, 0], bevel: 0.01 });
      b.box(0.17, 0.19, 0.05, "#E3E9EE", { at: [0.24, 1.3, 0.37], r: 0.02 }).rod(0.02, 0.2, "#EF6F61", { at: [0.22, 1.4, 0.4] }).rod(0.02, 0.2, "#326BEE", { at: [0.27, 1.4, 0.4] });
      break;
    case "magician":
      b.cut(outline([[-0.48, 0.92], [0.48, 0.92], [0.78, -0.72], [0.3, -0.62], [0, -0.74], [-0.3, -0.62], [-0.78, -0.72]]), 0.08, "#966BFF", { at: [0, 0.94, -0.4], turn: [0.1, 0, 0] });
      b.cut(outline([[-0.13, 0.26], [0.13, 0.26], [0, -0.3]]), 0.05, "#FFFFFF", { at: [0, 1.46, 0.35], turn: [-0.16, 0, 0], bevel: 0.01 });
      for (const s of [-1, 1]) b.rod(0.1, 0.17, "#EF6F61", { at: [s * 0.1, 1.7, 0.33], turn: [0, 0, (s * P) / 2], r2: 0.025 });
      break;
    case "creator": b.cut(outline(Array.from({ length: 10 }, (_, i) => { const r = i % 2 ? 0.09 : 0.21; const a = P / 2 + (i * P) / 5; return [Math.cos(a) * r, Math.sin(a) * r] as [number, number]; })), 0.06, "#FFD460", { at: [0, 1.26, 0.39] }); for (const s of [-1, 1]) b.tube([[s * 0.07, 1.7, 0.27], [s * 0.09, 1.5, 0.38]], 0.022, "#FFFFFF"); break;
    case "explorer":
      b.box(0.78, 0.9, 0.42, "#7A8A54", { at: [0, 1.28, -0.5], r: 0.14, surface: "matte" }).rod(0.17, 0.9, "#D9707A", { at: [0, 1.86, -0.5], turn: [0, 0, P / 2], surface: "matte" });
      for (const s of [-1, 1]) b.tube([[s * 0.28, 1.74, -0.1], [s * 0.3, 1.5, 0.36], [s * 0.34, 1.05, 0.34]], 0.05, "#6B5230").box(0.2, 0.18, 0.08, "#B4935A", { at: [s * 0.25, 1.12, 0.41], r: 0.03 });
      break;
    case "alien": b.ring(0.26, 0.09, "#FFFFFF", { at: [0, 1.72, 0.02], turn: [P / 2 - 0.2, 0, 0], surface: "matte" }).disc(0.17, 0.05, "#FFD460", { at: [0, 1.28, 0.41], surface: "glow" }).ring(0.25, 0.028, "#FFFFFF", { at: [0, 1.28, 0.42], turn: [1.2, 0, 0.3] }); break;
    case "staff":
    case "chief":
    case "guide":
      b.cut(outline([[-0.13, 0.26], [0.13, 0.26], [0, -0.3]]), 0.05, "#FFFFFF", { at: [0, 1.47, 0.35], turn: [-0.16, 0, 0], bevel: 0.01 }).cut(outline([[-0.045, 0.22], [0.045, 0.22], [0.07, -0.2], [0, -0.28], [-0.07, -0.2]]), 0.05, role === "chief" ? "#FFD460" : "#182D4A", { at: [0, 1.44, 0.39], turn: [-0.12, 0, 0], bevel: 0.01 });
      b.box(0.19, 0.14, 0.05, "#FFD460", { at: [-0.25, 1.38, 0.35], r: 0.03, surface: "metal" }).spin([[0.505, 0.84], [0.52, 0.86], [0.52, 0.94], [0.505, 0.96]], "#14181F", { size: [w * 1.03, 1, 0.83] }).box(0.16, 0.12, 0.05, "#FFD460", { at: [0, 0.9, 0.42], r: 0.02, surface: "metal" });
      // 어깨의 줄은 직급만큼
      for (const s of [-1, 1]) { b.box(0.26, 0.06, 0.24, "#182D4A", { at: [s * 0.37, 1.7, 0], turn: [0, 0, -s * 0.5], r: 0.025 }); const n = role === "chief" ? 4 : 1 + Math.min(3, Math.floor(rank / 2)); for (let i = 0; i < n; i++) b.box(0.035, 0.03, 0.22, "#FFD460", { at: [s * (0.29 + i * 0.055), 1.76 - i * 0.032, 0], turn: [0, 0, -s * 0.5], r: 0.01, surface: "metal" }); }
      if (role === "guide") b.box(0.56, 0.09, 0.03, "#FFF6D0", { at: [0, 1.1, 0.42], r: 0.02, surface: "glow" });
  }

  const arm = (s: number) => {
    const k = new Kit();
    if (robot) k.pill(0.075, 0.62, "#8893A3", { at: [0, -0.34, 0] }).ball(0.14, top, { surface: "metal" }).ring(0.11, 0.055, skin, { at: [0, -0.84, 0], turn: [0, P / 2, 0], arc: P * 1.4 });
    else {
      k.pill(0.13, 0.52, sleeve, { at: [0, -0.32, 0], surface: "matte" }).ball(0.155, top, { at: [0, -0.02, 0], surface: "matte" }).ball(0.145, skin, { at: [0, -0.74, 0.01] });
      if (sleeve !== top) k.rod(0.17, 0.26, top, { at: [0, -0.13, 0], r2: 0.15, surface: "matte" });
      if (role === "athlete") k.ring(0.13, 0.05, "#FFFFFF", { at: [0, -0.58, 0], turn: [P / 2, 0, 0] });
      if (role === "chef" || staff) k.ring(0.135, 0.035, role === "chef" ? "#D9DDE2" : "#FFD460", { at: [0, -0.6, 0], turn: [P / 2, 0, 0] });
    }
    if (role === "creator" && s > 0) k.rod(0.025, 0.7, "#2A2F3D", { at: [0, -0.86, 0.32], turn: [P / 2, 0, 0] }).box(0.24, 0.42, 0.05, "#2A2F3D", { at: [0, -0.78, 0.68], r: 0.03 }).box(0.2, 0.36, 0.02, "#8CD6E8", { at: [0, -0.78, 0.65], r: 0.01, surface: "glow" });
    if (role === "guide" && s > 0) k.rod(0.05, 0.6, "#F05252", { at: [0, -0.8, 0.3], turn: [P / 2, 0, 0], surface: "glow" });
    return k.done();
  };
  const leg = new Kit();
  if (robot) leg.pill(0.1, 0.34, "#8893A3", { at: [0, -0.34, 0] }).box(0.34, 0.2, 0.46, top, { at: [0, -0.62, 0.06], r: 0.08, surface: "gloss" });
  else leg.pill(0.165, 0.34, role === "athlete" ? skin : pants, { at: [0, -0.32, 0], surface: "matte" }).ball(0.2, role === "alien" ? "#FFFFFF" : at(["#F5F5F0", "#3A3F50", "#C4573A"], looks.hair), { at: [0, -0.62, 0.07], size: [0.95, 0.65, 1.4] }).box(0.36, 0.07, 0.54, "#F5F5F0", { at: [0, -0.69, 0.07], r: 0.03 });
  return { head: h.done(), body: b.done(), arm: [arm(-1), arm(1)], leg: leg.done(), face: robot ? "robot" : alien ? "alien" : "round" };
}

/** 기다리는 사람의 몸짓과 판정에 대한 반응. */
export type Act = "idle" | "phone" | "watch" | "sigh" | "tap" | "wave" | "cheer" | "shrug" | "salute" | "point";
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** 화면 위의 한 사람. 걸을 곳을 정해 주면 스스로 걷고, 서 있을 때는 몸짓을 한다. */
export class Actor {
  readonly group = new THREE.Group();
  private readonly hips = new THREE.Group();
  private readonly head = new THREE.Group();
  private readonly eyes: THREE.Mesh;
  private readonly rest: THREE.Mesh;
  private readonly arms: THREE.Group[];
  private readonly legs: THREE.Group[];
  private readonly prop: THREE.Mesh;
  private readonly built: Built;
  private readonly own: THREE.BufferGeometry[] = [];
  private readonly offset: number;
  private step = 0;
  private swing = 0;
  goal: { x: number; z: number } | null = null;
  /** 서 있을 때 바라보는 쪽(라디안). 0이면 화면을 본다. */
  facing = 0;
  speed = 3.4;
  act: Act = "idle";
  /** 몸짓이 끝날 때까지 남은 초. */
  hold = 0;
  gone = false;
  constructor(role: Role, looks: Looks, rank = 0) {
    this.built = build(role, looks, rank);
    this.offset = (looks.skin * 7 + looks.hair * 13 + looks.outfit * 5) % 6;
    const { head, body, arm, leg, face } = this.built;
    this.own.push(head, body, ...arm, leg);
    const { eyes, rest } = faceOf("smile", face);
    this.eyes = mesh(eyes, false);
    this.rest = mesh(rest, false);
    this.eyes.position.y = 0.03;
    this.head.add(mesh(head), this.eyes, this.rest);
    this.head.position.y = 2.44;
    this.arms = [-1, 1].map((s, i) => {
      const g = new THREE.Group();
      g.add(mesh(arm[i]));
      g.position.set(s * 0.5 * looks.wide, 1.62, 0);
      return g;
    });
    this.legs = [-1, 1].map((s) => {
      const g = new THREE.Group();
      g.add(mesh(leg));
      g.position.set(s * 0.22, 0.74, 0);
      return g;
    });
    const phone = new Kit().box(0.26, 0.44, 0.05, "#2A2F3D", { r: 0.03 }).box(0.22, 0.38, 0.02, "#9BE0FF", { at: [0, 0, -0.03], r: 0.01, surface: "glow" }).done();
    this.own.push(phone);
    this.prop = mesh(phone, false);
    this.prop.position.set(0, -0.86, 0.12);
    this.prop.rotation.x = -1.2;
    this.prop.visible = false;
    this.arms[1].add(this.prop);
    this.hips.add(mesh(body), this.head, ...this.arms);
    this.group.add(this.hips, ...this.legs);
    this.group.scale.set(looks.wide * 0.5 + 0.5, looks.tall, looks.wide * 0.5 + 0.5);
  }
  face(face: Face) {
    const f = faceOf(face, this.built.face);
    this.eyes.geometry = f.eyes;
    this.rest.geometry = f.rest;
  }
  play(act: Act, seconds = 1.6) {
    this.act = act;
    this.hold = seconds;
  }
  place(x: number, z: number) {
    this.group.position.set(x, 0, z);
    this.goal = null;
  }
  update(dt: number, time: number, calm: boolean) {
    const p = this.group.position;
    const t = time + this.offset;
    let walking = 0;
    let turn = this.facing;
    if (this.goal) {
      const dx = this.goal.x - p.x;
      const dz = this.goal.z - p.z;
      const far = Math.hypot(dx, dz);
      const move = this.speed * dt;
      if (far <= move) {
        p.x = this.goal.x;
        p.z = this.goal.z;
        this.goal = null;
      } else {
        p.x += (dx / far) * move;
        p.z += (dz / far) * move;
        turn = Math.atan2(dx, dz);
        walking = 1;
        this.step += move * 2.7;
      }
    }
    this.swing = lerp(this.swing, walking, Math.min(1, dt * 12));
    let d = turn - this.group.rotation.y;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    this.group.rotation.y += d * Math.min(1, dt * 9);
    if (this.hold > 0 && (this.hold -= dt) <= 0) this.act = "idle";
    const s = Math.sin(this.step) * this.swing;
    this.legs[0].rotation.x = s * 0.75;
    this.legs[1].rotation.x = -s * 0.75;
    const breath = calm ? 0 : Math.sin(t * 2.1);
    // 팔과 머리의 목표 자세
    let left: V3 = [-s * 0.7, 0, -0.16];
    let right: V3 = [s * 0.7, 0, 0.16];
    let look: V3 = [0, calm ? 0 : Math.sin(t * 0.7) * 0.12, 0];
    let drop = 0;
    let hop = Math.abs(Math.sin(this.step)) * 0.07 * this.swing;
    const beat = calm ? 0.5 : (Math.sin(t * 9) + 1) / 2;
    if (!walking) {
      switch (this.act) {
        case "phone": right = [-1.55, -0.35, -0.25]; look = [0.34, 0.14, 0]; break;
        case "watch": left = [-1.5, 0.6, 0.35]; look = [0.32, -0.32, 0]; break;
        case "sigh": drop = 0.07 + (calm ? 0 : Math.sin(t * 1.4) * 0.025); look = [0.38, 0, 0.1]; left = [0.12, 0, -0.06]; right = [0.12, 0, 0.06]; break;
        case "tap": this.legs[1].rotation.x = -0.12 - beat * 0.22; look = [0.05, 0.28, 0]; left = [-0.9, 0.5, 0.75]; right = [-0.9, -0.5, -0.75]; break;
        case "wave": right = [0, 0, 2.35 + beat * 0.5]; look = [0, 0, 0.12]; break;
        case "cheer": left = [0, 0, -2.4 - beat * 0.25]; right = [0, 0, 2.4 + beat * 0.25]; hop = calm ? 0 : Math.abs(Math.sin(t * 7)) * 0.26; look = [-0.14, 0, 0]; break;
        case "shrug": left = [-0.75, 0, -0.85]; right = [-0.75, 0, 0.85]; look = [0.05, 0, 0.2]; drop = -0.05; break;
        case "salute": right = [-1.15, 0, 1.9]; look = [-0.05, 0, 0]; break;
        case "point": right = [-1.45, 0.5, 0.1]; look = [0.05, 0.3, 0]; break;
      }
    }
    const k = Math.min(1, dt * 11);
    const ease = (r: THREE.Euler, v: V3) => r.set(lerp(r.x, v[0], k), lerp(r.y, v[1], k), lerp(r.z, v[2], k));
    ease(this.arms[0].rotation, left);
    ease(this.arms[1].rotation, right);
    ease(this.head.rotation, look);
    this.prop.visible = this.act === "phone" && !walking;
    this.hips.position.y = lerp(this.hips.position.y, -drop, k) + breath * 0.004;
    this.hips.rotation.z = s * 0.05;
    this.group.position.y = hop;
    this.eyes.scale.y = !calm && (t * 0.31) % 1 < 0.035 ? 0.12 : 1;
  }
  dispose() {
    this.group.removeFromParent();
    for (const g of this.own) g.dispose();
  }
}
