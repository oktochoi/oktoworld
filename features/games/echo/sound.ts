import type { Synth } from "@/engines/audio/synth";

/** 콤보가 이어질수록 한 음씩 올라간다. 다섯 음만 쓰므로 어느 순서로 겹쳐도 어울린다. */
const SCALE = [523.25, 587.33, 659.25, 783.99, 880];
const note = (n: number) => SCALE[n % 5] * 2 ** Math.min(1, Math.floor(n / 5));

export const createSound = (synth: Synth) => ({
  gem(combo: number) {
    const f = note(Math.min(9, combo - 1));
    synth.tone(f, { duration: 0.16, type: "triangle", volume: 0.11 });
    synth.tone(f * 2, { delay: 0.04, duration: 0.2, volume: 0.05 });
  },
  rare() {
    [0, 2, 4, 7].forEach((n, i) => synth.tone(note(n), { delay: i * 0.055, duration: 0.3, type: "triangle", volume: 0.1 }));
  },
  near() {
    synth.noise({ duration: 0.2, volume: 0.16, frequency: 1400, slideTo: 3600, sharpness: 2.5 });
    synth.tone(1174.66, { delay: 0.03, duration: 0.12, volume: 0.05 });
  },
  dash() {
    synth.noise({ duration: 0.22, volume: 0.24, frequency: 700, slideTo: 2600, sharpness: 0.9 });
  },
  dashReady() {
    synth.tone(987.77, { duration: 0.08, volume: 0.035 });
  },
  /** 새 분신까지 3, 2, 1. */
  tick(left: number) {
    synth.tone(left === 1 ? 392 : 329.63, { duration: 0.1, type: "square", volume: 0.03 });
  },
  echo() {
    synth.tone(196, { duration: 0.7, type: "sawtooth", volume: 0.05, slideTo: 98 });
    synth.tone(392, { delay: 0.05, duration: 0.5, volume: 0.09, slideTo: 196 });
    synth.tone(392, { delay: 0.25, duration: 0.5, volume: 0.045, slideTo: 196 });
    synth.tone(392, { delay: 0.45, duration: 0.5, volume: 0.02, slideTo: 196 });
  },
  item() {
    synth.tone(659.25, { duration: 0.14, type: "triangle", volume: 0.1 });
    synth.tone(987.77, { delay: 0.08, duration: 0.3, type: "triangle", volume: 0.1 });
  },
  shield() {
    synth.noise({ duration: 0.4, volume: 0.25, frequency: 3200, slideTo: 900, sharpness: 3 });
    synth.tone(220, { duration: 0.3, type: "triangle", volume: 0.12, slideTo: 440 });
  },
  erase() {
    synth.tone(880, { duration: 0.45, type: "triangle", volume: 0.1, slideTo: 110 });
  },
  warn() {
    synth.tone(233.08, { duration: 0.16, type: "square", volume: 0.035 });
    synth.tone(233.08, { delay: 0.22, duration: 0.16, type: "square", volume: 0.035 });
  },
  blast() {
    synth.noise({ duration: 0.5, volume: 0.2, frequency: 260, slideTo: 90, sharpness: 0.8 });
  },
  death() {
    synth.noise({ duration: 0.3, volume: 0.3, frequency: 500, slideTo: 120, sharpness: 0.7 });
    synth.tone(330, { duration: 0.7, type: "triangle", volume: 0.16, slideTo: 70 });
  },
  best() {
    [0, 2, 4, 5, 7].forEach((n, i) => synth.tone(note(n), { delay: 0.1 + i * 0.09, duration: 0.4, type: "triangle", volume: 0.1 }));
  },
  count(last: boolean) {
    synth.tone(last ? 783.99 : 523.25, { duration: last ? 0.3 : 0.12, type: "triangle", volume: 0.09 });
  },
});
export type Sound = ReturnType<typeof createSound>;
