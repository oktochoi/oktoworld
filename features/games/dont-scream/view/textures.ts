import * as THREE from "three";
import { createRandom } from "@/engines/random";

/** 벽과 바닥의 그림을 계산으로 만든다. 내려받는 그림은 하나도 없다. */
export interface Skin {
  map: THREE.DataTexture;
  normal: THREE.DataTexture;
  rough: THREE.DataTexture;
}
const N = 256;
/** 이음새 없이 되풀이되는 잡음 한 장. 배율과 자리를 바꿔 여러 번 겹쳐 쓴다. */
function field(seed: number) {
  const random = createRandom(seed);
  const out = new Float32Array(N * N);
  for (let cells = 4, power = 0.5; cells <= 64; cells *= 2, power *= 0.5) {
    const grid = Float32Array.from({ length: cells * cells }, () => random());
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++) {
        const [u, v] = [(x / N) * cells, (y / N) * cells];
        const [i, j] = [Math.floor(u), Math.floor(v)];
        const [a, b] = [u - i, v - j].map((t) => t * t * (3 - 2 * t));
        const at = (p: number, q: number) => grid[(q % cells) * cells + (p % cells)];
        out[y * N + x] += power * ((at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b);
      }
  }
  return out;
}
const smooth = (a: number, b: number, v: number) => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
type Paint = (u: number, v: number, noise: (x: number, y: number) => number, fine: (x: number, y: number) => number) => [number, number, number, number, number];

