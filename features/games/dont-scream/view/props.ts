import { createRandom } from "@/engines/random";
import type { Prop, PropId } from "@/engines/scream/map";
import type { Kit } from "./kit";

/** 시설의 색. 쇠 무늬 위에 곱해지므로 조금 밝게 잡는다. */
const C = { steel: "#8b9693", dark: "#3c4543", green: "#5e7468", cream: "#b8b39c", rust: "#8a5a3e", red: "#9c3a30", yellow: "#c79b3d", wood: "#7b6146", rubber: "#23292a", cloth: "#4f5d5a", white: "#c9cfc9", copper: "#b0704a", blue: "#4b6572" };
type Build = (k: Kit, w: number, d: number, r: () => number) => void;

const jar = (k: Kit, x: number, y: number, z: number, s: number, fill: string) => {
  k.cyl("lamp", fill, x, y + 0.01, z, 0.045 * s, 0.09 * s, { seg: 10 });
  k.cyl("glass", "#bcd6cf", x, y, z, 0.055 * s, 0.16 * s, { seg: 10 });
  k.cyl("metal", C.dark, x, y + 0.16 * s, z, 0.058 * s, 0.02, { seg: 10 });
};
const paperPile = (k: Kit, x: number, y: number, z: number, r: () => number, n = 3) => {
  for (let i = 0; i < n; i++) k.sign(r() < 0.5 ? "paper" : "paper2", x + (r() - 0.5) * 0.12, y + 0.004 + i * 0.004, z + (r() - 0.5) * 0.12, 0.21, 0.29, { flat: true, roll: (r() - 0.5) * 1.6 });
};
const BUILD: Record<PropId, Build> = {
  desk(k, w, d, r) {
    k.box("metal", C.wood, 0, 0.72, 0, w, 0.045, d, 0.01);
    k.box("metal", C.green, -w / 2 + 0.24, 0.05, 0, 0.42, 0.66, d - 0.12);
    for (let i = 0; i < 3; i++) {
      const open = i === 1 ? 0.14 : 0;
      k.box("metal", C.green, -w / 2 + 0.24, 0.08 + i * 0.21, d / 2 - 0.05 + open / 2, 0.37, 0.19, 0.03 + open, 0.006);
      k.box("metal", C.steel, -w / 2 + 0.24, 0.17 + i * 0.21, d / 2 - 0.02 + open, 0.12, 0.018, 0.022, 0.004);
    }
    for (const z of [-1, 1]) k.box("metal", C.dark, w / 2 - 0.05, 0, z * (d / 2 - 0.07), 0.05, 0.72, 0.05);
    k.box("metal", C.dark, w / 2 - 0.05, 0.08, 0, 0.03, 0.03, d - 0.2);
    // 책상등과 서류, 잔.
    const x = -w / 2 + 0.2;
    k.cyl("metal", C.dark, x, 0.765, -d / 2 + 0.16, 0.08, 0.02);
    k.tube("metal", C.steel, [[x, 0.78, -d / 2 + 0.16], [x - 0.02, 1.02, -d / 2 + 0.14], [x + 0.18, 1.16, -d / 2 + 0.2]], 0.01, 6);
    k.tilt(x + 0.21, 1.13, -d / 2 + 0.21, 0, 0, -0.5, () => k.cyl("metal", C.red, 0, -0.05, 0, 0.085, 0.09, { top: 0.03 }));
    paperPile(k, 0.12, 0.765, 0.06, r, 5);
    paperPile(k, w / 2 - 0.2, 0.765, -0.08, r, 2);
    k.cyl("metal", C.cream, w / 2 - 0.14, 0.765, d / 2 - 0.2, 0.038, 0.09, { seg: 12 });
    k.ring("metal", C.cream, w / 2 - 0.095, 0.81, d / 2 - 0.2, 0.024, 0.007, "z");
  },
  console(k, w, d) {
    k.box("metal", C.dark, 0, 0, -0.06, w, 0.7, d - 0.14);
    k.tilt(0, 0.71, 0.1, 0.22, 0, 0, () => k.box("metal", C.green, 0, 0, 0, w, 0.05, d * 0.62));
    k.box("metal", C.dark, 0, 0.7, -d / 2 + 0.15, w, 0.12, 0.26);
    const n = Math.floor(w / 0.95);
    for (let i = 0; i < n; i++) {
      const x = -w / 2 + 0.55 + i * ((w - 1.1) / Math.max(1, n - 1));
      k.at(x, 0.8, -d / 2 + 0.26, (i - (n - 1) / 2) * -0.16, () => {
        k.box("metal", C.cream, 0, 0, 0, 0.62, 0.5, 0.42, 0.03);
        k.box("metal", C.dark, 0, 0.045, 0.2, 0.55, 0.41, 0.03, 0.02);
        k.sign(i === 1 ? "screen2" : "screen", 0, 0.25, 0.219, 0.47, 0.345, { surface: i === n - 1 ? "sign" : "screen", color: i === n - 1 ? "#20302b" : "#ffffff" });
      });
      k.tilt(x, 0.745, 0.17, 0.22 - Math.PI / 2, 0, 0, () => k.sign("keys", 0, 0, 0.035, 0.42, 0.17));
      for (let j = 0; j < 5; j++) k.cyl("metal", j % 2 ? C.red : C.yellow, x + 0.28 + (j % 3) * 0.05, 0.765 - (j % 2) * 0.012, 0.12 + (j % 2) * 0.07, 0.013, 0.025, { seg: 8 });
    }
    k.box("lamp", "#ff4336", w / 2 - 0.12, 0.8, 0.02, 0.03, 0.012, 0.03, 0.004);
    k.tube("metal", C.rubber, [[-w / 2 + 0.2, 0.86, -d / 2 + 0.05], [-w / 2 - 0.02, 0.6, -d / 2 + 0.06], [-w / 2 - 0.04, 0.02, 0], [-w / 2 + 0.3, 0.02, d / 2 + 0.2]], 0.014, 6);
  },
  chair(k) {
    k.box("metal", C.cloth, 0, 0.43, 0, 0.44, 0.07, 0.42, 0.03);
    k.tilt(0, 0.56, -0.2, -0.14, 0, 0, () => k.box("metal", C.cloth, 0, 0, 0, 0.42, 0.4, 0.05, 0.03));
    k.cyl("metal", C.steel, 0, 0.12, 0, 0.026, 0.32);
    for (let i = 0; i < 5; i++) {
      const a = (i * Math.PI * 2) / 5;
      k.tube("metal", C.dark, [[0, 0.13, 0], [Math.sin(a) * 0.27, 0.07, Math.cos(a) * 0.27]], 0.018, 6);
      k.ball("metal", C.rubber, Math.sin(a) * 0.27, 0.032, Math.cos(a) * 0.27, 0.032, 1, 8);
    }
  },
  cabinet(k, w, d) {
    k.box("metal", C.green, 0, 0.04, 0, w - 0.03, 1.55, d, 0.015);
    for (let i = 0; i < 4; i++) {
      const out = i === 2 ? 0.1 : 0;
      k.box("metal", C.green, 0, 0.08 + i * 0.38, d / 2 + out / 2, w - 0.1, 0.355, 0.028 + out, 0.01);
      k.box("metal", C.steel, 0, 0.31 + i * 0.38, d / 2 + 0.025 + out, 0.16, 0.022, 0.025, 0.006);
      k.sign("label", 0, 0.22 + i * 0.38, d / 2 + 0.016 + out, 0.13, 0.06);
    }
    k.box("metal", C.wood, -0.08, 1.59, -0.05, 0.4, 0.2, 0.3);
  },
  shelf(k, w, d, r) {
    for (const x of [-1, 1]) for (const z of [-1, 1]) k.box("metal", C.blue, x * (w / 2 - 0.04), 0, z * (d / 2 - 0.05), 0.045, 2.3, 0.045, 0.006);
    for (const x of [-1, 1]) k.tube("metal", C.blue, [[x * (w / 2 - 0.04), 0.1, -d / 2 + 0.06], [x * (w / 2 - 0.04), 2.2, d / 2 - 0.06]], 0.012, 5, false);
    for (const y of [0.12, 0.9, 1.62]) {
      k.box("metal", C.steel, 0, y, 0, w, 0.035, d, 0.006);
      k.box("metal", C.blue, 0, y - 0.045, d / 2 - 0.03, w, 0.06, 0.03, 0.006);
      let x = -w / 2 + 0.12;
      while (x < w / 2 - 0.18) {
        const s = 0.2 + r() * 0.34;
        const kind = r();
        const gap = y === 0.9 && Math.abs(x + s / 2) < 0.5;
        if (gap) {
          x += s;
          continue;
        }
        if (x + s > w / 2 - 0.08) break;
        const cx = x + s / 2;
        const z = (r() - 0.5) * 0.12;
        k.at(cx, y + 0.035, z, (r() - 0.5) * 0.3, () => {
          if (kind < 0.5) {
            const h = 0.18 + r() * 0.34;
            k.box("metal", r() < 0.5 ? C.wood : "#96805f", 0, 0, 0, s * 0.9, h, d * 0.62, 0.014);
            if (r() < 0.6) k.sign("label", 0, h * 0.55, d * 0.31 + 0.004, 0.15, 0.075);
            k.box("metal", C.cream, 0, h - 0.004, 0, s * 0.2, 0.008, d * 0.625, 0.002);
          } else if (kind < 0.72) k.cyl("metal", [C.red, C.steel, C.green][Math.floor(r() * 3)], 0, 0, 0, Math.min(0.13, s * 0.42), 0.26, { seg: 14 });
          else if (kind < 0.88) {
            k.ring("metal", C.rubber, 0, 0.05, 0, 0.14, 0.035);
            k.ring("metal", C.rubber, 0.01, 0.11, 0, 0.13, 0.035);
          } else for (let i = 0; i < 3; i++) jar(k, (i - 1) * 0.12, 0, (r() - 0.5) * 0.2, 1, "#5c6e3e");
        });
        x += s + 0.03 + r() * 0.12;
      }
    }
  },
  crates(k, w, d, r) {
    const crate = (x: number, y: number, z: number, s: number, h: number, a: number) =>
      k.at(x, y, z, a, () => {
        k.box("metal", C.wood, 0, 0.02, 0, s - 0.05, h - 0.04, s - 0.05, 0.004);
        for (const q of [-1, 1]) {
          for (let i = 0; i < 4; i++) {
            const v = 0.02 + (i * (h - 0.13)) / 3;
            k.box("metal", i % 2 ? "#8a7050" : C.wood, 0, v, q * (s / 2 - 0.012), s, 0.1, 0.024, 0.005);
            k.box("metal", i % 2 ? C.wood : "#8a7050", q * (s / 2 - 0.012), v, 0, 0.024, 0.1, s, 0.005);
          }
          for (const p of [-1, 1]) k.box("metal", C.steel, q * (s / 2), 0, p * (s / 2), 0.05, h, 0.05, 0.006);
        }
        k.box("metal", C.wood, 0, h - 0.025, 0, s, 0.025, s, 0.006);
        k.sign("label", 0, h * 0.52, s / 2 + 0.006, 0.26, 0.13);
      });
    const s = Math.min(0.84, w * 0.5);
    crate(-w / 2 + s / 2, 0, -d / 2 + s / 2, s, s * 0.82, 0.05);
    crate(w / 2 - s / 2 - 0.02, 0, -d / 2 + s / 2 + 0.05, s * 0.95, s * 0.8, -0.1);
    crate(-0.1, s * 0.82, -d / 2 + s * 0.55, s * 0.78, s * 0.66, 0.3 + r() * 0.2);
    if (d > s * 1.5) crate(-w / 2 + s * 0.4, 0, d / 2 - s * 0.36, s * 0.66, s * 0.5, -0.22);
  },
  locker(k, w, d) {
    const n = Math.max(1, Math.round(w / 0.5));
    const s = w / n;
    k.box("metal", C.dark, 0, 0, 0, w, 0.08, d - 0.06);
    for (let i = 0; i < n; i++) {
      const x = -w / 2 + s * (i + 0.5);
      const mid = i === Math.floor(n / 2);
      k.box("metal", C.blue, x, 0.08, -0.02, s - 0.006, 1.78, d - 0.06, 0.01);
      const ajar = mid ? 0.16 : 0;
      k.at(x - s / 2 + 0.02, 0.1, d / 2 - 0.05, -ajar, () => {
        const m = s / 2 - 0.02;
        k.box("metal", mid ? C.steel : C.blue, m, 0, 0.014, s - 0.03, 1.74, 0.022, 0.007);
        for (let j = 0; j < 5; j++) k.tilt(m, 1.5 - j * 0.045, 0.03, 0.5, 0, 0, () => k.box("metal", C.dark, 0, 0, 0, s * 0.55, 0.022, 0.006, 0.002));
        k.box("metal", C.steel, s - 0.09, 0.84, 0.035, 0.024, 0.12, 0.026, 0.006);
        k.sign("label", m, 1.22, 0.028, 0.11, 0.055);
      });
    }
    k.box("metal", C.blue, 0, 1.86, -0.02, w, 0.03, d - 0.05);
  },
  bench(k, w, d) {
    const long = w >= d;
    const [l, t] = long ? [w, d] : [d, w];
    k.at(0, 0, 0, long ? 0 : Math.PI / 2, () => {
      for (const z of [-1, 0, 1]) k.box("metal", C.wood, 0, 0.42, z * t * 0.32, l, 0.035, t * 0.27, 0.01);
      for (const x of [-1, 1]) {
        k.tube("metal", C.steel, [[x * (l / 2 - 0.2), 0.42, -t * 0.36], [x * (l / 2 - 0.2), 0.02, -t * 0.4], [x * (l / 2 - 0.2), 0.02, t * 0.4], [x * (l / 2 - 0.2), 0.42, t * 0.36]], 0.018, 6, false);
      }
      k.tube("metal", C.steel, [[-l / 2 + 0.2, 0.2, 0], [l / 2 - 0.2, 0.2, 0]], 0.014, 6, false);
    });
  },
  bed(k, w, d) {
    // 실험용 침대. 끈과 등받이.
    for (const x of [-1, 1]) for (const z of [-1, 1]) {
      k.tube("metal", C.steel, [[x * (w / 2 - 0.12), 0.62, z * (d / 2 - 0.3)], [x * (w / 2 - 0.12), 0.1, z * (d / 2 - 0.3)]], 0.022, 7, false);
      k.cyl("metal", C.rubber, x * (w / 2 - 0.12), 0.06, z * (d / 2 - 0.3), 0.06, 0.035, { axis: "x", seg: 12 });
    }
    k.box("metal", C.steel, 0, 0.6, 0, w - 0.14, 0.05, d - 0.1);
    k.box("metal", C.cloth, 0, 0.65, 0.22, w - 0.2, 0.09, d - 0.75, 0.035);
    k.tilt(0, 0.7, -d / 2 + 0.36, 0.42, 0, 0, () => k.box("metal", C.cloth, 0, -0.02, -0.05, w - 0.2, 0.09, 0.64, 0.035));
    for (const z of [0, 0.55]) {
      k.box("metal", C.wood, 0, 0.735, z, w - 0.16, 0.012, 0.07, 0.004);
      k.ring("metal", C.steel, 0.1, 0.75, z, 0.035, 0.007, "z");
      k.tube("metal", C.wood, [[w / 2 - 0.09, 0.73, z], [w / 2 - 0.02, 0.6, z + 0.03], [w / 2 - 0.04, 0.32, z]], 0.012, 5);
    }
    for (const x of [-1, 1]) k.tube("metal", C.steel, [[x * (w / 2 - 0.05), 0.62, -0.1], [x * (w / 2 - 0.03), 0.92, -0.05], [x * (w / 2 - 0.03), 0.92, 0.6], [x * (w / 2 - 0.05), 0.62, 0.65]], 0.013, 6, false);
  },
  tank(k, w) {
    const r = w * 0.42;
    k.spin("metal", C.dark, 0, 0, 0, [[0, 0], [r * 1.18, 0], [r * 1.18, 0.12], [r * 1.05, 0.2], [r * 1.05, 0.34], [r, 0.36], [0, 0.36]]);
    k.spin("metal", C.dark, 0, 2.06, 0, [[0, 0], [r * 1.02, 0], [r * 1.08, 0.05], [r * 1.08, 0.2], [r * 0.7, 0.32], [r * 0.3, 0.38], [0, 0.4]]);
    k.cyl("glass", "#7fd6c1", 0, 0.36, 0, r, 1.7, { seg: 24, open: true });
    k.cyl("lamp", "#1d5a4b", 0, 0.37, 0, r * 0.86, 0.04, { seg: 20 });
    // 안에 가라앉은 귀 조각. 꽃잎처럼 말렸다.
    for (let i = 0; i < 5; i++) k.at(0, 0.62 + i * 0.05, 0, i * 1.26, () => k.tube("metal", "#c79f8d", [[0.03, 0, 0], [0.16, 0.14, 0.03], [0.21, 0.34, 0], [0.11, 0.44, -0.03], [0.08, 0.3, 0]], 0.028, 7));
    k.tube("metal", "#8c6257", [[0, 0.4, 0], [0.03, 0.55, 0.02], [0, 0.72, 0]], 0.05, 7);
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + 0.4;
      k.tube("metal", C.steel, [[Math.sin(a) * r * 1.06, 0.3, Math.cos(a) * r * 1.06], [Math.sin(a) * r * 1.06, 2.1, Math.cos(a) * r * 1.06]], 0.018, 6, false);
    }
    k.tube("metal", C.rubber, [[r * 0.4, 2.4, 0], [r * 0.9, 2.7, -0.1], [r * 1.2, 2.96, -0.3]], 0.05, 8);
    k.box("metal", C.green, 0, 0.42, r * 1.1, 0.26, 0.36, 0.1);
    k.box("lamp", "#ffb347", -0.06, 0.66, r * 1.1 + 0.052, 0.03, 0.02, 0.01, 0.003);
  },
  hood(k, w, d) {
    k.box("metal", C.cream, 0, 0, 0, w, 0.85, d - 0.06);
    for (const x of [-1, 1]) {
      k.box("metal", C.steel, x * (w / 4), 0.1, d / 2 - 0.03, w / 2 - 0.06, 0.66, 0.025);
      k.box("metal", C.dark, x * 0.1, 0.52, d / 2, 0.03, 0.16, 0.03);
      k.box("metal", C.cream, x * (w / 2 - 0.04), 0.85, 0, 0.08, 1.4, d - 0.06);
    }
    k.box("metal", C.dark, 0, 0.85, 0, w - 0.1, 0.04, d - 0.08);
    k.box("metal", C.cream, 0, 1.9, 0, w, 0.36, d - 0.06, 0.03);
    k.box("metal", C.steel, 0, 0.88, -d / 2 + 0.08, w - 0.16, 1.02, 0.04);
    k.box("glass", "#a9c7c0", 0, 1.35, d / 2 - 0.08, w - 0.16, 0.55, 0.02);
    k.box("metal", C.steel, 0, 1.32, d / 2 - 0.07, w - 0.16, 0.04, 0.04);
    k.box("lamp", "#8fdac4", 0, 1.86, 0, w * 0.6, 0.025, 0.1);
    for (let i = 0; i < 5; i++) jar(k, -w / 2 + 0.35 + i * 0.36, 0.89, -0.12 + (i % 2) * 0.12, 1.1, ["#6d8c3a", "#8c4a2c", "#3f7f78"][i % 3]);
    k.cyl("metal", C.steel, w * 0.2, 2.26, -0.1, 0.17, 0.8, { seg: 16 });
  },
  cart(k, w, d) {
    for (const y of [0.24, 0.76]) {
      k.box("metal", C.steel, 0, y, 0, w - 0.12, 0.025, d - 0.06);
      for (const z of [-1, 1]) k.box("metal", C.steel, 0, y + 0.02, z * (d / 2 - 0.04), w - 0.12, 0.05, 0.014, 0.004);
    }
    for (const x of [-1, 1]) for (const z of [-1, 1]) {
      k.tube("metal", C.steel, [[x * (w / 2 - 0.08), 0.12, z * (d / 2 - 0.06)], [x * (w / 2 - 0.08), 0.8, z * (d / 2 - 0.06)]], 0.016, 6, false);
      k.cyl("metal", C.rubber, x * (w / 2 - 0.08), 0.06, z * (d / 2 - 0.06), 0.06, 0.03, { axis: "x", seg: 12 });
    }
    k.tube("metal", C.steel, [[-w / 2 + 0.08, 0.78, -d / 2 + 0.06], [-w / 2 - 0.05, 0.96, -d / 2 + 0.08], [-w / 2 - 0.05, 0.96, d / 2 - 0.08], [-w / 2 + 0.08, 0.78, d / 2 - 0.06]], 0.016, 6, false);
    k.box("metal", C.wood, w * 0.14, 0.27, 0, 0.42, 0.25, 0.38);
    k.cyl("metal", C.red, -w * 0.2, 0.265, 0.04, 0.1, 0.3);
  },
  engine(k, w, d) {
    // 디젤 발전기. 받침, 몸통, 실린더, 바퀴, 배기관.
    for (const z of [-1, 1]) k.box("metal", C.dark, 0, 0, z * (d / 2 - 0.25), w, 0.2, 0.22, 0.02);
    for (const x of [-1, -0.3, 0.4, 1]) k.box("metal", C.dark, x * (w / 2 - 0.12), 0.02, 0, 0.18, 0.16, d - 0.4);
    k.cyl("metal", C.green, -w / 2 + 0.98, 0.92, 0, 0.66, 1.45, { axis: "x", seg: 28 });
    for (let i = 0; i < 7; i++) k.ring("metal", C.dark, -w / 2 + 0.42 + i * 0.19, 0.92, 0, 0.67, 0.022, "x", Math.PI * 2, 28);
    k.cyl("metal", C.dark, -w / 2 + 0.2, 0.92, 0, 0.5, 0.16, { axis: "x", seg: 24 });
    k.box("metal", C.green, 0.75, 0.22, 0, 2.05, 0.72, 0.95, 0.05);
    k.box("metal", C.green, 0.75, 0.92, 0, 1.95, 0.32, 0.66, 0.05);
    for (let i = 0; i < 4; i++) {
      const x = 0.05 + i * 0.46;
      k.box("metal", C.steel, x, 1.22, 0, 0.34, 0.2, 0.52, 0.03);
      k.cyl("metal", C.red, x, 1.42, 0, 0.06, 0.06);
      k.tube("metal", C.copper, [[x, 1.45, 0.04], [x, 1.58, 0.2], [x + 0.03, 1.2, 0.5], [x + 0.03, 0.8, 0.5]], 0.014, 6);
      k.tube("metal", C.rust, [[x, 1.3, -0.26], [x, 1.32, -0.46], [x, 1.5, -0.56]], 0.055, 8);
      // 부품 세 개가 들어갈 자리 가운데 셋은 비어 있다.
      if (i < 3) k.box("metal", C.dark, x + 0.1, 0.55, 0.49, 0.24, 0.24, 0.05, 0.02);
    }
    k.tube("metal", C.rust, [[-0.1, 1.52, -0.57], [1.7, 1.52, -0.57], [1.82, 1.7, -0.57], [1.82, 3.4, -0.57]], 0.1, 12, false);
    k.cyl("metal", C.red, 0.75, 0.62, 0.56, 0.05, 0.09, { axis: "z" });
    k.cyl("metal", C.yellow, w / 2 - 0.2, 0.84, 0, 0.56, 0.1, { axis: "x", seg: 28 });
    for (let i = 0; i < 6; i++) k.tilt(w / 2 - 0.13, 0.84, 0, (i * Math.PI) / 3, 0, 0, () => k.box("metal", C.dark, 0, 0.1, 0, 0.03, 0.4, 0.07));
    k.ring("metal", C.steel, w / 2 - 0.06, 0.84, 0, 0.66, 0.018, "x", Math.PI * 2, 28);
    for (let i = 0; i < 8; i++) k.tilt(w / 2 - 0.06, 0.84, 0, (i * Math.PI) / 4, 0, 0, () => k.tube("metal", C.steel, [[0, 0.02, 0], [0, 0.66, 0]], 0.008, 5, false));
    // 조작반.
    k.box("metal", C.cream, -0.44, 0.9, d / 2 - 0.36, 0.5, 0.62, 0.2, 0.03);
    for (const [x, y] of [[-0.12, 0.44], [0.12, 0.44]]) {
      k.cyl("metal", C.white, -0.44 + x, 0.9 + y, d / 2 - 0.255, 0.075, 0.02, { axis: "z" });
      k.ring("metal", C.dark, -0.44 + x, 0.9 + y, d / 2 - 0.243, 0.078, 0.01, "z");
      k.tilt(-0.44 + x, 0.9 + y, d / 2 - 0.24, 0, 0, 0.8, () => k.box("metal", C.red, 0, 0, 0, 0.008, 0.06, 0.004, 0.001));
    }
    k.box("lamp", "#ff3b2d", -0.44, 1.08, d / 2 - 0.255, 0.06, 0.04, 0.02, 0.008);
    k.tube("metal", C.rubber, [[-0.6, 0.92, d / 2 - 0.36], [-0.9, 0.3, d / 2 - 0.1], [-1.4, 0.03, d / 2 + 0.1], [-w / 2 - 0.5, 0.03, d / 2 - 0.3]], 0.035, 7);
  },
  panel(k, w, d) {
    const n = Math.max(2, Math.round(w / 0.9));
    const s = w / n;
    for (let i = 0; i < n; i++) {
      const x = -w / 2 + s * (i + 0.5);
      k.box("metal", C.steel, x, 0.05, -0.02, s - 0.012, 1.95, d - 0.06, 0.016);
      k.box("metal", C.cream, x, 0.12, d / 2 - 0.045, s - 0.08, 1.8, 0.03);
      for (let j = 0; j < 3; j++) k.cyl("metal", C.white, x - s * 0.24 + j * s * 0.24, 1.66, d / 2 - 0.02, 0.055, 0.02, { axis: "z" });
      for (let row = 0; row < 2; row++) for (let j = 0; j < 4; j++) {
        k.box("metal", C.dark, x - s * 0.28 + j * s * 0.19, 1.14 + row * 0.2, d / 2 - 0.02, 0.07, 0.12, 0.03, 0.006);
        k.tilt(x - s * 0.28 + j * s * 0.19, 1.2 + row * 0.2, d / 2, 0.5 * ((i + j + row) % 2 ? 1 : -1), 0, 0, () => k.box("metal", C.red, 0, -0.02, 0, 0.022, 0.05, 0.03, 0.004));
      }
      if (i === 1) k.sign("danger", x, 0.72, d / 2 - 0.028, 0.44, 0.275);
      k.box("lamp", i ? "#7a1d18" : "#ff4336", x + s * 0.3, 1.8, d / 2 - 0.02, 0.03, 0.03, 0.02, 0.006);
      k.tube("metal", C.steel, [[x, 2, 0], [x, 3.38, 0]], 0.035, 8, false);
      k.tube("metal", C.rubber, [[x + 0.14, 2, 0.02], [x + 0.16, 2.5, 0.05], [x + 0.13, 3.38, -0.04]], 0.024, 6);
    }
  },
  barrel(k, w, _d, r) {
    const a = w * 0.42;
    const color = r() < 0.5 ? C.rust : C.blue;
    k.spin("metal", color, 0, 0, 0, [[0, 0.01], [a * 0.97, 0.01], [a, 0.03], [a, 0.3], [a * 1.035, 0.32], [a, 0.34], [a, 0.6], [a * 1.035, 0.62], [a, 0.64], [a, 0.9], [a * 0.97, 0.93], [a * 0.93, 0.91], [0, 0.91]]);
    k.cyl("metal", C.steel, a * 0.55, 0.91, 0, 0.035, 0.025);
    k.at(0, 0, 0, r() * 6, () => k.sign("label", 0, 0.5, a + 0.004, 0.2, 0.1));
  },
  pump(k, w, d) {
    k.box("metal", C.dark, 0, 0, 0, w, 0.14, d * 0.86, 0.02);
    k.cyl("metal", C.blue, -w * 0.18, 0.62, 0.1, 0.4, 0.9, { axis: "x", seg: 22 });
    for (let i = 0; i < 9; i++) k.ring("metal", C.blue, -w * 0.18 - 0.36 + i * 0.09, 0.62, 0.1, 0.41, 0.014, "x", Math.PI * 2, 22);
    k.cyl("metal", C.steel, w * 0.2, 0.62, 0.1, 0.09, 0.5, { axis: "x" });
    k.spin("metal", C.rust, w * 0.3, 0.14, 0.1, [[0, 0], [0.3, 0], [0.42, 0.2], [0.46, 0.46], [0.38, 0.74], [0.2, 0.86], [0.2, 1.05], [0.26, 1.05], [0.26, 1.1], [0, 1.1]]);
    k.tube("metal", C.steel, [[w * 0.3, 1.2, 0.1], [w * 0.3, 1.6, 0.1], [w * 0.3, 1.6, -d / 2 + 0.16], [w * 0.3, 2.98, -d / 2 + 0.16]], 0.12, 12, false);
    k.ring("metal", C.red, w * 0.3, 1.6, d * 0.2, 0.16, 0.018, "z");
    k.tube("metal", C.red, [[w * 0.3, 1.6, 0.1], [w * 0.3, 1.6, d * 0.2]], 0.018, 6, false);
    for (const a of [0, 1.57]) k.tilt(w * 0.3, 1.6, d * 0.2, 0, 0, a, () => k.tube("metal", C.red, [[-0.16, 0, 0], [0.16, 0, 0]], 0.012, 5, false));
    k.box("metal", C.cream, -w * 0.18, 0.98, 0.1, 0.3, 0.2, 0.26);
  },
  coil(k, w, d) {
    // 냉각 코일. 구불구불한 관과 날개판.
    for (const x of [-1, 1]) k.box("metal", C.steel, x * (w / 2 - 0.05), 0, 0, 0.08, 2.1, d * 0.7, 0.012);
    k.box("metal", C.steel, 0, 2.08, 0, w, 0.08, d * 0.72);
    k.box("metal", C.dark, 0, 0, 0, w, 0.16, d * 0.7);
    for (const z of [-0.24, 0, 0.24]) {
      const list: [number, number, number][] = [];
      for (let i = 0; i < 10; i++) {
        const y = 0.3 + i * 0.185;
        const s = i % 2 ? 1 : -1;
        list.push([s * (w / 2 - 0.2), y, z], [-s * (w / 2 - 0.2), y, z]);
      }
      k.tube("metal", C.copper, list, 0.034, 7, false);
    }
    for (let i = 0; i < 16; i++) k.box("metal", C.white, -w / 2 + 0.24 + i * ((w - 0.48) / 15), 0.24, 0, 0.007, 1.78, d * 0.46, 0.002);
    k.tube("metal", C.white, [[w / 2 - 0.3, 2.14, 0], [w / 2 - 0.3, 2.98, 0]], 0.09, 10, false);
    k.tube("metal", C.white, [[-w / 2 + 0.3, 2.14, 0], [-w / 2 + 0.3, 2.98, 0]], 0.09, 10, false);
  },
  counter(k, w, d, r) {
    const long = w >= d;
    const [l, t] = long ? [w, d] : [d, w];
    k.at(0, 0, 0, long ? 0 : Math.PI / 2, () => {
      k.box("metal", C.dark, 0, 0, -0.03, l - 0.06, 0.09, t - 0.12);
      k.box("metal", C.cream, 0, 0.09, 0, l - 0.04, 0.8, t - 0.06);
      k.box("metal", C.dark, 0, 0.89, 0, l, 0.045, t, 0.012);
      const n = Math.round(l / 0.6);
      for (let i = 0; i < n; i++) {
        const x = -l / 2 + (l / n) * (i + 0.5);
        for (const s of [-1, 1]) {
          k.box("metal", C.white, x, 0.13, s * (t / 2 - 0.028), l / n - 0.04, 0.5, 0.02, 0.006);
          k.box("metal", C.white, x, 0.66, s * (t / 2 - 0.028), l / n - 0.04, 0.2, 0.02, 0.006);
          k.box("metal", C.steel, x, 0.75, s * (t / 2 - 0.008), 0.12, 0.016, 0.022, 0.004);
        }
      }
      // 현미경 모양과 선반, 유리 기구.
      const at = -l / 2 + 0.95;
      k.box("metal", C.dark, at, 0.935, -0.08, 0.17, 0.03, 0.22);
      k.tube("metal", C.steel, [[at, 0.95, -0.16], [at, 1.2, -0.17], [at, 1.28, -0.06]], 0.022, 7);
      k.tilt(at, 1.12, -0.03, 0.35, 0, 0, () => k.cyl("metal", C.dark, 0, 0, 0, 0.024, 0.24));
      k.box("metal", C.dark, at, 1.04, -0.02, 0.13, 0.014, 0.13);
      for (let i = 0; i < 7; i++) if (Math.abs(l / 2 - 0.4 - i * 0.2) > 0.1) jar(k, l / 2 - 0.3 - i * 0.17, 0.935, (r() - 0.5) * t * 0.4 - 0.08, 0.7 + r() * 0.8, ["#6d8c3a", "#8c4a2c", "#3f7f78", "#7a6a2c"][Math.floor(r() * 4)]);
      paperPile(k, -l / 2 + 0.35, 0.935, 0.05, r, 4);
      // 소리를 재던 확성기.
      k.box("metal", C.wood, 0.1, 0.935, -0.16, 0.24, 0.34, 0.2);
      k.cyl("metal", C.rubber, 0.1, 1.05, -0.055, 0.08, 0.02, { axis: "z" });
      k.cyl("metal", C.steel, 0.1, 1.05, -0.042, 0.03, 0.02, { axis: "z", top: 0.02 });
      k.cyl("metal", C.rubber, 0.1, 1.19, -0.055, 0.04, 0.02, { axis: "z" });
    });
  },
  sofa(k, w, d) {
    k.box("metal", C.cloth, 0, 0.12, 0.04, w, 0.2, d - 0.1, 0.04);
    const n = w > 2 ? 3 : 2;
    for (let i = 0; i < n; i++) {
      const s = (w - 0.32) / n;
      const x = -w / 2 + 0.16 + s * (i + 0.5);
      k.tilt(x, 0.31, 0.08, i === 1 ? 0.03 : 0, 0, 0, () => k.box("metal", "#5c6a62", 0, 0, 0, s - 0.02, 0.15, d - 0.3, 0.06));
      k.tilt(x, 0.38, -d / 2 + 0.2, -0.2, 0, 0, () => k.box("metal", "#5c6a62", 0, 0, 0, s - 0.02, 0.46, 0.17, 0.07));
    }
    for (const x of [-1, 1]) k.box("metal", C.cloth, x * (w / 2 - 0.08), 0.1, 0.02, 0.16, 0.5, d - 0.1, 0.06);
    for (const x of [-1, 1]) for (const z of [-1, 1]) k.cyl("metal", C.dark, x * (w / 2 - 0.12), 0, z * (d / 2 - 0.14), 0.03, 0.12);
  },
  rubble(k, w, d, r) {
    for (let i = 0; i < 16; i++) {
      const s = 0.06 + r() ** 2 * 0.36;
      k.tilt((r() - 0.5) * (w - s), s * 0.2, (r() - 0.5) * (d - s), r() * 3, r() * 3, r() * 3, () => k.box("ceiling", "#d8d8d0", 0, -s / 3, 0, s, s * 0.6, s * 0.8, s * 0.12));
    }
    for (let i = 0; i < 4; i++) k.tube("metal", C.rust, [[(r() - 0.5) * w * 0.6, 0.05, (r() - 0.5) * d * 0.6], [(r() - 0.5) * w, 0.3 + r() * 0.3, (r() - 0.5) * d]], 0.01, 5);
    k.tilt(0, 0.34, 0, 0.5, 0.4, 0.25, () => k.box("ceiling", "#c9c9c2", 0, 0, 0, w * 0.6, 0.06, d * 0.5, 0.01));
  },
  pallet(k, w, d, r) {
    for (let i = 0; i < 6; i++) k.box("metal", i % 2 ? C.wood : "#8a7050", 0, 0.11, -d / 2 + (d / 6) * (i + 0.5), w, 0.025, d / 6 - 0.04, 0.005);
    for (const x of [-1, 0, 1]) k.box("metal", C.wood, x * (w / 2 - 0.06), 0, 0, 0.1, 0.11, d, 0.006);
    // 자루 더미.
    for (let i = 0; i < 6; i++) {
      const row = Math.floor(i / 3);
      if (i === 5) break;
      k.at(-w / 2 + 0.34 + (i % 3) * 0.54 + row * 0.2, 0.15 + row * 0.17, (r() - 0.5) * 0.1, (r() - 0.5) * 0.4, () => k.ball("metal", "#9b9178", 0, 0.1, 0, 0.3, 0.38, 14));
    }
  },
  duct(k, w, d) {
    // 떨어져 내린 환기구.
    k.tilt(0, 0.28, 0, 0.18, 0.3, 0.12, () => {
      k.box("metal", C.steel, 0, -0.24, 0, w * 0.8, 0.46, d * 0.94, 0.01);
      for (let i = 0; i < 7; i++) k.tilt(0, -0.18 + i * 0.06, d * 0.48, 0.6, 0, 0, () => k.box("metal", C.dark, 0, 0, 0, w * 0.66, 0.05, 0.006, 0.002));
      for (const z of [-0.4, 0.4]) k.box("metal", C.steel, 0, -0.26, z * d, w * 0.84, 0.5, 0.03, 0.006);
    });
  },
  sink(k, w, d) {
    k.box("metal", C.white, 0, 0.72, 0, w, 0.16, d, 0.03);
    for (const x of [-0.25, 0.25]) {
      k.spin("metal", C.dark, x * w, 0.7, 0.03, [[0, 0.02], [0.16, 0.06], [0.2, 0.186]], 16);
      k.tube("metal", C.steel, [[x * w, 0.88, -d / 2 + 0.1], [x * w, 1.08, -d / 2 + 0.1], [x * w, 1.08, 0], [x * w, 1.0, 0.02]], 0.017, 7, false);
      k.tube("metal", C.steel, [[x * w, 0.7, 0], [x * w, 0.4, 0], [x * w, 0.4, -d / 2 + 0.02]], 0.025, 7, false);
      k.box("glass", "#92aaa4", x * w, 1.2, -d / 2 + 0.02, w * 0.4, 0.66, 0.012);
      k.box("metal", C.steel, x * w, 1.17, -d / 2 + 0.012, w * 0.43, 0.72, 0.012);
    }
  },
};
export function buildProp(k: Kit, p: Prop, seed: number) {
  const side = p.turn % 2 === 1;
  k.at(p.x + p.w / 2, 0, p.y + p.h / 2, (p.turn * Math.PI) / 2, () => BUILD[p.id](k, side ? p.h : p.w, side ? p.w : p.h, createRandom(seed * 7 + 3)));
}
export { C as PAINT };
