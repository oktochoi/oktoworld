import { DOORS } from "@/engines/scream/map";
import type { PlayOptions } from "./sound";
import type { ToneId } from "./tones";
import type { Placed, Pose, ToyId } from "./view";

/** 장면 하나의 한순간. */
export interface Shot {
  x: number;
  y: number;
  h?: number;
  yaw: number;
  pitch?: number;
  roll?: number;
  lit?: number;
  power?: number;
  lamps?: number;
  creature?: Omit<Partial<Pose>, "x" | "y" | "yaw"> & Pick<Pose, "x" | "y" | "yaw">;
  shade?: { x: number; y: number; yaw: number; alpha: number };
  toys?: Placed[];
  open?: Partial<Record<(typeof DOORS)[number]["id"], number>>;
  danger?: number;
  /** 잠깐 캄캄하게. */
  dark?: number;
}
export interface Cue {
  at: number;
  tone: ToneId;
  to?: PlayOptions;
}
export interface Scene {
  id: string;
  seconds: number;
  cues: readonly Cue[];
  shot(t: number, calm: boolean): Shot;
}
const clamp = (v: number) => Math.max(0, Math.min(1, v));
/** a초부터 b초까지 0에서 1로 부드럽게. */
const go = (t: number, a: number, b: number) => {
  const k = clamp((t - a) / (b - a));
  return k * k * (3 - 2 * k);
};
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const PI = Math.PI;
const toy = (id: ToyId, x: number, y: number, z = 0, more: Partial<Placed> = {}): Placed => ({ key: `${id}${more.key ?? ""}`, id, x, y, z, ...more });
/** 숨 쉬는 카메라. */
const breathe = (t: number) => ({ h: 1.32 + Math.sin(t * 1.7) * 0.012, roll: Math.sin(t * 0.9) * 0.006 });