export function createSkins(small: boolean, anisotropy: number) {
  const [low, high] = [field(11), field(29)];
  const sample = (f: Float32Array) => (x: number, y: number) => {
    const [u, v] = [(((x % 1) + 1) % 1) * N, (((y % 1) + 1) % 1) * N];
    const [i, j] = [Math.floor(u), Math.floor(v)];
    const [a, b] = [u - i, v - j];
    const [i1, j1] = [(i + 1) % N, (j + 1) % N];
    return (f[(j % N) * N + (i % N)] * (1 - a) + f[(j % N) * N + i1] * a) * (1 - b) + (f[j1 * N + (i % N)] * (1 - a) + f[j1 * N + i1] * a) * b;
  };
  const [noise, fine] = [sample(low), sample(high)];
  const texture = (data: Uint8Array<ArrayBuffer>, size: number, color: boolean) => {
    const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = anisotropy;
    if (color) t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true;
    return t;
  };
  /** paint는 색(0~1 sRGB 셋), 높이, 거칠기를 준다. */
  const make = (size: number, depth: number, paint: Paint): Skin => {
    const map = new Uint8Array(size * size * 4);
    const rough = new Uint8Array(size * size * 4);
    const normal = new Uint8Array(size * size * 4);
    const tall = new Float32Array(size * size);
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        const i = y * size + x;
        const [r, g, b, h, k] = paint(x / size, y / size, noise, fine);
        map.set([r * 255, g * 255, b * 255, 255], i * 4);
        rough.set([0, Math.max(0, Math.min(255, k * 255)), 0, 255], i * 4);
        tall[i] = h;
      }
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        const at = (p: number, q: number) => tall[((q + size) % size) * size + ((p + size) % size)];
        const dx = (at(x - 1, y) - at(x + 1, y)) * depth;
        const dy = (at(x, y - 1) - at(x, y + 1)) * depth;
        const l = 1 / Math.hypot(dx, dy, 1);
        normal.set([(dx * l * 0.5 + 0.5) * 255, (dy * l * 0.5 + 0.5) * 255, (l * 0.5 + 0.5) * 255, 255], (y * size + x) * 4);
      }
    return { map: texture(map, size, true), rough: texture(rough, size, false), normal: texture(normal, size, false) };
  };
  const big = small ? 512 : 1024;
  // 벽 한 장은 가로 4칸, 세로 3.4칸. 아래쪽은 칠이 다르다.
  const wall = make(big, 7, (u, v, n, f) => {
    const y = v * 3.4;
    const grain = f(u * 5, v * 5);
    const blot = n(u, v);
    const speck = f(u * 13 + 0.3, v * 13);
    const lower = 1 - smooth(1.13, 1.15, y + (blot - 0.5) * 0.02);
    const band = smooth(1.15, 1.16, y) * (1 - smooth(1.21, 1.22, y));
    // 칠이 벗겨진 자리. 띠 둘레와 바닥 가까이에 몰린다.
    const wear = n(u * 2 + 0.37, v * 2) * 0.5 + f(u * 5, v * 5) * 0.34 + f(u * 17, v * 17) * 0.2 + 0.09 * (1 - smooth(0.02, 0.5, y)) + 0.05 * band;
    const chip = smooth(0.625, 0.66, wear);
    const drip = smooth(0.56, 0.76, n(u * 3, v * 0.13 + 0.6)) * smooth(0.9, 3.2, y);
    const mold = smooth(0.5, 0.74, n(u + 0.6, v + 0.2)) * (0.45 + 0.55 * smooth(2.2, 3.4, y));
    const dirt = 1 - smooth(0, 0.42, y + (grain - 0.5) * 0.25);
    const seam = Math.min(Math.abs(((u * 2 + 0.02) % 1) - 0.02) * 2, 1);
    const joint = 1 - smooth(0.002, 0.006, seam);
    let [r, g, b] = [mix(0.62, 0.3, lower), mix(0.645, 0.41, lower), mix(0.61, 0.375, lower)];
    [r, g, b] = [mix(r, 0.71, band), mix(g, 0.6, band), mix(b, 0.36, band)];
    const tone = 0.88 + (grain - 0.5) * 0.18 + (blot - 0.5) * 0.3;
    [r, g, b] = [r * tone, g * tone, b * tone];
    const stone = 0.5 + (speck - 0.5) * 0.35;
    [r, g, b] = [mix(r, stone, chip), mix(g, stone * 0.98, chip), mix(b, stone * 0.93, chip)];
    [r, g, b] = [mix(r, 0.3, drip * 0.62), mix(g, 0.23, drip * 0.62), mix(b, 0.15, drip * 0.62)];
    const shade = (1 - mold * 0.5) * (1 - dirt * 0.55) * (1 - joint * 0.7);
    const height = (1 - chip) * 0.5 + grain * 0.12 + speck * chip * 0.35 + band * 0.05 - joint * 0.8;
    return [r * shade, g * shade, b * shade, height, 0.62 + chip * 0.3 + mold * 0.12 - drip * 0.22 - lower * 0.1];
  });
  // 바닥 한 장은 4칸 사방. 반 칸짜리 타일이고 군데군데 젖었다.
  const tiles = createRandom(5);
  const shades = Array.from({ length: 64 }, () => tiles());
  const floor = make(big, 6, (u, v, n, f) => {
    const [a, b] = [u * 8, v * 8];
    const [i, j] = [Math.floor(a), Math.floor(b)];
    const s = shades[(j % 8) * 8 + (i % 8)];
    const edge = Math.min(a - i, 1 - a + i, b - j, 1 - b + j);
    const gap = 1 - smooth(0.012, 0.03, edge + (f(u * 9, v * 9) - 0.5) * 0.02);
    const grain = f(u * 7, v * 7);
    const wear = n(u * 2, v * 2 + 0.4);
    const broken = smooth(0.6, 0.62, n(u * 3 + s, v * 3) * 0.6 + s * 0.42);
    const wet = smooth(0.545, 0.62, n(u + 0.15, v + 0.55));
    const crack = (1 - smooth(0.003, 0.012, Math.abs(f(u * 1.0 + 0.7, v * 1.0 + 0.1) * 0.7 + f(u * 5, v * 5) * 0.12 - 0.4))) * smooth(0.5, 0.62, n(u * 2 + 0.3, v * 2 + 0.8));
    const base = 0.42 + (s - 0.5) * 0.11 + (grain - 0.5) * 0.16 - smooth(0.4, 0.8, wear) * 0.17;
    const [r, g, bl] = broken > 0.5 ? [0.31, 0.3, 0.27] : [base * 0.95, base, base * 0.95];
    const shade = (1 - gap * 0.62) * (1 - wet * 0.45) * (1 - crack * 0.5);
    return [r * shade, g * shade, bl * shade, (0.5 + (s - 0.5) * 0.12 - broken * 0.3 + grain * 0.1) * (1 - wet * 0.75) - gap * 0.4 * (1 - wet) - crack * 0.3, mix(0.6 + grain * 0.35, 0.1, wet)];
  });
  const ceiling = make(small ? 256 : 512, 5, (u, v, n, f) => {
    const board = Math.abs(((v * 6) % 1) - 0.5) * 2;
    const line = 1 - smooth(0.0, 0.06, 1 - board);
    const grain = f(u * 1.5, v * 7);
    const stain = smooth(0.48, 0.72, n(u * 1.5, v * 1.5));
    const hole = 1 - smooth(0.02, 0.035, Math.hypot(((u * 2) % 1) - 0.5, (((v * 3) % 1) - 0.5) * 0.66));
    const c = (0.4 + (grain - 0.5) * 0.2) * (1 - line * 0.35) * (1 - hole * 0.6);
    return [mix(c, c * 0.62, stain), mix(c * 1.01, c * 0.54, stain), mix(c * 0.98, c * 0.42, stain), 0.5 + grain * 0.2 - line * 0.3 - hole * 0.5, 0.92];
  });
  // 쇠. 밝게 만들어 두고 꼭짓점의 색을 곱해 칠한다. 한 장이 2칸.
  const metal = make(small ? 256 : 512, 4, (u, v, n, f) => {
    const grain = f(u * 6, v * 6);
    const rub = n(u * 2, v * 2) * 0.6 + f(u * 3, v * 3) * 0.45;
    const rust = smooth(0.61, 0.69, rub);
    const scratch = smooth(0.7, 0.73, f(u * 1.2 + v * 3, v * 0.35 + u * 0.2)) * 0.5;
    const tone = 0.86 + (grain - 0.5) * 0.14 - smooth(0.4, 0.7, n(u + 0.3, v)) * 0.17;
    const r = mix(tone + scratch * 0.1, 0.55 + grain * 0.12, rust);
    return [Math.min(1, r), mix(tone + scratch * 0.1, 0.34 + grain * 0.1, rust), mix(tone + scratch * 0.1, 0.22, rust), 0.5 - rust * 0.25 + grain * 0.12 * (1 + rust * 2) - scratch * 0.1, 0.44 + rust * 0.45 + (grain - 0.5) * 0.2 - scratch * 0.12];
  });
  // 살갗. 가는 주름과 핏줄.
  const flesh = make(small ? 256 : 512, 9, (u, v, n, f) => {
    const vein = 1 - smooth(0.0, 0.035, Math.abs(n(u * 2, v * 2) - 0.5));
    const thin = 1 - smooth(0.0, 0.05, Math.abs(f(u * 2, v * 2) - 0.5));
    const fold = Math.abs(Math.sin((v * 34 + n(u * 2, v) * 9) * Math.PI));
    const blot = n(u + 0.4, v * 1.3);
    const t = 0.72 + (blot - 0.5) * 0.36 + (f(u * 8, v * 8) - 0.5) * 0.12;
    return [t * (1 - vein * 0.2), t * (0.88 - vein * 0.28 - thin * 0.05), t * (0.82 - vein * 0.17 - thin * 0.02), fold * 0.3 + thin * 0.2 + vein * 0.35 + f(u * 9, v * 9) * 0.2, 0.36 + blot * 0.32];
  });
  const skins = { wall, floor, ceiling, metal, flesh };
  return { ...skins, dispose: () => Object.values(skins).forEach((s) => [s.map, s.normal, s.rough].forEach((t) => t.dispose())) };
}
export type Skins = ReturnType<typeof createSkins>;

