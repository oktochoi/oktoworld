import type { BufferGeometry } from "three";
import { itemOf, type Color, type ItemId } from "@/engines/airport/items";
import { Kit, outline, type V3 } from "./kit";

/** 1은 가방 속 한 칸. 물건은 x가 너비, y가 높이, z가 두께이고 앞이 +z를 본다. */
export const TINT: Record<Color, string> = { red: "#E5484D", blue: "#2F6BFF", yellow: "#FFC83A", green: "#2FAE6B", pink: "#FF8FB8", white: "#F4F2EC", black: "#2A2F3A", purple: "#8A63E8" };
const P = Math.PI;
type Build = (k: Kit, tint: string) => void;

const BUILD: Record<ItemId, Build> = {
  sneakers: (k, c) => {
    for (const s of [-1, 1]) {
      const at = (x: number, y: number, z: number): V3 => [x + s * 0.92, y, z];
      const sole = outline([[-0.62, -1.7], [0.6, -1.7], [0.68, -0.5], [0.72, 0.8], [0.3, 1.75], [-0.35, 1.75], [-0.72, 0.8], [-0.6, -0.5]], true);
      k.cut(sole, 0.36, "#FFFFFF", { at: at(0, 0, -0.45), dense: 1.6 });
      k.cut(outline([[-0.55, -1.55], [0.55, -1.55], [0.58, -0.4], [0.62, 0.75], [0.25, 1.55], [-0.3, 1.55], [-0.62, 0.75], [-0.52, -0.4]], true), 0.8, c, { at: at(0, 0, 0.05), bevel: 0.25, dense: 0.6 });
      k.box(0.7, 1.1, 0.2, "#26304A", { at: at(0, -0.85, 0.5), r: 0.1, dense: 0.2 });
      for (const y of [-0.15, 0.15, 0.45]) k.pill(0.055, 0.62, "#FFFFFF", { at: at(0, y, 0.52), turn: [0, 0, P / 2] });
      k.box(0.12, 0.8, 0.2, "#FFFFFF", { at: at(0.62, 0, 0.1), turn: [0, 0, 0.35] });
    }
  },
  slippers: (k, c) => {
    for (const s of [-1, 1]) {
      const x = s * 0.95;
      k.cut(outline([[-0.6, -1.25], [0.6, -1.25], [0.62, 0], [0.72, 0.8], [0, 1.4], [-0.72, 0.8], [-0.62, 0]], true), 0.32, "#FFF6E4", { at: [x, 0, -0.2], dense: 1.1 });
      k.cut(outline([[-0.45, -1.05], [0.45, -1.05], [0.48, 0], [0.55, 0.7], [0, 1.15], [-0.55, 0.7], [-0.48, 0]], true), 0.1, "#E8D7B8", { at: [x, 0, 0.02], bevel: 0.03 });
      k.add(new Kit().ring(0.72, 0.17, c, { arc: P, turn: [P / 2, 0, 0], size: [1, 1, 2.6] }).done(), c, { at: [x, 0.35, -0.1], dense: 1.3 });
      k.ball(0.2, "#FFD460", { at: [x, 0.4, 0.62] });
    }
  },
  socks: (k, c) => {
    const leg = outline([[-0.45, 1.2], [0.4, 1.2], [0.42, -0.1], [1.2, -0.55], [1.15, -1.15], [0.3, -1.25], [-0.45, -0.75]], true);
    for (const [x, y, z, r] of [[-0.45, 0.1, -0.16, 0.12], [0.1, -0.05, 0.2, -0.1]] as const) {
      k.cut(leg, 0.32, c, { at: [x, y, z], turn: [0, 0, r], bevel: 0.14, surface: "matte", dense: 0.9 });
      for (const h of [1.05, 0.7]) k.box(0.92, 0.17, 0.38, "#FFFFFF", { at: [x - 0.03 - Math.sin(r) * h, y + h, z], turn: [0, 0, r], surface: "matte", dense: 0.5 });
    }
  },
  shirt: (k, c) => {
    k.cut(outline([[-1.15, -1.7], [1.15, -1.7], [1.15, 0.55], [1.85, 0.1], [1.95, 1.05], [0.95, 1.75], [0.4, 1.8], [0, 1.45], [-0.4, 1.8], [-0.95, 1.75], [-1.95, 1.05], [-1.85, 0.1], [-1.15, 0.55]]), 0.34, c, { surface: "matte", dense: 0.75, bevel: 0.12 });
    k.cut(outline([[-0.5, 1.78], [0, 1.0], [-0.62, 1.1]]), 0.14, "#FFFFFF", { at: [0, 0, 0.22], bevel: 0.04 }).cut(outline([[0.5, 1.78], [0.62, 1.1], [0, 1.0]]), 0.14, "#FFFFFF", { at: [0, 0, 0.22], bevel: 0.04 });
    for (const y of [0.7, 0.2, -0.3, -0.8, -1.3]) k.disc(0.09, 0.08, "#FFFFFF", { at: [0, y, 0.22], dense: 3 });
    k.box(0.62, 0.55, 0.08, c, { at: [0.6, 0.35, 0.21], dense: 1.4 }).box(0.62, 0.07, 0.1, "#FFFFFF", { at: [0.6, 0.6, 0.22] });
  },
  towel: (k, c) => {
    k.pill(0.78, 1.9, c, { turn: [0, 0, P / 2], surface: "matte", dense: 0.7, size: [1, 1, 0.8] });
    for (const x of [-0.95, 0.95]) k.add(new Kit().rod(0.81, 0.24, "#FFFFFF", {}).done(), "#FFFFFF", { at: [x, 0, 0], turn: [0, 0, P / 2], size: [1, 1, 0.8] });
    for (const s of [-1, 1]) for (const r of [0.22, 0.46]) k.ring(r, 0.05, "#FFFFFF", { at: [s * 1.7, 0, 0], turn: [0, P / 2, 0], dense: 2 });
  },
  cap: (k, c) => {
    k.add(new Kit().ball(1.15, c).done(), c, { at: [0, 0.25, 0], size: [1, 0.95, 0.62], dense: 0.45, surface: "matte" });
    k.cut(outline([[-1.12, 0], [-0.8, -0.95], [0, -1.28], [0.8, -0.95], [1.12, 0], [0, -0.28]], true), 0.2, c, { at: [0, -0.18, 0.12], dense: 1.3 });
    k.disc(0.42, 0.12, "#FFFFFF", { at: [0, 0.35, 0.68] }).disc(0.24, 0.16, "#FFD460", { at: [0, 0.35, 0.7] }).ball(0.12, "#FFFFFF", { at: [0, 1.35, 0.05] });
  },
  glasses: (k, c) => {
    for (const s of [-1, 1]) {
      k.ring(0.56, 0.1, c, { at: [s * 0.7, 0.05, 0], surface: "gloss", dense: 2.4 }).disc(0.54, 0.05, "#CDE8F5", { at: [s * 0.7, 0.05, 0], surface: "glass", dense: 0.5 });
      k.tube([[s * 1.25, 0.2, 0], [s * 1.35, 0.15, -0.25], [s * 0.5, -0.62, -0.32], [s * 0.1, -0.7, -0.3]], 0.065, c, { surface: "gloss", dense: 2.4 });
    }
    k.ring(0.18, 0.07, c, { at: [0, 0.1, 0], arc: P, surface: "gloss", dense: 2.4 });
  },
  toothbrush: (k, c) => {
    k.pill(0.14, 3.3, c, { turn: [0, 0, P / 2], surface: "gloss", dense: 1.6 }).pill(0.17, 1.2, "#FFFFFF", { at: [-1, 0, 0.02], turn: [0, 0, P / 2], dense: 0.6 });
    for (let i = 0; i < 5; i++) k.box(0.13, 0.26, 0.42, i % 2 ? "#FFFFFF" : "#9FD8FF", { at: [1.15 + i * 0.16, (i % 2) * 0.04, 0.26], r: 0.03, turn: [(i - 2) * 0.12, 0, 0] });
  },
  book: (k, c) => {
    k.box(2.5, 3.4, 0.16, c, { at: [0, 0, 0.42], r: 0.07 }).box(2.5, 3.4, 0.16, c, { at: [0, 0, -0.42], r: 0.07 }).box(0.18, 3.4, 0.98, c, { at: [-1.2, 0, 0], r: 0.08 });
    k.box(2.25, 3.2, 0.72, "#FFF4DC", { at: [0.05, 0, 0], r: 0.02, dense: 0.8, surface: "matte" });
    k.box(1.6, 0.18, 0.05, "#FFE9B0", { at: [0.1, 1, 0.52], r: 0.02 }).box(1.1, 0.12, 0.05, "#FFE9B0", { at: [0.1, 0.65, 0.52], r: 0.02 }).disc(0.5, 0.06, "#FFE9B0", { at: [0.1, -0.5, 0.52] });
    k.box(0.22, 1.1, 0.06, "#FFD460", { at: [0.7, -1.9, 0], r: 0.02 });
  },
  umbrella: (k, c) => {
    const x = (g: Kit) => g.done();
    k.add(x(new Kit().spin([[0.02, 2.6], [0.16, 2.3], [0.42, 0.9], [0.5, -0.6], [0.32, -1.35], [0.1, -1.5]], c, { n: 9 })), c, { turn: [0, 0, P / 2], surface: "matte", dense: 1 });
    k.rod(0.06, 6.2, "#C9D2DF", { turn: [0, 0, P / 2], surface: "metal", dense: 4 }).add(x(new Kit().rod(0.53, 0.22, "#FFFFFF")), "#FFFFFF", { at: [0.25, 0, 0], turn: [0, 0, P / 2] });
    k.tube([[2.6, 0, 0], [3.05, 0, 0], [3.3, 0.3, 0], [3.1, 0.62, 0], [2.8, 0.55, 0]], 0.13, "#8A5A34", { surface: "gloss", dense: 1.6 });
  },
  laptop: (k, c) => {
    k.box(5.4, 4.2, 0.26, c, { at: [0, 0, 0.16], surface: "metal", dense: 0.8, r: 0.12 }).box(5.4, 4.2, 0.26, c, { at: [0, 0, -0.16], surface: "metal", dense: 0.8, r: 0.12 });
    k.disc(0.42, 0.06, "#61C8FF", { at: [0, 0, 0.3], surface: "glow" }).box(3.8, 0.12, 0.2, "#3A4356", { at: [0, 2.1, 0], dense: 3 });
    // 속의 전지, 기판, 글쇠
    for (const x of [-1.5, 0, 1.5]) k.box(1.2, 1.15, 0.12, "#333A48", { at: [x, -1.25, -0.16], dense: 5 });
    k.box(1.7, 1.2, 0.1, "#333A48", { at: [-1.3, 0.75, -0.16], dense: 5 }).disc(0.5, 0.1, "#333A48", { at: [1.6, 0.9, -0.16], dense: 6 }).ring(0.62, 0.05, "#333A48", { at: [1.6, 0.9, -0.16], dense: 9 });
  },
  tablet: (k, c) => {
    k.box(3.5, 4.6, 0.32, c, { r: 0.15, surface: "metal", dense: 0.9 }).box(3.1, 4.1, 0.05, "#1B2A4A", { at: [0, 0, 0.17], r: 0.02, surface: "gloss" });
    k.disc(0.75, 0.04, "#FFB547", { at: [0, 0.2, 0.2], surface: "glow" }).cut(outline([[-0.72, 0.6], [-0.6, 1.3], [-0.15, 0.85]]), 0.03, "#FFB547", { at: [0, 0, 0.2], surface: "glow", bevel: 0 }).cut(outline([[0.72, 0.6], [0.6, 1.3], [0.15, 0.85]]), 0.03, "#FFB547", { at: [0, 0, 0.2], surface: "glow", bevel: 0 });
    for (const x of [-0.27, 0.27]) k.disc(0.08, 0.05, "#1B2A4A", { at: [x, 0.3, 0.22] });
    k.box(2.6, 2.2, 0.1, "#333", { at: [0, -0.9, -0.03], dense: 4 }).box(1.4, 0.9, 0.1, "#333", { at: [-0.6, 1.3, -0.03], dense: 5 });
  },
  phone: (k, c) => {
    k.box(1.6, 2.8, 0.34, c, { r: 0.16, surface: "gloss", dense: 1.2 }).box(1.4, 2.5, 0.05, "#142036", { at: [0, 0, 0.18], r: 0.02, surface: "gloss" });
    for (let i = 0; i < 6; i++) k.box(0.32, 0.32, 0.03, ["#FF6B6B", "#FFC83A", "#22B980", "#61C8FF", "#966BFF", "#FF8FB8"][i], { at: [-0.42 + (i % 3) * 0.42, 0.75 - Math.floor(i / 3) * 0.45, 0.21], r: 0.01, surface: "glow", dense: 0.3 });
    k.box(0.9, 1.3, 0.1, "#333", { at: [0.15, -0.35, -0.04], dense: 6 }).box(0.5, 0.45, 0.14, "#1D2430", { at: [-0.4, 0.95, -0.17], dense: 4 }).disc(0.13, 0.2, "#60708C", { at: [-0.4, 0.95, -0.2], dense: 5, surface: "gloss" });
  },
  camera: (k, c) => {
    k.box(3.6, 2.2, 1, c, { at: [0, -0.15, 0], r: 0.22, dense: 0.55 }).box(1.3, 0.5, 0.8, c, { at: [0, 1.05, 0], r: 0.14 }).box(3.62, 0.4, 1.02, "#D9DEE8", { at: [0, 0.72, 0], r: 0.12, surface: "metal" });
    k.disc(0.95, 0.5, "#1F2633", { at: [0, -0.2, 0.7], surface: "gloss", dense: 1.4 }).ring(0.95, 0.1, "#D9DEE8", { at: [0, -0.2, 0.95], surface: "metal", dense: 3 }).disc(0.66, 0.1, "#3D6BC6", { at: [0, -0.2, 0.96], surface: "glass" }).ball(0.16, "#FFFFFF", { at: [-0.22, 0.05, 1], dense: 0.2 });
    k.disc(0.24, 0.12, "#E5484D", { at: [-1.35, 0.95, 0], turn: [P / 2, 0, 0] }).box(0.5, 0.36, 0.1, "#FFF3C9", { at: [1.2, 0.4, 0.52], surface: "glow" }).box(0.9, 1.1, 0.5, "#333", { at: [1.15, -0.4, -0.1], dense: 3.5 });
  },
  console: (k, c) => {
    k.box(3.1, 1.9, 0.42, "#2B3142", { r: 0.12, surface: "gloss" }).box(2.7, 1.55, 0.05, "#8FE3FF", { at: [0, 0, 0.22], r: 0.02, surface: "glow", dense: 0.2 });
    for (const s of [-1, 1]) {
      k.add(new Kit().box(1, 2, 0.6, c, { r: 0.28 }).done(), c, { at: [s * 1.95, 0, 0], surface: "gloss", dense: 0.9 });
      k.disc(0.27, 0.26, "#1D2430", { at: [s * 1.95, s * 0.45, 0.4], dense: 4 });
    }
    k.box(0.5, 0.15, 0.12, "#1D2430", { at: [-1.95, 0.42, 0.34], r: 0.03, dense: 3 }).box(0.15, 0.5, 0.12, "#1D2430", { at: [-1.95, 0.42, 0.34], r: 0.03, dense: 3 });
    for (const [x, y, t] of [[0, 0.2, "#FFC83A"], [0.2, 0, "#E5484D"], [-0.2, 0, "#2FAE6B"], [0, -0.2, "#61C8FF"]] as const) k.disc(0.1, 0.12, t, { at: [1.95 + x, -0.4 + y, 0.34], dense: 4 });
    k.cut(outline([[-0.5, -0.45], [0, 0.4], [0.5, -0.45]]), 0.03, "#22406B", { at: [0, 0, 0.26], bevel: 0 }).box(1.5, 0.9, 0.12, "#333", { at: [-0.3, -0.1, -0.05], dense: 5 });
  },
  headphones: (k, c) => {
    k.ring(1.35, 0.2, c, { arc: P, at: [0, 0.05, 0], surface: "gloss", dense: 1 }).ring(1.22, 0.1, "#FFFFFF", { arc: P * 0.7, at: [0, 0.05, 0], turn: [0, 0, P * 0.15], dense: 0.5 }).ring(1.35, 0.045, "#999", { arc: P, at: [0, 0.05, 0], dense: 9, surface: "metal" });
    for (const s of [-1, 1]) {
      k.add(new Kit().rod(0.72, 0.5, c).done(), c, { at: [s * 1.38, -0.55, 0], turn: [0, 0, P / 2], size: [1, 1, 1], surface: "gloss", dense: 0.8 });
      k.ring(0.52, 0.2, "#262C3A", { at: [s * 1.02, -0.55, 0], turn: [0, P / 2, 0], surface: "matte" }).add(new Kit().rod(0.3, 0.14, "#FFD460").done(), "#FFD460", { at: [s * 1.68, -0.55, 0], turn: [0, 0, P / 2], dense: 5 });
    }
  },
  charger: (k, c) => {
    k.box(1.1, 1.1, 0.9, c, { at: [-0.7, 0.65, 0], r: 0.2, surface: "gloss", dense: 1.6 });
    for (const x of [-0.92, -0.48]) k.box(0.13, 0.5, 0.2, "#D9DEE8", { at: [x, 1.4, 0], r: 0.03, surface: "metal", dense: 6 });
    k.tube([[-0.7, 0.1, 0], [-0.6, -0.7, 0], [0.4, -1.1, 0.1], [1.1, -0.4, -0.1], [0.5, 0.35, 0.15], [-0.1, -0.35, 0.2], [0.7, -0.9, 0.25], [1.15, 0.2, 0.1], [0.75, 0.95, 0]], 0.09, c, { n: 60, dense: 3.4 });
    k.box(0.36, 0.55, 0.26, c, { at: [0.72, 1.15, 0], r: 0.06, dense: 2 }).box(0.24, 0.24, 0.14, "#D9DEE8", { at: [0.72, 1.5, 0], r: 0.02, surface: "metal", dense: 6 });
  },
  watch: (k, c) => {
    for (const s of [-1, 1]) {
      k.box(0.9, 1.35, 0.2, c, { at: [0, s * 1.2, -0.05], r: 0.09, dense: 0.8 });
      for (const y of [0.9, 1.25, 1.6]) k.box(0.3, 0.09, 0.05, "#10151F", { at: [0, s * y, 0.06], r: 0.02 });
    }
    k.box(1.5, 1.5, 0.5, "#D9DEE8", { r: 0.2, surface: "metal", dense: 1.4 }).box(1.2, 1.15, 0.06, "#0E1E12", { at: [0, 0, 0.26], r: 0.02 });
    for (const [x, o] of [[-0.4, "1"], [-0.12, "2"], [0.18, "0"], [0.44, "0"]] as const) {
      if (o !== "1") k.box(0.18, 0.05, 0.03, "#7CFFB2", { at: [x, 0.2, 0.3], r: 0.01, surface: "glow" }).box(0.18, 0.05, 0.03, "#7CFFB2", { at: [x, -0.2, 0.3], r: 0.01, surface: "glow" });
      k.box(0.05, 0.4, 0.03, "#7CFFB2", { at: [x + (o === "1" ? 0 : 0.08), 0, 0.3], r: 0.01, surface: "glow" });
      if (o === "0") k.box(0.05, 0.4, 0.03, "#7CFFB2", { at: [x - 0.08, 0, 0.3], r: 0.01, surface: "glow" });
    }
    k.disc(0.45, 0.14, "#333", { dense: 6 }).rod(0.12, 0.2, "#D9DEE8", { at: [0.82, 0, 0], turn: [0, 0, P / 2], surface: "metal" });
  },
  ramen: (k) => {
    k.spin([[0.02, -1.25], [0.82, -1.25], [0.9, -1.15], [1.2, 0.95], [1.32, 1.02], [1.32, 1.14], [0.02, 1.14]], "#E5484D", { dense: 0.16 }).spin([[1.02, -0.45], [1.16, 0.42], [1.05, 0.42]], "#FFF3D6");
    k.cut(outline([[-0.62, 0.36], [0.62, 0.36], [0.5, -0.35], [-0.5, -0.35]]), 0.08, "#FFFFFF", { at: [0, 0, 1.05], bevel: 0.02 }).tube([[-0.4, 0.1, 1.12], [-0.2, 0.22, 1.12], [0, 0.05, 1.12], [0.2, 0.22, 1.12], [0.4, 0.1, 1.12]], 0.05, "#FFB020").tube([[-0.36, -0.12, 1.12], [-0.16, 0, 1.12], [0.02, -0.15, 1.12], [0.2, 0, 1.12], [0.36, -0.12, 1.12]], 0.05, "#FFB020");
    k.disc(1.28, 0.06, "#FFE8C2", { at: [0, 1.17, 0], turn: [P / 2, 0, 0] }).box(0.4, 0.06, 0.5, "#FFE8C2", { at: [0, 1.17, 1.3], r: 0.02 });
    // 속의 꼬불꼬불한 면
    for (let i = 0; i < 4; i++) k.tube(Array.from({ length: 9 }, (_, j) => [-0.72 + j * 0.18, -0.75 + i * 0.36 + (j % 2 ? 0.14 : -0.14), 0] as V3), 0.09, "#FFC45A", { dense: 3 });
  },
  apple: (k, c) => {
    k.spin([[0.02, -0.72], [0.3, -0.86], [0.72, -0.62], [0.95, 0], [0.86, 0.58], [0.45, 0.82], [0.12, 0.66], [0.02, 0.5]], c, { surface: "gloss", dense: 0.75 });
    k.tube([[0, 0.5, 0], [0.03, 0.85, 0], [0.16, 1.08, 0]], 0.065, "#6B4226", { dense: 3 }).add(new Kit().ball(0.3, "#4CC26B").done(), "#4CC26B", { at: [0.42, 0.95, 0], turn: [0, 0, 0.4], size: [1.2, 0.5, 0.3] });
    k.ball(0.13, "#FFFFFF", { at: [-0.45, 0.4, 0.66], size: [1, 1.5, 0.5], dense: 0 }).add(new Kit().ball(0.12, "#5b2").done(), "#553322", { at: [-0.12, 0, 0], size: [0.7, 1.4, 0.7], dense: 5 }).add(new Kit().ball(0.12, "#5b2").done(), "#553322", { at: [0.14, -0.05, 0], size: [0.7, 1.4, 0.7], dense: 5 });
  },
  banana: (k) => {
    for (const [i, a] of [-0.34, 0, 0.34].entries()) {
      const r = 1.95 + i * 0.16;
      const arc = Array.from({ length: 9 }, (_, j) => { const t = -0.95 + j * 0.24; return [Math.sin(t) * r * 0.95 + 0.1, 1.35 - Math.cos(t) * r + a * 0.5, a * 0.9] as V3; });
      k.tube(arc, 0.36, i === 1 ? "#FFD83A" : "#FFC928", { dense: 0.75 }).ball(0.36, "#FFD83A", { at: arc[8], dense: 0.4 }).ball(0.2, "#7A5A22", { at: [arc[8][0] + 0.2, arc[8][1] + 0.18, arc[8][2]], dense: 2 }).ball(0.36, "#FFD83A", { at: arc[0], dense: 0.4 });
    }
    k.pill(0.24, 0.45, "#8A6A2A", { at: [-1.75, 0.62, 0], turn: [0, 0, 0.6], dense: 2 });
  },
  sandwich: (k) => {
    const tri = (s: number) => outline([[-1.25 * s, -1.1 * s], [1.25 * s, -1.1 * s], [0, 1.2 * s]]);
    k.cut(tri(1), 0.42, "#F0C27B", { at: [0, 0, -0.62], bevel: 0.14, surface: "matte", dense: 0.8 }).cut(tri(1), 0.42, "#F0C27B", { at: [0, 0, 0.62], bevel: 0.14, surface: "matte", dense: 0.8 }).cut(tri(0.82), 0.06, "#FFF0D2", { at: [0, -0.03, 0.84], bevel: 0.01, surface: "matte", dense: 0 });
    k.cut(tri(1.08), 0.12, "#5CC46A", { at: [0, 0, -0.32], bevel: 0.04 }).cut(tri(1), 0.3, "#FFD95C", { at: [0, 0, -0.08], bevel: 0.08, dense: 1.6 }).cut(tri(1.05), 0.14, "#FF7A6B", { at: [0, 0, 0.2], bevel: 0.05, dense: 1.6 }).cut(tri(1.02), 0.1, "#FFFFFF", { at: [0, 0, 0.35], bevel: 0.03 });
  },
  watermelon: (k) => {
    k.ball(2.25, "#2E9E55", { surface: "gloss", dense: 0.3 });
    for (let i = 0; i < 9; i++) k.add(new Kit().ring(2.26, 0.12, "#14653A", { arc: P }).done(), "#14653A", { turn: [0, (i / 9) * P * 2, P / 2], dense: 0.7 });
    k.tube([[0, 2.2, 0], [0.05, 2.55, 0], [0.4, 2.7, 0.1], [0.45, 2.45, 0.2]], 0.09, "#7DB04A", { dense: 3 });
    for (let i = 0; i < 16; i++) k.add(new Kit().ball(0.12, "#222").done(), "#222222", { at: [Math.cos(i * 2.4) * (0.4 + i * 0.075), Math.sin(i * 2.4) * (0.4 + i * 0.075), 0], size: [0.8, 1.4, 0.8], dense: 6 });
  },
  durian: (k) => {
    k.ball(1.35, "#A8A13A", { size: [1, 1.12, 0.95], surface: "matte", dense: 0.5 });
    const n = 64;
    for (let i = 0; i < n; i++) {
      const y = 1 - (2 * (i + 0.5)) / n;
      const r = Math.sqrt(1 - y * y);
      const t = i * 2.39996;
      const d: V3 = [Math.cos(t) * r, y, Math.sin(t) * r];
      const g = new Kit().rod(0.24, 0.62, "#C2B94A", { r2: 0.01, n: 5, at: [0, 0.25, 0] }).done();
      const yaw = Math.atan2(d[0], d[2]);
      g.rotateX(Math.acos(d[1]));
      g.rotateY(yaw);
      k.add(g, i % 3 ? "#BDB446" : "#8E8A30", { at: [d[0] * 1.3, d[1] * 1.45, d[2] * 1.22], surface: "matte", dense: 1.5 });
    }
    k.pill(0.2, 0.5, "#7A5A2A", { at: [0, 1.85, 0], dense: 3 });
    for (const x of [-0.42, 0.42]) k.add(new Kit().ball(0.5, "#FFE27A").done(), "#FFE27A", { at: [x, -0.05, 0], size: [0.75, 1.5, 0.8], dense: 1.4 });
  },
  chocolate: (k) => {
    k.box(2.6, 1.6, 0.26, "#5A3420", { r: 0.06, surface: "gloss", dense: 1.6 });
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) if (i < 3) k.box(0.52, 0.4, 0.16, "#7A4A2E", { at: [-0.95 + i * 0.62, -0.5 + j * 0.5, 0.18], r: 0.05, surface: "gloss", dense: 3 });
    k.box(1.1, 1.74, 0.42, "#966BFF", { at: [0.92, 0, 0.03], r: 0.05, dense: 0.4 }).box(0.24, 1.78, 0.44, "#FFD460", { at: [0.42, 0, 0.03], r: 0.03, surface: "metal", dense: 0.8 }).disc(0.28, 0.05, "#FFFFFF", { at: [1.02, 0, 0.27] });
  },
  cheese: (k) => {
    const wedge = outline([[-1.35, -0.95], [1.3, -0.95], [1.3, 0.2], [-1.35, 1.1]]);
    for (const [x, y, r] of [[-0.75, 0.2, 0.3], [0.35, -0.35, 0.36], [0.85, -0.05, 0.16], [-0.35, -0.5, 0.18], [-0.05, 0.25, 0.15]]) {
      wedge.holes.push(outline(Array.from({ length: 12 }, (_, i) => [x + Math.cos((i / 12) * P * 2) * r, y + Math.sin((i / 12) * P * 2) * r])));
    }
    k.cut(wedge, 1, "#FFC83A", { dense: 0.95, bevel: 0.06 }).cut(outline([[-1.3, -0.9], [1.25, -0.9], [1.25, 0.15], [-1.3, 1.05]]), 0.3, "#F0A92A", { bevel: 0, dense: 0.35 });
  },
  duck: (k) => {
    k.add(new Kit().ball(0.75, "#FFD23F").done(), "#FFD23F", { at: [-0.12, -0.38, 0], size: [1.12, 0.78, 0.9], surface: "gloss", dense: 0.7 });
    k.ball(0.52, "#FFD23F", { at: [0.28, 0.45, 0], surface: "gloss", dense: 0.8 }).add(new Kit().ball(0.3, "#FF8A2A").done(), "#FF8A2A", { at: [0.84, 0.38, 0], size: [1, 0.42, 0.9], dense: 2 });
    k.add(new Kit().rod(0.3, 0.55, "#FFD23F", { r2: 0.02 }).done(), "#FFD23F", { at: [-0.95, -0.05, 0], turn: [0, 0, 0.7], size: [1, 1, 0.7] });
    for (const s of [-1, 1]) k.ball(0.09, "#1A1D26", { at: [0.52, 0.6, s * 0.38], dense: 5 }).add(new Kit().ball(0.36, "#F7BE22").done(), "#F7BE22", { at: [-0.25, -0.3, s * 0.62], size: [1.2, 0.7, 0.35] });
  },
  fossil: (k) => {
    k.cut(outline([[-2.2, -1.2], [-1.4, -1.75], [0.6, -1.8], [2.1, -1.3], [2.35, 0.2], [1.6, 1.55], [-0.5, 1.8], [-2, 1.1]], true), 0.8, "#A08D78", { at: [0, 0, -0.3], bevel: 0.2, surface: "matte", dense: 0.2 });
    const bone = "#F4E9CF";
    k.cut(outline([[-1.7, 0.2], [-1.2, 1.05], [-0.2, 1.2], [0.7, 0.75], [1.8, 0.45], [2, 0], [1.6, -0.15], [0.2, -0.1], [-0.6, -0.35], [-1.4, -0.4]], true), 0.5, bone, { at: [0, 0, 0.3], bevel: 0.14, dense: 1.3 });
    k.cut(outline([[-1.35, -0.55], [-0.5, -0.6], [0.3, -0.45], [1.6, -0.55], [1.75, -0.8], [0.4, -0.95], [-0.9, -1.1]], true), 0.4, bone, { at: [0, 0, 0.3], bevel: 0.1, dense: 1.3 });
    for (let i = 0; i < 7; i++) k.add(new Kit().rod(0.09, 0.32, "#FFF", { r2: 0.01, n: 6 }).done(), "#FFFFFF", { at: [0.2 + i * 0.24, -0.24, 0.42], turn: [P, 0, 0], dense: 3 });
    k.disc(0.26, 0.1, "#4A3E33", { at: [-0.75, 0.55, 0.56], dense: 0 }).disc(0.13, 0.1, "#4A3E33", { at: [1.35, 0.32, 0.54], dense: 0 });
  },
  trophy: (k) => {
    const g = "#FFC93C";
    k.spin([[0.02, -0.35], [0.2, -0.3], [0.5, 0], [0.95, 0.6], [1.08, 1.5], [1.16, 1.6], [1.05, 1.66], [0.9, 1.5], [0.02, 1.35]], g, { surface: "metal", dense: 0.8 }).spin([[0.02, -1.1], [0.55, -1.1], [0.42, -0.95], [0.16, -0.75], [0.14, -0.35], [0.02, -0.3]], g, { surface: "metal", dense: 1.2 });
    for (const s of [-1, 1]) k.ring(0.52, 0.11, g, { at: [s * 1.15, 0.85, 0], arc: P * 1.25, turn: [0, 0, s > 0 ? -P * 0.62 : P * 0.37], surface: "metal", dense: 2 });
    k.box(1.6, 0.62, 1.3, "#3B2A20", { at: [0, -1.42, 0], r: 0.08, surface: "gloss", dense: 0.6 }).box(0.8, 0.3, 0.05, g, { at: [0, -1.42, 0.67], r: 0.02, surface: "metal" });
    k.cut(outline(Array.from({ length: 10 }, (_, i) => { const r = i % 2 ? 0.17 : 0.4; const t = P / 2 + (i / 10) * P * 2; return [Math.cos(t) * r, Math.sin(t) * r]; })), 0.12, "#FFF3C0", { at: [0, 0.95, 0.98], bevel: 0.03, surface: "metal", dense: 3 });
  },
  egg: (k) => {
    k.spin([[0.02, -1.6], [0.6, -1.45], [1.08, -0.85], [1.22, -0.1], [1, 0.8], [0.5, 1.45], [0.02, 1.65]], "#7FE3C4", { surface: "gloss", dense: 0.35 });
    for (const [x, y, r] of [[-0.45, 0.5, 0.26], [0.5, 0.15, 0.34], [-0.2, -0.65, 0.3], [0.45, -0.9, 0.18], [0.1, 1.05, 0.17], [-0.8, -0.2, 0.17]]) k.disc(r, 0.14, "#966BFF", { at: [x, y, Math.sqrt(Math.max(0.1, 1.38 - x * x - y * y * 0.55)) - 0.03], turn: [-y * 0.5, x * 0.7, 0], surface: "glow", dense: 0.7 });
    // 웅크린 새끼
    k.ball(0.42, "#5B4", { at: [0.12, 0.28, 0], dense: 2.4 }).tube([[0.1, 0, 0], [-0.4, -0.35, 0], [-0.25, -0.85, 0], [0.3, -0.8, 0], [0.42, -0.45, 0]], 0.2, "#5B4", { dense: 2.4 });
    for (const s of [-1, 1]) k.tube([[0.12 + s * 0.15, 0.6, 0], [0.12 + s * 0.3, 0.9, 0]], 0.05, "#5B4", { dense: 4 }).ball(0.09, "#5B4", { at: [0.12 + s * 0.3, 0.95, 0], dense: 4 });
  },
  crystal: (k) => {
    k.ball(1.2, "#A9C8FF", { at: [0, 0.45, 0], surface: "glass", dense: 0.38 });
    k.tube(Array.from({ length: 14 }, (_, i) => { const t = i * 0.75; const r = 0.75 * (1 - i / 16); return [Math.cos(t) * r, 0.05 + i * 0.07, Math.sin(t) * r] as V3; }), 0.1, "#E8D5FF", { surface: "glow", dense: 2.4, n: 50 }).ball(0.2, "#FFFFFF", { at: [-0.42, 0.95, 0.88], surface: "glow", dense: 0 });
    k.spin([[0.02, -1.6], [1.05, -1.6], [1.1, -1.45], [0.8, -1.2], [0.62, -0.95], [0.85, -0.65], [0.7, -0.6], [0.02, -0.75]], "#6B4AA8", { surface: "metal", dense: 0.9 });
    for (let i = 0; i < 6; i++) k.ball(0.11, "#FFD460", { at: [Math.cos((i / 6) * P * 2) * 0.95, -1.38, Math.sin((i / 6) * P * 2) * 0.95], surface: "metal", dense: 4 });
  },
  slime: (k) => {
    k.add(new Kit().spin([[0.02, 1.05], [0.6, 0.9], [1.05, 0.35], [1.35, -0.35], [1.75, -0.85], [1.55, -1.05], [0.02, -1.05]], "#6BE36B").done(), "#6BE36B", { size: [1, 1, 0.72], surface: "gloss", dense: 0.7 });
    for (const s of [-1, 1]) k.ball(0.26, "#FFFFFF", { at: [s * 0.36, 0.22, 0.62], dense: 0.4 }).ball(0.14, "#13331A", { at: [s * 0.36, 0.22, 0.82], dense: 5 });
    k.ring(0.2, 0.05, "#13331A", { arc: P, at: [0, -0.12, 0.88], turn: [0, 0, P], dense: 3 });
    for (const [x, y, r] of [[-0.8, -0.45, 0.17], [0.85, -0.55, 0.13], [0.6, -0.1, 0.09], [-0.4, -0.7, 0.11]]) k.ball(r, "#C6FFC0", { at: [x, y, 0.3], dense: 4 });
  },
  doll: (k) => {
    const skin = "#FFE0C2";
    k.ball(0.78, skin, { at: [0, 0.72, 0], dense: 0.6 }).ball(0.84, "#C2543A", { at: [0, 0.86, -0.12], size: [1.02, 0.95, 0.95], dense: 0.35, surface: "matte" });
    for (const s of [-1, 1]) k.ball(0.32, "#C2543A", { at: [s * 0.9, 0.85, 0], surface: "matte", dense: 1 }).disc(0.13, 0.08, "#1A1D26", { at: [s * 0.27, 0.7, 0.73], turn: [0, s * 0.3, 0], dense: 5 }).disc(0.12, 0.04, "#FF9AA8", { at: [s * 0.45, 0.48, 0.64], turn: [0, s * 0.55, 0], dense: 0 }).pill(0.17, 0.55, skin, { at: [s * 0.82, -0.45, 0], turn: [0, 0, s * 0.7], dense: 1.2 }).pill(0.18, 0.4, "#FFFFFF", { at: [s * 0.3, -1.45, 0], dense: 1.2 }).ball(0.22, "#2A2F3A", { at: [s * 0.3, -1.75, 0.08] });
    k.spin([[0.02, 0.1], [0.32, 0.05], [0.42, -0.4], [0.88, -1.2], [0.8, -1.28], [0.02, -1.2]], "#FF6F91", { surface: "matte", dense: 0.5 }).ring(0.16, 0.035, "#B2343F", { at: [0, 0.45, 0.75], arc: P, turn: [0, 0, P], dense: 2 });
    k.disc(0.24, 0.24, "#FFD460", { at: [0, -0.6, 0.5], dense: 5 }).box(0.55, 0.4, 0.3, "#333", { at: [0, -0.55, 0], dense: 5, ray: "electronic" });
  },
  relic: (k) => {
    k.spin([[0.02, -1.65], [0.55, -1.65], [0.5, -1.5], [0.9, -0.9], [1.12, -0.1], [0.95, 0.6], [0.45, 1.05], [0.42, 1.4], [0.65, 1.62], [0.5, 1.68], [0.3, 1.4], [0.3, 1.05], [0.8, 0.5], [0.95, -0.1], [0.7, -0.9], [0.02, -1.4]], "#D98E4A", { surface: "matte", dense: 1.1 });
    for (const y of [0.72, -1.12]) k.ring(y > 0 ? 0.86 : 0.82, 0.07, "#FFD460", { at: [0, y, 0], turn: [P / 2, 0, 0], surface: "metal", dense: 2.4 });
    for (const s of [-1, 1]) k.tube([[s * 0.42, 1.3, 0], [s * 1.1, 1.25, 0], [s * 1.25, 0.75, 0], [s * 0.92, 0.45, 0]], 0.11, "#D98E4A", { dense: 1.8 });
    k.ball(0.32, "#4A2A1A", { at: [0, 0.12, 0.98], size: [1, 1.05, 0.4], dense: 0.3 });
    for (let i = 0; i < 5; i++) k.tube([[-0.24 + i * 0.12, -0.1, 1.06], [-0.4 + i * 0.2, -0.38, 1.08], [-0.34 + i * 0.18, -0.6, 1]], 0.05, "#4A2A1A", { dense: 0.3 });
  },
  lockbox: (k) => {
    k.box(3.4, 3.2, 1.8, "#6D7687", { r: 0.18, surface: "metal", dense: 1.25 });
    for (const x of [-1.25, 1.25]) k.box(0.36, 3.3, 1.9, "#434B5A", { at: [x, 0, 0], r: 0.08, surface: "metal", dense: 0.5 });
    k.box(0.95, 0.85, 0.3, "#FFD460", { at: [0, -0.2, 0.95], r: 0.1, surface: "metal", dense: 1 }).ring(0.3, 0.09, "#D9DEE8", { at: [0, 0.35, 0.95], arc: P, surface: "metal", dense: 2 }).disc(0.12, 0.08, "#2A2F3A", { at: [0, -0.12, 1.12] }).box(0.09, 0.3, 0.08, "#2A2F3A", { at: [0, -0.32, 1.12], r: 0.02 });
  },
  minicase: (k) => {
    k.box(4.2, 2.9, 1.7, "#F28B6B", { at: [0, -0.2, 0], r: 0.35, surface: "gloss", dense: 1.1 });
    for (const x of [-1.3, -0.43, 0.43, 1.3]) k.box(0.14, 2.7, 1.8, "#D96F50", { at: [x, -0.2, 0], r: 0.06, dense: 0.4 });
    k.ring(0.5, 0.12, "#2A2F3A", { at: [0, 1.25, 0], arc: P, dense: 2.5 }).box(4.24, 0.1, 1.74, "#FFFFFF", { at: [0, 0.35, 0], r: 0.03 });
    for (const x of [-1.6, 1.6]) k.disc(0.24, 0.3, "#2A2F3A", { at: [x, -1.75, 0], turn: [0, P / 2, 0], dense: 3 });
  },
};
const cache = new Map<string, BufferGeometry>();
/** 같은 물건과 색은 한 번만 만든다. */
export function itemGeometry(id: ItemId, color: Color | null) {
  const key = `${id}/${color}`;
  let g = cache.get(key);
  if (!g) {
    const kit = new Kit(itemOf(id).material);
    BUILD[id](kit, color ? TINT[color] : "#CCCCCC");
    cache.set(key, (g = kit.done()));
  }
  return g;
}
export function forgetItems() {
  for (const g of cache.values()) g.dispose();
  cache.clear();
}