export const SCARY: readonly Scene[] = [
  {
    id: "closer",
    seconds: 15,
    cues: [{ at: 3, tone: "click" }, { at: 6, tone: "click" }, { at: 9, tone: "click" }, { at: 11.6, tone: "groan", to: { x: 13, y: 12, volume: 0.8 } }, { at: 12.1, tone: "petals", to: { x: 13, y: 15.2, volume: 0.7 } }],
    shot(t, calm) {
      // 불이 나갔다 들어올 때마다 조금씩 가까워지는 그림자.
      const n = [3, 6, 9, 12].filter((a) => t > a).length;
      const dark = [3, 6, 9, 12].some((a) => t > a && t < a + (calm ? 0.7 : 0.45)) ? 1 : 0;
      const at = [6, 9, 11.8, 14][Math.min(3, n)];
      return { x: 13, y: 18.4, yaw: 0, ...breathe(t), lit: 1 - dark, lamps: 1 - dark * 0.92, dark, shade: n && n < 4 ? { x: 13.2, y: at, yaw: PI, alpha: 1 - dark } : undefined, creature: n === 4 ? { x: 13, y: 15.4, yaw: PI, ear: PI, open: go(t, 12.3, 13.4), rise: 1, speed: 0 } : undefined, danger: n / 5 };
    },
  },
  {
    id: "crossing",
    seconds: 14,
    cues: [{ at: 1, tone: "claw1", to: { x: 9, y: 20, volume: 0.6 } }, { at: 2, tone: "claw2", to: { x: 11, y: 20, volume: 0.6 } }, { at: 6.4, tone: "croak", to: { x: 24, y: 20, volume: 0.7 } }],
    shot(t) {
      // 가로 복도 끝을 지나가다 멈춘다. 그리고 이쪽을 듣는다.
      const y = t < 6 ? mix(25, 20, go(t, 1, 6)) : mix(20, 14, go(t, 11, 14));
      const moving = (t > 1 && t < 6) || t > 11.3;
      return { x: 15.6, y: 20.1, yaw: PI / 2, ...breathe(t), lit: 0.9, creature: { x: 23.6, y, yaw: 0, ear: t > 6 && t < 11 ? -PI / 2 : 0, open: go(t, 6.2, 7.2) * (1 - go(t, 10.4, 11)), speed: moving ? 1.1 : 0, rise: go(t, 6.6, 8) * (1 - go(t, 10, 11)) * 0.7 }, danger: go(t, 6, 8) * 0.6 };
    },
  },
  {
    id: "monitor",
    seconds: 15,
    cues: [{ at: 2, tone: "static", to: { x: 5, y: 3, volume: 0.4 } }, { at: 7, tone: "breath", to: { x: 5.4, y: 7, volume: 0.6 } }, { at: 11, tone: "petals", to: { x: 5.4, y: 7, volume: 0.6 } }],
    shot(t) {
      const back = go(t, 7.6, 10.4);
      return { x: 5, y: 4.6, yaw: mix(0, PI, back), pitch: mix(-0.2, 0, back), ...breathe(t), lit: mix(0.5, 0.95, back), creature: { x: 5.1, y: 6.5, yaw: 0, ear: 0, open: go(t, 10.8, 12), rise: 1, speed: 0 }, danger: go(t, 9, 11) };
    },
  },
  {
    id: "rush",
    seconds: 13,
    cues: [{ at: 3, tone: "shriek", to: { x: 24, y: 6, volume: 0.6 } }, { at: 9.5, tone: "breath", to: { x: 24, y: 19, volume: 0.6 } }],
    shot(t) {
      // 복도 끝에서 달려와 바로 앞에서 멈춘다.
      const y = mix(6.4, 19.4, clamp((t - 3.2) / 3.6));
      const run = t > 3.2 && t < 6.8;
      return { x: 24, y: 21.4, yaw: 0, ...breathe(t), lit: 1, creature: { x: 24, y, yaw: PI, ear: PI, open: run ? 1 : t > 6.8 ? 0.35 + 0.4 * go(t, 9, 10) : 0.1, rise: t > 6.8 ? go(t, 7, 8.5) : 0, speed: run ? 3.5 : 0 }, danger: go(t, 3, 5) };
    },
  },
  {
    id: "tanks",
    seconds: 14,
    cues: [{ at: 4, tone: "claw1", to: { x: 35, y: 8, volume: 0.5 } }, { at: 5.6, tone: "claw3", to: { x: 36, y: 8.6, volume: 0.5 } }, { at: 10, tone: "croak", to: { x: 34, y: 6, volume: 0.6 } }],
    shot(t) {
      const k = go(t, 1, 9);
      return { x: mix(29.8, 33, k), y: mix(8, 7.6, k), yaw: mix(mix(0.8, 1.15, k), 0.62, go(t, 8.6, 10)), ...breathe(t), lit: t > 8.6 && t < 9.5 ? 0 : 0.85, creature: { x: 34.4 + go(t, 10, 13) * 0.2, y: mix(9.3, 5, go(t, 4, 7)), yaw: t < 7 ? 0 : -PI / 2, ear: -1.9, open: go(t, 9.5, 11), rise: go(t, 9, 11), speed: t > 4 && t < 7 ? 1.3 : 0 }, danger: go(t, 9, 11) * 0.9 };
    },
  },
  {
    id: "corner",
    seconds: 13,
    cues: [{ at: 1, tone: "step1" }, { at: 2, tone: "step2" }, { at: 3, tone: "step3" }, { at: 4, tone: "step1" }, { at: 6.6, tone: "petals", to: { x: 13, y: 9, volume: 0.7 } }],
    shot(t) {
      // 모퉁이를 돌면 이미 서 있다.
      const k = go(t, 0.5, 5);
      const turn = go(t, 4.4, 6.4);
      return { x: mix(19.6, 15.3, k), y: 9.1, yaw: mix(-PI / 2, -PI / 2 - 0.15, turn), ...breathe(t * 1.4), lit: 1, creature: { x: 12.9, y: 9.3, yaw: PI / 2, ear: PI / 2, open: go(t, 6.6, 8), rise: 1, speed: 0 }, danger: go(t, 5, 7) };
    },
  },
  {
    id: "behind",
    seconds: 16,
    cues: [{ at: 1.5, tone: "claw2", to: { x: 6, y: 17, volume: 0.6 } }, { at: 3, tone: "claw1", to: { x: 6, y: 16.4, volume: 0.6 } }, { at: 9, tone: "drip", to: { x: 6, y: 12, volume: 0.6 } }, { at: 11.7, tone: "breath", to: { x: 6, y: 12.4, volume: 0.7 } }],
    shot(t) {
      // 뒤를 보면 아무것도 없다. 다시 앞을 보면 있다.
      const a = go(t, 4, 6) - go(t, 9, 11.4);
      return { x: 6, y: 14.2, yaw: a * PI, ...breathe(t * 1.2), h: 1.25, lit: 0.95, creature: t > 6.5 ? { x: 6, y: 12.5, yaw: PI, ear: PI, open: 0.25 + 0.75 * go(t, 11.6, 12.6), rise: 0.35, speed: 0 } : undefined, danger: go(t, 10.6, 12) };
    },
  },
  {
    id: "lift",
    seconds: 14,
    cues: [{ at: 1, tone: "motor", to: { x: 18.5, y: 2, volume: 0.3 } }, { at: 4.4, tone: "bell", to: { x: 18.5, y: 3, volume: 0.5 } }, { at: 5, tone: "gate", to: { x: 18.5, y: 3.4, volume: 0.5 } }, { at: 8, tone: "claw1", to: { x: 18.5, y: 2, volume: 0.6 } }],
    shot(t) {
      return { x: 18.5, y: 6.3, yaw: 0, ...breathe(t), lit: 0.95, open: { lift: go(t, 5, 6.8) }, creature: { x: 18.5, y: mix(1.9, 3.8, go(t, 8, 10)), yaw: PI, ear: PI, open: go(t, 6.6, 7.6), rise: mix(1, 0.4, go(t, 7.6, 9)), speed: t > 8 && t < 10 ? 1 : 0 }, danger: go(t, 6, 8) };
    },
  },
  {
    id: "door",
    seconds: 14,
    cues: [{ at: 2.4, tone: "creak", to: { x: 18.5, y: 10.5, volume: 0.6 } }, { at: 5.4, tone: "knock", to: { x: 18.5, y: 10, volume: 0.4 } }, { at: 8.4, tone: "creak", to: { x: 18.5, y: 10.5, volume: 0.6 } }, { at: 10.2, tone: "petals", to: { x: 18.4, y: 10.6, volume: 0.7 } }],
    shot(t) {
      return { x: 18.4, y: 13.2, yaw: 0, ...breathe(t), lit: 0.95, open: { lockersN: go(t, 2.4, 4.4) * 0.35 + go(t, 8.4, 9.8) * 0.65 }, creature: { x: 18.5, y: mix(8.6, 11, go(t, 9, 10.4)), yaw: PI, ear: PI, open: go(t, 10, 11), rise: 0.2, speed: t > 9 && t < 10.4 ? 1.7 : 0 }, danger: go(t, 9, 10.6) };
    },
  },
  {
    id: "ceiling",
    seconds: 14,
    cues: [{ at: 2, tone: "drip", to: { x: 31.8, y: 24, volume: 0.6 } }, { at: 5, tone: "vent", to: { x: 34, y: 25, volume: 0.45 } }, { at: 9.6, tone: "croak", to: { x: 34, y: 24.6, volume: 0.7 } }],
    shot(t) {
      // 소리 난 쪽을 비추면 발전기 뒤에서 일어선다.
      const k = go(t, 5.2, 7.4);
      return { x: 31.4, y: 26.2, yaw: mix(-0.5, 0.85, k), pitch: mix(-0.1, 0.02, k), ...breathe(t), lit: 1, creature: { x: 34.4, y: 24.2, yaw: -2.4, ear: -2.5, open: go(t, 9.4, 10.6), rise: go(t, 7.6, 9.6), speed: 0 }, danger: go(t, 8, 10) };
    },
  },
];