/** 표지와 종이. 한 장에 모아 그린다. 이름으로 자리를 찾는다. */
export type SignId = "office" | "storage" | "lockers" | "cooling" | "lab" | "generator" | "exit" | "quiet" | "danger" | "toLab" | "toGen" | "toExit" | "paper" | "paper2" | "map" | "poster" | "floor" | "screen" | "screen2" | "clock" | "keys" | "label";
export const RECTS = {} as Record<SignId, [number, number, number, number]>;
export function createSigns(small: boolean) {
  const S = 1024;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = small ? 512 : S;
  const c = canvas.getContext("2d")!;
  if (small) c.scale(0.5, 0.5);
  const random = createRandom(77);
  c.fillStyle = "#808080";
  c.fillRect(0, 0, S, S);
  const font = (w: number, s: number) => (c.font = `${w} ${s}px "Pretendard Variable", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif`);
  const age = (x: number, y: number, w: number, h: number, strength = 1) => {
    c.save();
    c.beginPath();
    c.rect(x, y, w, h);
    c.clip();
    for (let i = 0; i < (w * h) / 240; i++) {
      c.fillStyle = `rgba(${random() < 0.6 ? "40,30,20" : "120,110,96"},${(0.05 + random() * 0.22) * strength})`;
      const r = random() ** 3 * 14 + 0.6;
      c.beginPath();
      c.ellipse(x + random() * w, y + random() * h, r, r * (0.4 + random()), random() * 3, 0, 7);
      c.fill();
    }
    for (let i = 0; i < w / 16; i++) {
      const px = x + random() * w;
      const g = c.createLinearGradient(0, y, 0, y + h);
      g.addColorStop(0, `rgba(60,38,20,${0.3 * strength * random()})`);
      g.addColorStop(1, "rgba(60,38,20,0)");
      c.fillStyle = g;
      c.fillRect(px, y, 1 + random() * 5, h * (0.3 + random() * 0.7));
    }
    c.restore();
  };
  const put = (id: SignId, x: number, y: number, w: number, h: number, draw: () => void, worn = 1) => {
    c.save();
    c.translate(x, y);
    c.beginPath();
    c.rect(0, 0, w, h);
    c.clip();
    draw();
    c.restore();
    if (worn) age(x, y, w, h, worn);
    RECTS[id] = [(x + 1) / S, 1 - (y + h - 1) / S, (x + w - 1) / S, 1 - (y + 1) / S];
  };
  const plate = (id: SignId, x: number, y: number, big: string, note: string, code: string) =>
    put(id, x, y, 256, 96, () => {
      c.fillStyle = "#d8d5c4";
      c.fillRect(0, 0, 256, 96);
      c.fillStyle = "#2b4a45";
      c.fillRect(0, 0, 58, 96);
      c.fillStyle = "#e4e1d0";
      font(900, 30);
      c.textAlign = "center";
      c.fillText(code, 29, 59);
      c.textAlign = "left";
      c.fillStyle = "#1d2624";
      font(800, 38);
      c.fillText(big, 72, 50);
      font(600, 15);
      c.fillStyle = "#4c5754";
      c.fillText(note, 73, 77);
    });
  plate("office", 0, 0, "경비실", "SECURITY OFFICE", "01");
  plate("storage", 256, 0, "자재 창고", "STORAGE", "02");
  plate("lockers", 512, 0, "탈의실", "LOCKER ROOM", "03");
  plate("cooling", 768, 0, "냉각실", "COOLING", "04");
  plate("lab", 0, 96, "청음 연구실", "ACOUSTIC LAB", "05");
  plate("generator", 256, 96, "발전기실", "GENERATOR", "06");
  const way = (id: SignId, x: number, y: number, text: string, arrow: string) =>
    put(id, x, y, 256, 64, () => {
      c.fillStyle = "#31403c";
      c.fillRect(0, 0, 256, 64);
      c.fillStyle = "#dedac6";
      font(800, 30);
      c.fillText(text, 62, 43);
      font(900, 40);
      c.fillText(arrow, 14, 46);
    });
  way("toLab", 512, 96, "연구실", "→");
  way("toGen", 768, 96, "발전기실", "→");
  way("toExit", 512, 160, "승강기", "↑");
  put("exit", 768, 160, 256, 64, () => {
    c.fillStyle = "#0e5a3a";
    c.fillRect(0, 0, 256, 64);
    c.fillStyle = "#e9fff0";
    font(900, 36);
    c.fillText("비상구", 104, 45);
    // 달리는 사람을 단순한 획으로.
    c.strokeStyle = "#e9fff0";
    c.lineWidth = 7;
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(60, 24);
    c.lineTo(48, 38);
    c.lineTo(58, 46);
    c.lineTo(52, 58);
    c.moveTo(48, 38);
    c.lineTo(32, 46);
    c.moveTo(38, 26);
    c.lineTo(58, 26);
    c.lineTo(70, 34);
    c.stroke();
    c.beginPath();
    c.arc(64, 14, 6, 0, 7);
    c.fillStyle = "#e9fff0";
    c.fill();
  }, 0.4);
  put("quiet", 0, 224, 256, 340, () => {
    c.fillStyle = "#d9d2b8";
    c.fillRect(0, 0, 256, 340);
    c.fillStyle = "#8c2b26";
    c.fillRect(0, 0, 256, 64);
    c.fillStyle = "#efe8d2";
    font(900, 40);
    c.textAlign = "center";
    c.fillText("절대 정숙", 128, 47);
    // 귀 그림. 꽃처럼 겹친 귓바퀴.
    c.save();
    c.translate(128, 168);
    c.strokeStyle = "#1f2422";
    for (let i = 0; i < 7; i++) {
      c.rotate((Math.PI * 2) / 7);
      c.lineWidth = 5;
      c.beginPath();
      c.moveTo(0, -12);
      c.bezierCurveTo(34, -30, 26, -78, 0, -80);
      c.bezierCurveTo(-24, -74, -22, -34, 0, -12);
      c.stroke();
      c.lineWidth = 2.5;
      c.beginPath();
      c.moveTo(2, -22);
      c.bezierCurveTo(16, -38, 12, -62, -2, -64);
      c.stroke();
    }
    c.restore();
    c.fillStyle = "#1f2422";
    font(800, 23);
    c.fillText("듣고 있습니다", 128, 285);
    font(600, 15);
    c.fillText("이 구역에서는 말하지 마십시오", 128, 314);
    c.textAlign = "left";
  });
  put("danger", 256, 224, 256, 160, () => {
    c.fillStyle = "#d3a83e";
    c.fillRect(0, 0, 256, 160);
    c.fillStyle = "#17191a";
    for (let i = -2; i < 14; i++) {
      c.beginPath();
      c.moveTo(i * 26, 0);
      c.lineTo(i * 26 + 13, 0);
      c.lineTo(i * 26 - 11, 24);
      c.lineTo(i * 26 - 24, 24);
      c.fill();
    }
    font(900, 40);
    c.fillText("고압 주의", 20, 78);
    font(700, 18);
    c.fillText("정비 중에는 전원을 내리고", 20, 112);
    c.fillText("반드시 둘이서 작업할 것", 20, 138);
  });
  const paper = (id: SignId, x: number, y: number, head: string, rows: number) =>
    put(id, x, y, 128, 170, () => {
      c.fillStyle = "#d6d0bb";
      c.fillRect(0, 0, 128, 170);
      c.fillStyle = "#2a2c2b";
      font(800, 15);
      c.fillText(head, 10, 24);
      c.fillStyle = "#5b5c56";
      for (let i = 0; i < rows; i++) c.fillRect(10, 38 + i * 11, 60 + random() * 48, 3);
    });
  paper("paper", 256, 394, "근무 일지", 11);
  paper("paper2", 384, 394, "실험 기록 27", 8);
  put("map", 512, 224, 256, 186, () => {
    c.fillStyle = "#c9cdbb";
    c.fillRect(0, 0, 256, 186);
    c.strokeStyle = "#28413c";
    c.lineWidth = 3;
    c.strokeRect(12, 34, 58, 44);
    c.strokeRect(12, 124, 58, 48);
    c.strokeRect(92, 78, 46, 44);
    c.strokeRect(170, 34, 74, 56);
    c.strokeRect(170, 118, 74, 54);
    c.strokeRect(74, 44, 14, 122);
    c.strokeRect(144, 44, 14, 122);
    c.fillStyle = "#28413c";
    font(800, 17);
    c.fillText("지하 3층 안내", 12, 22);
    c.fillStyle = "#a03a2f";
    c.beginPath();
    c.arc(40, 58, 6, 0, 7);
    c.fill();
  });
  put("poster", 768, 224, 256, 340, () => {
    c.fillStyle = "#24302e";
    c.fillRect(0, 0, 256, 340);
    c.fillStyle = "#cfc7a8";
    font(900, 36);
    c.fillText("귀마개를", 24, 64);
    c.fillText("챙기셨습니까", 24, 106);
    c.strokeStyle = "#cfc7a8";
    c.lineWidth = 3;
    for (let i = 0; i < 9; i++) {
      c.globalAlpha = 1 - i * 0.09;
      c.beginPath();
      c.arc(128, 232, 12 + i * 13, -0.9, 0.9);
      c.stroke();
      c.beginPath();
      c.arc(128, 232, 12 + i * 13, Math.PI - 0.9, Math.PI + 0.9);
      c.stroke();
    }
    c.globalAlpha = 1;
    font(600, 15);
    c.fillText("청음 연구소 안전 관리과", 24, 322);
  });
  put("floor", 512, 410, 256, 154, () => {
    c.fillStyle = "#3a423f";
    c.fillRect(0, 0, 256, 154);
    c.fillStyle = "#b9b294";
    font(900, 118);
    c.fillText("B3", 44, 120);
  }, 1.5);
  const screen = (id: SignId, x: number, y: number, draw: () => void) =>
    put(id, x, y, 256, 192, () => {
      c.fillStyle = "#04100d";
      c.fillRect(0, 0, 256, 192);
      draw();
      c.fillStyle = "rgba(0,0,0,.28)";
      for (let i = 0; i < 192; i += 3) c.fillRect(0, i, 256, 1);
    }, 0);
  screen("screen", 0, 576, () => {
    c.strokeStyle = "#5fe0b2";
    c.lineWidth = 2;
    for (let k = 0; k < 3; k++) {
      c.beginPath();
      for (let i = 0; i <= 240; i++) {
        const a = Math.exp(-(((i - 60 - k * 55) / 22) ** 2)) * (28 - k * 6) + 1.5;
        c.lineTo(8 + i, 44 + k * 52 + Math.sin(i * 0.9 + k) * a * (0.5 + random() * 0.5));
      }
      c.stroke();
    }
    c.fillStyle = "#8ff5d0";
    font(700, 13);
    c.fillText("B3 청음 기록  채널 1-3", 8, 16);
  });
  screen("screen2", 256, 576, () => {
    // 감시 화면. 복도의 원근과 흐린 것 하나.
    c.fillStyle = "#17322a";
    c.fillRect(0, 0, 256, 192);
    c.fillStyle = "#0b1c17";
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(104, 74);
    c.lineTo(104, 112);
    c.lineTo(0, 192);
    c.moveTo(256, 0);
    c.lineTo(152, 74);
    c.lineTo(152, 112);
    c.lineTo(256, 192);
    c.fill();
    c.fillStyle = "#3f7f69";
    c.fillRect(104, 74, 48, 38);
    c.fillStyle = "#081512";
    c.beginPath();
    c.ellipse(130, 92, 9, 5, 0.2, 0, 7);
    c.fill();
    for (const dx of [-13, -6, 7, 14]) c.fillRect(130 + dx, 90, 2, 18);
    c.fillStyle = "#a8f0d2";
    font(700, 14);
    c.fillText("CAM 07  동쪽 복도", 8, 20);
  });
  put("clock", 512, 576, 128, 128, () => {
    c.fillStyle = "#1c2423";
    c.fillRect(0, 0, 128, 128);
    c.fillStyle = "#d8d4c2";
    c.beginPath();
    c.arc(64, 64, 58, 0, 7);
    c.fill();
    c.strokeStyle = "#1c1e1e";
    for (let i = 0; i < 12; i++) {
      c.lineWidth = i % 3 ? 2 : 5;
      c.beginPath();
      c.moveTo(64 + Math.sin(i * 0.5236) * 46, 64 - Math.cos(i * 0.5236) * 46);
      c.lineTo(64 + Math.sin(i * 0.5236) * 54, 64 - Math.cos(i * 0.5236) * 54);
      c.stroke();
    }
    c.lineWidth = 5;
    c.beginPath();
    c.moveTo(64, 64);
    c.lineTo(84, 48);
    c.moveTo(64, 64);
    c.lineTo(60, 22);
    c.stroke();
  }, 0.6);
  put("keys", 640, 576, 128, 128, () => {
    c.fillStyle = "#1a201f";
    c.fillRect(0, 0, 128, 128);
    for (let j = 0; j < 6; j++)
      for (let i = 0; i < 9; i++) {
        c.fillStyle = random() < 0.08 ? "#b8493c" : random() < 0.12 ? "#c4a14c" : "#7d8780";
        c.fillRect(6 + i * 13, 8 + j * 19, 10, 12);
      }
  });
  put("label", 768, 576, 128, 64, () => {
    c.fillStyle = "#cbbf95";
    c.fillRect(0, 0, 128, 64);
    c.fillStyle = "#28231a";
    font(900, 22);
    c.fillText("파손 주의", 14, 30);
    font(600, 12);
    c.fillText("청음 시료 27-B", 14, 50);
  });
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = small ? 2 : 8;
  return texture;
}
/** 손전등 유리의 무늬. 가운데가 밝고 테두리에 고리가 진다. */
export function createCookie() {
  const S = 256;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = S;
  const c = canvas.getContext("2d")!;
  const g = c.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  for (const [at, v] of [[0, 255], [0.18, 250], [0.3, 200], [0.42, 150], [0.55, 118], [0.68, 104], [0.78, 118], [0.84, 66], [0.93, 18], [1, 0]]) g.addColorStop(at, `rgb(${v},${v},${v})`);
  c.fillStyle = g;
  c.fillRect(0, 0, S, S);
  const random = createRandom(3);
  for (let i = 0; i < 26; i++) {
    c.strokeStyle = `rgba(0,0,0,${0.03 + random() * 0.05})`;
    c.lineWidth = 1 + random() * 5;
    c.beginPath();
    c.arc(S / 2 + (random() - 0.5) * 8, S / 2 + (random() - 0.5) * 8, random() * S * 0.45, random() * 6, random() * 6);
    c.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
