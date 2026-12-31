import * as THREE from "three";
import { ROOM, type Bag, type Shell, type Size, type Style } from "@/engines/airport/baggage";
import { Kit, mesh, outline } from "./kit";

export const SHELL: Record<Shell, { main: string; dark: string; trim: string }> = {
  navy: { main: "#2C4F86", dark: "#1C3560", trim: "#FFD460" },
  coral: { main: "#F2796B", dark: "#CC5548", trim: "#FFF0E0" },
  mint: { main: "#5CC9A7", dark: "#35987A", trim: "#FFFFFF" },
  lemon: { main: "#FFCB45", dark: "#D99F1E", trim: "#3A4356" },
  lilac: { main: "#A98BEB", dark: "#7E5FC4", trim: "#FFFFFF" },
  sky: { main: "#6FB9F2", dark: "#4189C6", trim: "#FFFFFF" },
  ink: { main: "#3B4354", dark: "#232936", trim: "#61F5E3" },
  cream: { main: "#EFE3CB", dark: "#B98F5E", trim: "#8A5A34" },
};
const P = Math.PI;
/** 가방의 바깥 크기. 안쪽 칸에 테두리를 더한다. */
export const shellSize = (size: Size) => ({ w: ROOM[size].w + 1.5, h: ROOM[size].h + 1.5, d: 5 });
const cache = new Map<string, THREE.BufferGeometry>();
const once = (key: string, make: () => THREE.BufferGeometry) => {
  let g = cache.get(key);
  if (!g) cache.set(key, (g = make()));
  return g;
};
export function forgetBags() {
  for (const g of cache.values()) g.dispose();
  cache.clear();
}
function hardware(k: Kit, w: number, h: number, d: number, style: Style, c: (typeof SHELL)[Shell]) {
  for (const x of [-w * 0.36, w * 0.36]) for (const z of [-d * 0.3, d * 0.3]) k.disc(0.62, 0.5, "#232936", { at: [x, -h / 2 - 0.45, z], turn: [0, P / 2, 0], dense: 1.4 }).box(0.9, 0.5, 0.9, c.dark, { at: [x, -h / 2, z], r: 0.15 });
  k.tube([[-1.5, h / 2, 0], [-1.35, h / 2 + 0.75, 0], [1.35, h / 2 + 0.75, 0], [1.5, h / 2, 0]], 0.28, style === "trunk" ? "#8A5A34" : "#232936", { dense: 1.4 });
}
/** 닫힌 가방. 벨트 위에 선 모습이다. */
export function closedBag({ size, shell, style }: Pick<Bag, "size" | "shell" | "style">) {
  return once(`c/${size}/${shell}/${style}`, () => {
    const { w, h, d } = shellSize(size);
    const c = SHELL[shell];
    const k = new Kit();
    if (style === "hard") {
      k.box(w, h, d, c.main, { r: 1.1, surface: "gloss" }).box(w + 0.1, h + 0.1, 0.3, c.dark, { r: 0.14 });
      const n = Math.round(w / 1.7);
      for (let i = 0; i < n; i++) k.box(0.42, h - 1.7, d + 0.3, c.main, { at: [((i + 0.5) / n - 0.5) * (w - 1.2), 0, 0], r: 0.18, surface: "gloss" });
      for (const x of [-1, 1]) for (const y of [-1, 1]) k.box(1.5, 1.5, d + 0.36, c.dark, { at: [x * (w / 2 - 0.75), y * (h / 2 - 0.75), 0], r: 0.55 });
    } else if (style === "soft") {
      k.box(w, h, d, c.main, { r: 0.7, surface: "matte" }).box(w * 0.8, h * 0.42, d + 0.7, c.dark, { at: [0, -h * 0.16, 0], r: 0.35, surface: "matte" }).box(w * 0.7, h * 0.18, d + 0.5, c.main, { at: [0, h * 0.27, 0], r: 0.25, surface: "matte" });
      k.box(w * 0.72, 0.14, d + 0.85, c.trim, { at: [0, h * 0.02, 0], r: 0.05, surface: "metal" }).box(w + 0.06, h + 0.06, 0.22, c.trim, { r: 0.1 });
      k.box(0.3, 0.8, 0.2, c.trim, { at: [w * 0.3, -h * 0.02, d / 2 + 0.5], r: 0.05, surface: "metal" });
    } else {
      k.box(w, h, d, c.main, { r: 0.35, surface: "soft" });
      for (const x of [-w * 0.28, w * 0.28]) k.box(1, h + 0.16, d + 0.24, "#8A5A34", { at: [x, 0, 0], r: 0.12 }).box(0.8, 1.1, 0.3, "#FFD460", { at: [x, h * 0.18, d / 2 + 0.16], r: 0.1, surface: "metal" });
      for (const x of [-1, 1]) for (const y of [-1, 1]) k.box(1.3, 1.3, d + 0.2, "#8A5A34", { at: [x * (w / 2 - 0.6), y * (h / 2 - 0.6), 0], r: 0.25 });
      k.box(w + 0.1, 0.24, d + 0.1, c.dark, { at: [0, h * 0.1, 0], r: 0.06 });
    }
    hardware(k, w, h, d, style, c);
    // 여행 스티커
    k.disc(0.95, 0.06, "#FFFFFF", { at: [w * 0.22, h * 0.26, d / 2 + (style === "hard" ? 0.17 : style === "soft" ? 0.28 : 0.03)], turn: [0, 0, 0.3] });
    k.cut(outline([[-0.55, -0.25], [0, 0.6], [0.55, -0.25], [0, -0.05]]), 0.05, "#326BEE", { at: [w * 0.22, h * 0.26, d / 2 + (style === "hard" ? 0.22 : style === "soft" ? 0.33 : 0.08)], turn: [0, 0, -0.5], bevel: 0 });
    return k.done();
  });
}
/** 열린 가방의 바닥과 뚜껑. 뚜껑은 위쪽 변을 축으로 돈다. */
export function openBag({ size, shell, style }: Pick<Bag, "size" | "shell" | "style">) {
  const { w, h } = shellSize(size);
  const c = SHELL[shell];
  const tray = (depth: number, lining: string, lid: boolean) => {
    const k = new Kit();
    const wall = outline([[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]]);
    wall.holes.push(outline([[-w / 2 + 0.6, -h / 2 + 0.6], [w / 2 - 0.6, -h / 2 + 0.6], [w / 2 - 0.6, h / 2 - 0.6], [-w / 2 + 0.6, h / 2 - 0.6]]));
    k.cut(wall, depth, c.main, { at: [0, 0, depth / 2], bevel: 0.2, surface: style === "hard" ? "gloss" : "matte" });
    k.box(w - 0.2, h - 0.2, 0.4, c.dark, { at: [0, 0, 0], r: 0.18 }).box(w - 1, h - 1, 0.2, lining, { at: [0, 0, 0.3], r: 0.08, surface: "matte" });
    for (let i = 0; i < 6; i++) k.box(0.05, h - 1.4, 0.05, "#FFFFFF", { at: [((i + 0.5) / 6 - 0.5) * (w - 1.4), 0, 0.42], r: 0.02 });
    if (lid) k.box(w * 0.7, h * 0.34, 0.2, "#D9C7A6", { at: [0, -h * 0.16, 0.5], r: 0.09, surface: "matte" }).tube([[-w * 0.34, h * 0.03, 0.65], [0, -h * 0.01, 0.7], [w * 0.34, h * 0.03, 0.65]], 0.09, "#FFFFFF");
    const edge = outline([[-w / 2 - 0.05, -h / 2 - 0.05], [w / 2 + 0.05, -h / 2 - 0.05], [w / 2 + 0.05, h / 2 + 0.05], [-w / 2 - 0.05, h / 2 + 0.05]]);
    edge.holes.push(outline([[-w / 2 + 0.35, -h / 2 + 0.35], [w / 2 - 0.35, -h / 2 + 0.35], [w / 2 - 0.35, h / 2 - 0.35], [-w / 2 + 0.35, h / 2 - 0.35]]));
    k.cut(edge, 0.2, c.trim, { at: [0, 0, depth + 0.02], bevel: 0.03 });
    return k.done();
  };
  const base = mesh(once(`b/${size}/${shell}/${style}`, () => {
    const g = tray(1.9, "#EADBC0", false);
    return g;
  }));
  const lid = new THREE.Group();
  const top = mesh(once(`l/${size}/${shell}/${style}`, () => tray(1.3, "#EADBC0", true)));
  top.position.y = h / 2;
  lid.add(top);
  lid.position.y = h / 2;
  return { base, lid, w, h };
}
/** 스캐너에 비친 가방의 뼈대. 물건을 가리지 않게 아주 옅다. */
export function rayBag(size: Size) {
  return once(`r/${size}`, () => {
    const { w, h } = shellSize(size);
    const k = new Kit("unknown");
    const wall = outline([[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]]);
    wall.holes.push(outline([[-w / 2 + 0.35, -h / 2 + 0.35], [w / 2 - 0.35, -h / 2 + 0.35], [w / 2 - 0.35, h / 2 - 0.35], [-w / 2 + 0.35, h / 2 - 0.35]]));
    k.cut(wall, 1, "#888", { bevel: 0.15, dense: 0.24 }).box(w - 0.5, h - 0.5, 0.2, "#888", { dense: 0.18, r: 0.05 });
    for (const x of [-w * 0.18, w * 0.18]) k.box(0.2, h - 0.8, 0.2, "#888", { at: [x, 0, 0], dense: 0.5 });
    for (const x of [-w * 0.36, w * 0.36]) k.disc(0.6, 0.6, "#888", { at: [x, -h / 2 - 0.4, 0], turn: [0, P / 2, 0], dense: 0.8 }).disc(0.18, 1.2, "#888", { at: [x, -h / 2 - 0.4, 0], turn: [0, P / 2, 0], dense: 2 });
    k.tube([[-1.5, h / 2, 0], [-1.35, h / 2 + 0.75, 0], [1.35, h / 2 + 0.75, 0], [1.5, h / 2, 0]], 0.2, "#888", { dense: 1.4 });
    return k.done();
  });
}