const beat = (t: number, s: number) => Math.sin(t * PI * 2 * s);
export const FUNNY: readonly Scene[] = [
  {
    id: "party",
    seconds: 12,
    cues: [2, 2.7, 3.4, 4.1, 4.8].map((at): Cue => ({ at, tone: "boing", to: { volume: 0.18, rate: 0.9 + (at % 1) * 0.5 } })).concat([{ at: 7.4, tone: "quack", to: { volume: 0.35 } }, { at: 9, tone: "fizz", to: { volume: 0.2 } }]),
    shot(t) {
      // 고깔을 쓰고 아주 진지하게 지나가다 멈춰 이쪽을 본다.
      const x = mix(15.4, 18.6, go(t, 1, 5.4));
      const look = go(t, 6, 7);
      return { x: 18.6, y: 17.2, yaw: 0, ...breathe(t), lit: 0.8, power: 1, creature: { x, y: 13.6, yaw: mix(PI / 2, PI, look), ear: mix(PI / 2, PI, look), open: 0.2 + 0.8 * go(t, 7.3, 7.6), speed: t > 1 && t < 5.4 ? 0.9 : 0, rise: look }, toys: [{ ...toy("hat", x + 0.1, 13.6, 0), key: "crown" }] };
    },
  },
  {
    id: "banana",
    seconds: 12,
    cues: [{ at: 3.5, tone: "slide", to: { volume: 0.35 } }, { at: 4.6, tone: "shut", to: { volume: 0.5 } }, { at: 4.8, tone: "vent", to: { volume: 0.25 } }, { at: 8.4, tone: "rim", to: { volume: 0.35 } }],
    shot(t) {
      // 바나나 껍질을 밟고 빙글빙글 돌며 옆을 스쳐 지나간다. 잠시 뒤 아무 일 없던 척 뒷걸음으로 돌아온다.
      const slip = clamp((t - 3.4) / 1.5);
      const back = t > 6.8;
      const y = t < 3.4 ? mix(4.6, 8.6, clamp((t - 0.5) / 2.9)) : back ? mix(13.2, 9.8, go(t, 6.8, 9)) : mix(8.6, 15.4, slip);
      return { x: 24.3, y: 12.8, h: 1.1, yaw: -0.08, lit: 0.85, power: 1, creature: { x: 23.75, y, yaw: PI + (back ? 0 : slip * PI * 4), ear: PI + (back ? (1 - go(t, 9.2, 9.8)) * 1.2 : slip * PI * 4), open: back ? go(t, 9.8, 10.1) * 0.5 : t > 3.4 ? 1 : 0.1, speed: back ? (t < 9 ? 0.9 : 0) : t < 3.4 ? 1.3 : 0.1, rise: back ? 0.8 : t > 3.4 ? slip * 0.6 : 0 }, toys: [toy("banana", 23.8, t < 3.4 ? 8.9 : mix(8.9, 15.4, slip), 0, { yaw: slip * 14, scale: 1.3 })] };
    },
  },
  {
    id: "singer",
    seconds: 13,
    cues: [{ at: 1.2, tone: "click", to: { volume: 0.4 } }, { at: 3.4, tone: "breath", to: { volume: 0.4 } }, { at: 6.2, tone: "quack", to: { volume: 0.4 } }, { at: 7.4, tone: "quack", to: { volume: 0.4, rate: 1.2 } }, { at: 7.7, tone: "quack", to: { volume: 0.4, rate: 1.35 } }, { at: 9.6, tone: "honk", to: { volume: 0.3 } }],
    shot(t) {
      // 마이크 앞에서 목을 가다듬고, 숨을 크게 들이쉬고, 꽥.
      const sing = [6.2, 7.4, 7.7, 9.6].some((a) => t > a && t < a + 0.35) ? 1 : 0;
      return { x: 18.5, y: 17.4, yaw: 0, lit: 1, power: 1, lamps: 0.55, creature: { x: 18.6, y: 14, yaw: PI, ear: PI + Math.sin(t) * 0.2, open: 0.15 + sing * 0.85 + 0.35 * go(t, 3.4, 5.6) * (t < 6.2 ? 1 : 0), speed: 0, rise: 0.55 + 0.45 * go(t, 3.4, 5.6) }, toys: [toy("mic", 18.6, 15.2)] };
    },
  },
  {
    id: "ducks",
    seconds: 13,
    cues: [2.4, 3.1, 3.8, 4.5, 5.2, 5.9].map((at, i): Cue => ({ at, tone: "quack", to: { volume: 0.2, rate: 1 + i * 0.09 } })).concat([{ at: 9.4, tone: "quack", to: { volume: 0.3, rate: 0.55 } }]),
    shot(t) {
      // 오리들이 줄지어 따라간다. 마지막 하나는 아주 크다.
      const y = mix(3.6, 19, clamp((t - 0.6) / 11));
      return { x: 24.4, y: 12.4, h: 0.8, yaw: -0.1, pitch: -0.03, lit: 0.8, power: 1, creature: { x: 23.7, y, yaw: PI, ear: PI, open: 0.25, speed: t > 0.6 && t < 11.6 ? 1.4 : 0, rise: 0 }, toys: [1, 2, 3, 4, 5, 6].map((i) => ({ ...toy("duck", 23.7, y - 1 - i * 0.6 - (i === 6 ? 0.7 : 0), Math.abs(beat(t + i * 0.13, 2)) * 0.07), key: `duck${i}`, roll: beat(t + i * 0.2, 2) * 0.14, scale: i === 6 ? 3.4 : 0.95 })).filter((d) => d.y > 3) };
    },
  },
  {
    id: "disguise",
    seconds: 13,
    cues: [{ at: 4.6, tone: "claw1", to: { volume: 0.3 } }, { at: 6.2, tone: "claw2", to: { volume: 0.3 } }, { at: 9.4, tone: "honk", to: { volume: 0.25 } }],
    shot(t) {
      // 고깔을 뒤집어쓰고 안전 표지인 척. 눈을 돌릴 때마다 조금 가까워진다.
      const away = (a: number) => Math.sin(clamp((t - a) / 1.4) * PI);
      const turn = away(3.6) + away(6.4);
      const n = (t > 4.3 ? 1 : 0) + (t > 7.1 ? 1 : 0);
      const y = [8, 10.4, 12.6][n];
      return { x: 24, y: 15.4, yaw: turn * -0.9, ...breathe(t), lit: 0.85, power: 1, creature: { x: 24, y, yaw: PI, ear: PI + (t > 8.6 ? Math.sin(t * 9) * 0.2 : 0), open: 0, speed: 0, rise: 0.9 }, toys: [{ ...toy("cone", 24, y), key: "crown", scale: 1.15 }, toy("cone", 23.3, y + 0.2, 0, { key: 1 }), toy("cone", 24.7, y + 0.15, 0, { key: 2 })] };
    },
  },
  {
    id: "pie",
    seconds: 11,
    cues: [{ at: 3.4, tone: "slide", to: { volume: 0.3, rate: 1.4 } }, { at: 4.2, tone: "claw1", to: { volume: 0.7 } }, { at: 7.2, tone: "quack", to: { volume: 0.3, rate: 0.7 } }, { at: 8.2, tone: "rim", to: { volume: 0.3 } }],
    shot(t) {
      // 어디선가 날아온 파이.
      const fly = clamp((t - 3.4) / 0.8);
      return { x: 31, y: 9.6, yaw: 0.3, ...breathe(t), lit: 0.85, power: 1, creature: { x: 32.2, y: 9.0 - 1.9, yaw: PI + 0.35, ear: PI + 0.35, open: fly < 1 ? 0.1 + go(t, 2, 3) * 0.6 : 0.1 + 0.9 * go(t, 7.1, 7.4), speed: 0, rise: 0.4 }, toys: [fly < 1 ? toy("pie", mix(29.6, 31.98, fly), mix(9.6, 7.7, fly), 1.2 + Math.sin(fly * PI) * 0.6, { pitch: fly * 5, key: "fly" }) : { ...toy("pie", 32, 7.7), key: "crown", pitch: 1.2, scale: 1.5 }] };
    },
  },
  {
    id: "waltz",
    seconds: 14,
    cues: [{ at: 0.6, tone: "waltz", to: { volume: 0.45 } }, { at: 11.8, tone: "locked", to: { volume: 0.4 } }],
    shot(t) {
      // 대걸레와 춤춘다. 보고 있는 걸 알아채면 청소하는 척.
      const a = t < 11 ? (t * PI * 2) / 4 : (11 * PI * 2) / 4;
      const [x, y] = [18.7 + Math.sin(a * 0.5) * 0.7, 15.2 + Math.cos(a * 0.5) * 0.35];
      const stop = go(t, 11, 11.6);
      return { x: 18.6, y: 17.55, h: 1.25, yaw: 0, lit: 0.7, power: 1, creature: { x, y, yaw: mix(a, Math.round(a / (PI * 2)) * PI * 2 + PI / 2, stop), ear: stop ? PI : a, open: 0.4 + 0.2 * beat(t, 0.98) + stop * 0.3, speed: stop ? 0 : 0.8, rise: 0.75 - stop * 0.4 }, toys: [toy("mop", x + Math.sin(a) * 0.62, y - Math.cos(a) * 0.62, 0, { roll: stop ? 0.3 * beat(t, 1.6) : Math.sin(a) * 0.12 }), toy("radio", 20.7, 17.4, 0.88, { yaw: 0 })] };
    },
  },
  {
    id: "crowd",
    seconds: 12,
    cues: [{ at: 2.6, tone: "bell", to: { volume: 0.4 } }, { at: 3.2, tone: "gate", to: { volume: 0.4 } }, { at: 6.4, tone: "quack", to: { volume: 0.35 } }, { at: 8, tone: "gate", to: { volume: 0.4 } }, { at: 10, tone: "quack", to: { volume: 0.12, rate: 1.3 } }],
    shot(t) {
      // 승강기가 열리면 오리로 꽉 찼고, 녀석도 끼어 있다. 자리가 없다.
      return { x: 18.5, y: 6.2, yaw: 0, ...breathe(t), lit: 0.9, power: 1, open: { lift: go(t, 3.2, 4.8) * (1 - go(t, 8, 9.6)) }, creature: { x: 18.5, y: 1.9, yaw: PI, ear: PI, open: 0.1 + go(t, 6.3, 6.6) * 0.5, speed: 0, rise: 1 }, toys: Array.from({ length: 11 }, (_, i) => ({ ...toy("duck", 17.25 + (i % 6) * 0.5, 2.25 + Math.floor(i / 6) * 0.42 + (i % 2) * 0.08, Math.max(0, beat(t + i * 0.31, 1.1)) * 0.03), key: `duck${i}`, yaw: (i % 3) * 0.2 - 0.2, scale: 1.1 + (i % 4) * 0.35 })) };
    },
  },
];
