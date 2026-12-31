import type { Synth } from "@/engines/audio/synth";
import type { Happening } from "@/engines/airport/shift";

export function createSound(synth: Synth) {
  const notes = (list: readonly number[], gap: number, base: number, o: { type?: OscillatorType; volume?: number; duration?: number } = {}) => list.forEach((n, i) => synth.tone(base * 2 ** (n / 12), { delay: i * gap, duration: o.duration ?? 0.3, type: o.type ?? "triangle", volume: o.volume ?? 0.09 }));
  const stamp = () => {
    synth.noise({ duration: 0.1, volume: 0.34, frequency: 260, slideTo: 90, sharpness: 0.6 });
    synth.tone(120, { duration: 0.12, volume: 0.2, slideTo: 60 });
  };
  return {
    hear(e: Happening) {
      switch (e.type) {
        case "enter":
          synth.noise({ duration: 0.9, volume: 0.05, frequency: 420, slideTo: 620, sharpness: 1.4, attack: 0.2 });
          break;
        case "scanned":
          synth.tone(1180, { duration: 0.07, type: "square", volume: 0.025 });
          synth.tone(1570, { delay: 0.08, duration: 0.09, type: "square", volume: 0.022 });
          break;
        case "opening":
          synth.noise({ duration: 0.5, volume: 0.14, frequency: 1400, slideTo: 3800, sharpness: 2.5 });
          break;
        case "opened":
          synth.noise({ duration: 0.12, volume: 0.2, frequency: 500, slideTo: 260, sharpness: 1 });
          break;
        case "judged":
          stamp();
          if (e.correct) {
            const up = Math.min(12, e.streak);
            notes(e.streak % 5 === 0 ? [0, 4, 7, 12, 16] : [0, 4, 7], 0.055, 523 * 2 ** (up / 24), { volume: 0.07 });
            if (e.tip) synth.tone(2093, { delay: 0.26, duration: 0.25, type: "triangle", volume: 0.05 });
          } else notes([0, -1, -5], 0.13, 247, { type: "sawtooth", volume: 0.04, duration: 0.24 });
          break;
        case "complaint":
        case "walkaway":
          synth.tone(320, { duration: 0.18, type: "triangle", volume: 0.07, slideTo: 200 });
          synth.tone(250, { delay: 0.17, duration: 0.3, type: "triangle", volume: 0.07, slideTo: 150 });
          break;
        case "coffee":
          synth.noise({ duration: 0.7, volume: 0.08, frequency: 900, slideTo: 500, sharpness: 3 });
          notes([0, 7], 0.12, 392);
          break;
        case "sniff":
          [0, 0.14, 0.28].forEach((delay) => synth.noise({ delay, duration: 0.08, volume: 0.12, frequency: 1800, slideTo: 2600, sharpness: 3 }));
          if (e.key !== null) synth.tone(420, { delay: 0.5, duration: 0.12, type: "sawtooth", volume: 0.06, slideTo: 300 });
          break;
        case "named":
          notes([0, 5], 0.06, 880, { volume: 0.05, duration: 0.12 });
          break;
        case "tap":
          synth.tone(260, { duration: 0.09, type: "triangle", volume: 0.12, slideTo: 420 });
          break;
        case "fixed":
        case "caught":
          notes([0, 4, 7, 12], 0.07, 440);
          break;
        case "card":
        case "call":
          notes([7, 3, 0], 0.2, 523, { volume: 0.08, duration: 0.5 });
          break;
        case "solved":
          notes([0, 7, 12, 16], 0.08, 587, { volume: 0.06 });
          break;
        case "rule":
          notes([0, 0, 7], 0.11, 660, { type: "square", volume: 0.025, duration: 0.1 });
          break;
        case "closing":
          notes([12, 7, 4, 0], 0.24, 392, { volume: 0.09, duration: 0.6 });
          break;
      }
    },
    /** 근무 시작을 알리는 안내 방송의 종. */
    chime: () => notes([0, 4, 7, 12], 0.22, 392, { volume: 0.09, duration: 0.7 }),
    pick: () => synth.tone(520, { duration: 0.06, type: "triangle", volume: 0.07, slideTo: 660 }),
    flip: () => synth.noise({ duration: 0.16, volume: 0.09, frequency: 900, slideTo: 2200, sharpness: 1.4 }),
    coin: (i = 0) => synth.tone(988 * 2 ** ((i % 5) / 12), { duration: 0.1, type: "triangle", volume: 0.07 }),
    total: () => notes([0, 4, 7, 12, 16, 19], 0.06, 523, { volume: 0.07 }),
    buy() {
      notes([0, 7], 0.07, 784, { volume: 0.08 });
      synth.noise({ delay: 0.12, duration: 0.2, volume: 0.1, frequency: 3400, sharpness: 2 });
    },
    promote() {
      stamp();
      notes([0, 0, 0, 5, 4, 5, 9, 12], 0.15, 392, { volume: 0.1, duration: 0.42 });
      notes([-12, -8, -5, -3], 0.3, 392, { volume: 0.07, duration: 0.7 });
    },
    stamp,
  };
}
export type Sound = ReturnType<typeof createSound>;
