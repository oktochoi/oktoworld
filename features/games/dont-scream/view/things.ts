import type { ItemId } from "@/engines/scream/items";
import type { Kit } from "./kit";
import { PAINT as C } from "./props";

/** 손에 쥐는 물건과 웃긴 장면의 소품. 바닥이 0이고 가운데가 원점이다. */
export type ToyId = "hat" | "duck" | "banana" | "radio" | "cup" | "mop" | "mic" | "cone" | "pie" | "ball" | "sign";
const THINGS: Record<ItemId | ToyId, (k: Kit) => void> = {
  light(k) {
    k.at(0, 0.04, 0, 0.7, () => {
      k.cyl("metal", C.yellow, 0, 0, 0, 0.034, 0.2, { axis: "x", seg: 16 });
      k.cyl("metal", C.dark, 0.13, 0, 0, 0.036, 0.07, { axis: "x", top: 0.056, seg: 18 });
      k.cyl("lamp", "#fff0cf", 0.166, 0, 0, 0.046, 0.006, { axis: "x", seg: 18 });
      k.box("metal", C.red, 0, 0.03, 0, 0.035, 0.012, 0.02, 0.004);
      for (let i = 0; i < 4; i++) k.ring("metal", C.dark, -0.07 + i * 0.02, 0, 0, 0.035, 0.003, "x");
    });
  },
  card(k) {
    k.at(0, 0.004, 0, 0.5, () => {
      k.box("metal", "#e6e2d2", 0, 0, 0, 0.14, 0.006, 0.09, 0.002);
      k.box("lamp", "#2fae83", 0, 0.004, -0.028, 0.138, 0.003, 0.022, 0.001);
      k.box("metal", C.dark, -0.04, 0.005, 0.014, 0.035, 0.003, 0.04, 0.001);
      k.tube("metal", C.red, [[0.06, 0.004, 0.02], [0.14, 0.004, 0.09], [0.05, 0.004, 0.17], [-0.09, 0.004, 0.12], [-0.02, 0.004, 0.06], [0.06, 0.004, 0.02]], 0.004, 5);
    });
  },
  part(k) {
    k.cyl("metal", C.copper, 0, 0, 0, 0.08, 0.14, { seg: 20 });
    for (let i = 0; i < 7; i++) k.ring("metal", "#c98a5a", 0, 0.014 + i * 0.019, 0, 0.082, 0.007);
    k.cyl("metal", C.steel, 0, -0.0, 0, 0.026, 0.2);
    k.cyl("metal", C.steel, 0, 0.14, 0, 0.09, 0.016, { seg: 8 });
    for (let i = 0; i < 3; i++) k.at(0, 0, 0, i * 2.09, () => k.cyl("metal", C.yellow, 0.06, 0.156, 0, 0.012, 0.02, { seg: 6 }));
  },
  key(k) {
    k.at(0, 0.006, 0, 0.9, () => {
      k.ring("metal", C.yellow, -0.05, 0, 0, 0.026, 0.006);
      k.box("metal", C.yellow, 0.02, -0.005, 0, 0.11, 0.009, 0.011, 0.003);
      for (const x of [0.045, 0.065]) k.box("metal", C.yellow, x, -0.005, 0.013, 0.01, 0.009, 0.018, 0.002);
      k.box("metal", C.red, -0.12, -0.005, 0.01, 0.07, 0.008, 0.035, 0.003);
    });
  },
  battery(k) {
    for (const z of [-0.028, 0.028]) {
      k.cyl("metal", C.dark, 0, 0.026, z, 0.025, 0.1, { axis: "x" });
      k.cyl("metal", C.copper, 0.036, 0.026, z, 0.0255, 0.03, { axis: "x" });
      k.cyl("metal", C.steel, 0.056, 0.026, z, 0.009, 0.01, { axis: "x" });
    }
  },
  lure(k) {
    k.cyl("metal", C.red, 0, 0, 0, 0.075, 0.09, { seg: 20 });
    k.ball("metal", C.steel, 0, 0.09, 0, 0.07, 0.6, 18);
    k.ball("lamp", "#ffb02e", 0, 0.128, 0, 0.022);
    for (let i = 0; i < 8; i++) k.at(0, 0.045, 0, i * 0.785, () => k.box("metal", C.dark, 0, -0.025, 0.074, 0.018, 0.05, 0.008, 0.002));
    k.tube("metal", C.steel, [[0.05, 0.1, 0], [0.075, 0.26, 0]], 0.004, 5);
  },
  bottle(k) {
    k.spin("glass", "#7fae7a", 0, 0, 0, [[0, 0.004], [0.04, 0.004], [0.043, 0.02], [0.043, 0.16], [0.032, 0.2], [0.016, 0.23], [0.016, 0.28], [0.02, 0.285], [0.02, 0.297]], 18);
    k.cyl("metal", "#cfc6a6", 0, 0.06, 0, 0.0436, 0.08, { seg: 18, open: true });
  },
  jammer(k) {
    k.box("metal", C.dark, 0, 0, 0, 0.16, 0.06, 0.11, 0.012);
    for (const x of [-0.05, 0, 0.05]) k.tube("metal", C.steel, [[x, 0.05, -0.03], [x * 1.2, 0.22, -0.035]], 0.006, 6);
    k.box("lamp", "#5bd1ff", -0.045, 0.058, 0.03, 0.03, 0.006, 0.012, 0.002);
    k.cyl("metal", C.red, 0.04, 0.058, 0.028, 0.014, 0.012);
  },
  flare(k) {
    k.at(0, 0.02, 0, 1.1, () => {
      k.cyl("metal", C.red, 0, 0, 0, 0.018, 0.2, { axis: "x" });
      k.cyl("lamp", "#ff6a3a", 0.11, 0, 0, 0.017, 0.03, { axis: "x" });
      k.cyl("metal", C.yellow, -0.09, 0, 0, 0.02, 0.03, { axis: "x" });
    });
  },
  map(k) {
    k.sign("map", 0, 0.006, 0, 0.34, 0.25, { flat: true, roll: 0.3 });
  },
  detector(k) {
    k.box("metal", C.yellow, 0, 0, 0, 0.09, 0.05, 0.17, 0.014);
    k.box("lamp", "#7dffb0", 0, 0.049, -0.035, 0.06, 0.004, 0.05, 0.001);
  },
  note(k) {
    k.sign("paper", 0, 0.008, 0, 0.23, 0.31, { flat: true, roll: -0.35, color: "#ffffff" });
  },
  radio(k) {
    k.box("metal", C.wood, 0, 0, 0, 0.36, 0.22, 0.12, 0.02);
    k.cyl("metal", C.rubber, -0.09, 0.11, 0.062, 0.075, 0.012, { axis: "z", seg: 20 });
    for (let i = 0; i < 4; i++) k.ring("metal", C.steel, -0.09, 0.11, 0.07, 0.02 + i * 0.017, 0.002, "z");
    k.box("lamp", "#ffc26a", 0.09, 0.14, 0.061, 0.12, 0.034, 0.006, 0.002);
    for (const x of [0.05, 0.13]) k.cyl("metal", C.cream, x, 0.06, 0.066, 0.02, 0.018, { axis: "z" });
    k.tube("metal", C.steel, [[0.14, 0.21, -0.03], [0.24, 0.52, -0.05]], 0.004, 5);
    k.tube("metal", C.steel, [[-0.14, 0.21, 0], [-0.1, 0.27, 0], [0.1, 0.27, 0], [0.14, 0.21, 0]], 0.008, 6);
  },
  // 웃긴 장면
  hat(k) {
    k.cyl("metal", "#e0607a", 0, 0, 0, 0.13, 0.32, { top: 0.004, seg: 22 });
    for (let i = 0; i < 9; i++) k.at(0, 0, 0, i * 2.4, () => k.ball("lamp", ["#ffd84a", "#7fe0ff", "#ffffff"][i % 3], 0.012 + 0.112 * (1 - i / 9.4), 0.03 + i * 0.03, 0, 0.013, 1, 8));
    k.ball("lamp", "#ffe37a", 0, 0.33, 0, 0.035);
    k.ring("metal", "#f3efe2", 0, 0.01, 0, 0.13, 0.014);
  },
  duck(k) {
    const y = "#ffd23f";
    k.ball("metal", y, 0, 0.1, 0, 0.13, 0.78, 20);
    k.ball("metal", y, 0, 0.24, 0.07, 0.085, 1, 18);
    k.tilt(0, 0.23, 0.15, 1.45, 0, 0, () => k.cyl("metal", "#ff8a2b", 0, 0, 0, 0.034, 0.055, { top: 0.02 }));
    for (const s of [-1, 1]) {
      k.ball("metal", "#17191a", s * 0.045, 0.27, 0.135, 0.013, 1, 8);
      k.tilt(s * 0.115, 0.12, -0.02, 0.2, 0, s * -0.3, () => k.ball("metal", "#f2bd24", 0, 0, 0, 0.06, 0.55, 12));
    }
    k.tilt(0, 0.12, -0.13, -0.7, 0, 0, () => k.cyl("metal", y, 0, 0, 0, 0.045, 0.08, { top: 0.008 }));
  },
  banana(k) {
    for (let i = 0; i < 4; i++) k.at(0, 0.01, 0, i * 1.57, () => k.tube("metal", "#f0cf45", [[0, 0.05, 0], [0.07, 0.04, 0], [0.15, 0.005, 0.01], [0.2, 0.012, 0.02]], 0.02, 6));
    k.tube("metal", "#6e5a2a", [[0, 0.05, 0], [0.012, 0.11, 0]], 0.013, 6);
  },
  cup(k) {
    k.spin("metal", "#f1ead6", 0, 0, 0, [[0, 0.004], [0.035, 0.004], [0.052, 0.1], [0.047, 0.1], [0.032, 0.012]], 18);
    k.cyl("metal", "#4a2f1d", 0, 0.08, 0, 0.044, 0.004);
    k.ring("metal", "#f1ead6", 0.062, 0.05, 0, 0.026, 0.007, "z");
  },
  mop(k) {
    k.cyl("metal", C.wood, 0, 0.12, 0, 0.014, 1.35);
    k.box("metal", C.steel, 0, 0.1, 0, 0.2, 0.05, 0.05);
    for (let i = 0; i < 18; i++) k.tube("metal", i % 3 ? "#d9d3c0" : "#b9b29a", [[-0.09 + i * 0.0105, 0.12, 0], [-0.13 + i * 0.015, 0.05, 0.06 * Math.sin(i * 2.1)], [-0.18 + i * 0.021, 0.012, 0.12 * Math.sin(i * 1.7)]], 0.011, 5);
  },
  mic(k) {
    k.cyl("metal", C.dark, 0, 0, 0, 0.15, 0.025, { seg: 24 });
    k.cyl("metal", C.steel, 0, 0.02, 0, 0.012, 1.22);
    k.tilt(0, 1.24, 0, -0.5, 0, 0, () => {
      k.cyl("metal", C.dark, 0, 0, 0, 0.022, 0.16, { top: 0.03 });
      k.ball("metal", "#c8cdca", 0, 0.19, 0, 0.045, 1.1, 16);
    });
  },
  cone(k) {
    k.box("metal", "#e0662b", 0, 0, 0, 0.34, 0.03, 0.34, 0.01);
    k.cyl("metal", "#e0662b", 0, 0.03, 0, 0.13, 0.46, { top: 0.028, seg: 20 });
    k.cyl("metal", "#f2f0e6", 0, 0.19, 0, 0.0945, 0.1, { top: 0.0725, seg: 20 });
  },
  pie(k) {
    k.cyl("metal", C.steel, 0, 0, 0, 0.11, 0.03, { top: 0.15, seg: 22 });
    k.ball("metal", "#fff6e2", 0, 0.05, 0, 0.135, 0.5, 18);
    k.ball("metal", "#d4304a", 0, 0.13, 0, 0.026);
  },
  ball(k) {
    k.ball("metal", "#d9503f", 0, 0.13, 0, 0.13, 1, 22);
    k.ring("metal", "#f3efe2", 0, 0.13, 0, 0.131, 0.007, "x");
    k.ring("metal", "#f3efe2", 0, 0.13, 0, 0.131, 0.007, "z");
  },
  sign(k) {
    k.box("metal", C.wood, 0, 0, 0, 0.03, 0.9, 0.03);
    k.box("metal", C.cream, 0, 0.62, 0, 0.7, 0.52, 0.03, 0.01);
    k.sign("quiet", 0, 0.88, 0.017, 0.36, 0.48);
  },
};
export const buildThing = (k: Kit, id: ItemId | ToyId) => THINGS[id](k);
