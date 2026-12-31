import * as THREE from "three";
import { createRandom } from "@/engines/random";

/** 액자에 거는 그림의 수. 모두 이 파일이 직접 그린다. */
export const FRAMES = 8;
const SIZE = 256;
type Ink = CanvasRenderingContext2D;
const INK = [
  // 달과 바다
  (g: Ink, r: () => number) => {
    wash(g, "#1C2C5E", "#6E8BC9");
    disc(g, 176, 74, 34, "#F9EEC9");
    for (let i = 0; i < 26; i++) {
      g.fillStyle = `hsla(${215 + r() * 20} 60% ${28 + i * 1.6}% / .75)`;
      hill(g, 130 + i * 5, 6 + r() * 7, r() * 9);
    }
    for (let i = 0; i < 22; i++) stroke(g, 176 + (r() - 0.5) * (14 + i * 3), 134 + i * 5, 8 + r() * 22, "#FBEFC4", 0.55);
  },
  // 황금 나무
  (g: Ink, r: () => number) => {
    wash(g, "#F0DDB0", "#B8763A");
    g.strokeStyle = "#3A2230";
    branch(g, 128, 250, -Math.PI / 2, 58, 9, r);
    for (let i = 0; i < 150; i++) disc(g, 128 + (r() - 0.5) * 170, 92 + (r() - 0.5) * 130, 3 + r() * 7, ["#E9A63B", "#F6CF6B", "#C9562F"][Math.floor(r() * 3)], 0.8);
  },
  // 시간의 고리
  (g: Ink, r: () => number) => {
    wash(g, "#2B1D4F", "#59308A");
    for (let i = 9; i > 0; i--) {
      g.strokeStyle = i % 2 ? "#F3C66A" : "#61F5E3";
      g.globalAlpha = 0.75;
      g.lineWidth = 2 + r() * 5;
      g.beginPath();
      g.arc(128, 128, i * 12, r() * 6, 4 + r() * 6);
      g.stroke();
    }
    g.globalAlpha = 1;
    disc(g, 128, 128, 9, "#F5F0E6");
  },
  // 지붕과 밤
  (g: Ink, r: () => number) => {
    wash(g, "#22315E", "#E08A63");
    for (let row = 0; row < 3; row++)
      for (let i = 0; i < 9; i++) {
        const [x, y, h] = [i * 32 - 16 + row * 12, 150 + row * 32, 40 + r() * 50];
        g.fillStyle = ["#5B4A7D", "#443766", "#2C2549"][row];
        g.fillRect(x, y - h * 0.5, 30, 200);
        g.beginPath();
        g.moveTo(x - 4, y - h * 0.5);
        g.lineTo(x + 15, y - h * 0.5 - 24);
        g.lineTo(x + 34, y - h * 0.5);
        g.fill();
        if (r() < 0.6) {
          g.fillStyle = "#FFD98A";
          g.fillRect(x + 10, y - h * 0.5 + 12, 8, 11);
        }
      }
  },
  // 조각난 얼굴
  (g: Ink, r: () => number) => {
    wash(g, "#E9DCC8", "#C99A86");
    for (let i = 0; i < 17; i++) {
      g.fillStyle = ["#2F4B8F", "#C23B4E", "#F0B64B", "#1D1B33", "#7FB5A8"][i % 5];
      g.globalAlpha = 0.86;
      g.beginPath();
      const [x, y] = [70 + r() * 116, 50 + r() * 156];
      for (let k = 0; k < 4; k++) g.lineTo(x + (r() - 0.5) * 100, y + (r() - 0.5) * 100);
      g.fill();
    }
    g.globalAlpha = 1;
    disc(g, 98, 108, 16, "#F5F0E6");
    disc(g, 101, 110, 7, "#14142A");
    disc(g, 160, 100, 12, "#F5F0E6");
    disc(g, 160, 102, 5, "#14142A");
  },
  // 산길
  (g: Ink, r: () => number) => {
    wash(g, "#F2CFA0", "#7C5A8E");
    disc(g, 90, 78, 26, "#F7F0D8");
    for (let i = 0; i < 6; i++) {
      g.fillStyle = `hsl(${258 - i * 8} ${28 + i * 5}% ${56 - i * 8}%)`;
      g.beginPath();
      g.moveTo(0, 256);
      let y = 110 + i * 22;
      for (let x = 0; x <= 256; x += 16) g.lineTo(x, (y += (r() - 0.5) * 26));
      g.lineTo(256, 256);
      g.fill();
    }
  },
  // 정물
  (g: Ink, r: () => number) => {
    wash(g, "#3B2430", "#7A4A3C");
    g.fillStyle = "#C79A5B";
    g.fillRect(0, 186, 256, 70);
    for (const [x, y, s, c] of [[92, 170, 30, "#C73D3D"], [138, 178, 24, "#E9A63B"], [168, 164, 32, "#7FA34E"]] as const) {
      disc(g, x, y, s, c);
      disc(g, x - s * 0.3, y - s * 0.35, s * 0.24, "#fff", 0.35);
    }
    g.fillStyle = "#4C7FB5";
    g.beginPath();
    g.ellipse(56, 140, 24, 50, 0, 0, 7);
    g.fill();
    for (let i = 0; i < 9; i++) disc(g, 56 + (r() - 0.5) * 60, 66 + (r() - 0.5) * 46, 9, "#EBD3DE", 0.9);
  },
  // 별 지도
  (g: Ink, r: () => number) => {
    wash(g, "#0F1C3F", "#24487C");
    let last: [number, number] | null = null;
    for (let i = 0; i < 80; i++) disc(g, r() * 256, r() * 256, r() * 1.8, "#CADCFF", 0.8);
    for (let i = 0; i < 9; i++) {
      const at: [number, number] = [30 + r() * 196, 30 + r() * 196];
      if (last) {
        g.strokeStyle = "#F3C66A";
        g.lineWidth = 1.6;
        g.beginPath();
        g.moveTo(...last);
        g.lineTo(...at);
        g.stroke();
      }
      disc(g, ...at, 5, "#F3C66A");
      last = at;
    }
  },
];
function wash(g: Ink, a: string, b: string) {
  const f = g.createLinearGradient(0, 0, 0, SIZE);
  f.addColorStop(0, a);
  f.addColorStop(1, b);
  g.fillStyle = f;
  g.fillRect(0, 0, SIZE, SIZE);
}
function disc(g: Ink, x: number, y: number, r: number, c: string, a = 1) {
  g.globalAlpha = a;
  g.fillStyle = c;
  g.beginPath();
  g.arc(x, y, r, 0, 7);
  g.fill();
  g.globalAlpha = 1;
}
function stroke(g: Ink, x: number, y: number, w: number, c: string, a: number) {
  g.globalAlpha = a;
  g.fillStyle = c;
  g.fillRect(x - w / 2, y, w, 2.4);
  g.globalAlpha = 1;
}
function hill(g: Ink, y: number, a: number, p: number) {
  g.beginPath();
  g.moveTo(0, SIZE);
  for (let x = 0; x <= SIZE; x += 8) g.lineTo(x, y + Math.sin(x * 0.05 + p) * a);
  g.lineTo(SIZE, SIZE);
  g.fill();
}
function branch(g: Ink, x: number, y: number, a: number, l: number, w: number, r: () => number) {
  if (l < 8) return;
  const [nx, ny] = [x + Math.cos(a) * l, y + Math.sin(a) * l];
  g.lineWidth = w;
  g.beginPath();
  g.moveTo(x, y);
  g.lineTo(nx, ny);
  g.stroke();
  for (const s of [-1, 1]) branch(g, nx, ny, a + s * (0.35 + r() * 0.35), l * (0.68 + r() * 0.12), w * 0.66, r);
}
/** 그림 여덟 점을 한 장에 모아 한 번에 그린다. */
export function atlas(list: readonly { at: [number, number, number]; turn: number; w: number; h: number; n: number }[], seed: number) {
  const c = document.createElement("canvas");
  c.width = SIZE * 4;
  c.height = SIZE * 2;
  const g = c.getContext("2d")!;
  INK.forEach((draw, i) => {
    g.save();
    g.translate((i % 4) * SIZE, Math.floor(i / 4) * SIZE);
    g.beginPath();
    g.rect(0, 0, SIZE, SIZE);
    g.clip();
    draw(g, createRandom(seed + i * 13));
    g.restore();
  });
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const pos: number[] = [];
  const uv: number[] = [];
  for (const { at, turn, w, h, n } of list) {
    const [u, v] = [(n % 4) / 4, 1 - (Math.floor(n / 4) + 1) / 2];
    const p = (sx: number, sy: number) => [at[0] + (turn ? 0 : sx * w), at[1] + sy * h, at[2] - (turn ? sx * w : 0)];
    for (const [sx, sy] of [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]]) {
      pos.push(...p(sx, sy));
      uv.push(u + (sx + 0.5) * 0.25, v + (sy + 0.5) * 0.5);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geometry.computeVertexNormals();
  return new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ map, roughness: 0.6, emissiveMap: map, emissive: "#ffffff", emissiveIntensity: 0.34 }));
}
