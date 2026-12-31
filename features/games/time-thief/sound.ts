import type { Synth } from "@/engines/audio/synth";
import type { Event, Sim } from "@/engines/heist/sim";
import { G } from "@/engines/heist/state";

/** 화면의 왼쪽과 오른쪽에서 들리게 하고, 멀수록 작게 한다. */
const place = (e: { x: number; y: number }, sim: Sim) => {
  const [dx, dy] = [e.x - sim.s[G.x], e.y - sim.s[G.y]];
  return { pan: Math.max(-0.8, Math.min(0.8, (dx - dy) * 0.11)), near: 1 / (1 + (dx * dx + dy * dy) * 0.035) };
};
export function createSound(synth: Synth) {
  let foot = 0;
  let wind = 0;
  return {
    hear(list: readonly Event[], sim: Sim) {
      for (const e of list) {
        const { pan, near } = place(e, sim);
        const n = (o: Parameters<Synth["noise"]>[0]) => synth.noise({ pan, ...o, volume: (o?.volume ?? 0.1) * near });
        const t = (hz: number, o: Parameters<Synth["tone"]>[1]) => synth.tone(hz, { ...o, volume: (o?.volume ?? 0.1) * near });
        switch (e.kind) {
          case "step": {
            foot ^= 1;
            const soft = sim.carpet(e.x, e.y);
            const loud = e.n ? 1 : 0.35;
            if (soft) n({ duration: 0.07, volume: 0.09 * loud, frequency: 260 + foot * 40, sharpness: 0.8 });
            else {
              n({ duration: 0.035, volume: 0.11 * loud, frequency: 2300 + foot * 300, sharpness: 2.2 });
              t(190 + foot * 18, { duration: 0.045, type: "triangle", volume: 0.05 * loud });
            }
            break;
          }
          case "dash":
            n({ duration: 0.24, volume: 0.2, frequency: 700, slideTo: 2600, sharpness: 1.2 });
            break;
          case "gem":
            [0, 4, 7, 12, 16].forEach((s, i) => t(740 * 2 ** (s / 12), { delay: i * 0.055, duration: 0.35, type: "triangle", volume: 0.09 }));
            n({ duration: 0.4, volume: 0.05, frequency: 6800, sharpness: 5 });
            break;
          case "relic":
            [0, 7, 12, 19, 24].forEach((s, i) => t(440 * 2 ** (s / 12), { delay: i * 0.1, duration: 0.7, type: "sine", volume: 0.1 }));
            break;
          case "crystal":
            [0, 5, 9, 14].forEach((s, i) => t(1175 * 2 ** (s / 12), { delay: i * 0.05, duration: 0.3, type: "sine", volume: 0.07 }));
            break;
          case "key":
          case "unlock":
            for (const d of [0, 0.07, 0.15]) n({ delay: d, duration: 0.05, volume: 0.16, frequency: 3400, sharpness: 9 });
            break;
          case "press":
            t(150, { duration: 0.12, type: "square", volume: 0.06, slideTo: 95 });
            t(880, { delay: 0.05, duration: 0.18, type: "sine", volume: 0.07 });
            break;
          case "release":
            t(110, { duration: 0.12, type: "square", volume: 0.05, slideTo: 165 });
            break;
          case "switch":
          case "mirror":
            n({ duration: 0.05, volume: 0.2, frequency: 1500, sharpness: 6 });
            t(520, { delay: 0.03, duration: 0.14, type: "triangle", volume: 0.09, slideTo: 780 });
            break;
          case "tick":
            t(1400, { duration: 0.04, type: "square", volume: 0.05 });
            t(196, { delay: 0.05, duration: 0.9, type: "sine", volume: 0.13 });
            break;
          case "deny":
            for (const d of [0, 0.1]) t(150, { delay: d, duration: 0.08, type: "square", volume: 0.06 });
            break;
          case "door":
          case "shut":
            n({ duration: 0.55, volume: 0.17, frequency: e.kind === "door" ? 170 : 260, slideTo: e.kind === "door" ? 330 : 120, sharpness: 1.4 });
            t(e.kind === "door" ? 82 : 98, { delay: 0.35, duration: 0.2, type: "triangle", volume: 0.12 });
            break;
          case "echo":
            [0, 7, 14].forEach((s, i) => t(392 * 2 ** (s / 12), { delay: i * 0.06, duration: 0.5, type: "sine", volume: 0.08 }));
            n({ duration: 0.5, volume: 0.09, frequency: 900, slideTo: 4200, sharpness: 3 });
            break;
          case "fade":
          case "pop":
            n({ duration: 0.5, volume: e.kind === "pop" ? 0.2 : 0.08, frequency: 3800, slideTo: 500, sharpness: 2 });
            t(784, { duration: 0.4, type: "sine", volume: 0.06, slideTo: 262 });
            break;
          case "notice":
            t(620, { duration: 0.1, type: "square", volume: 0.045 });
            t(830, { delay: 0.1, duration: 0.14, type: "square", volume: 0.045 });
            break;
          case "alarm":
            for (const d of [0, 0.13, 0.26]) t(980, { delay: d, duration: 0.1, type: "sawtooth", volume: 0.075, slideTo: 740 });
            break;
          case "caught":
            n({ duration: 0.7, volume: 0.32, frequency: 700, slideTo: 80, sharpness: 0.6 });
            t(220, { duration: 1.1, type: "sawtooth", volume: 0.13, slideTo: 55 });
            break;
          case "warn":
            t(330, { duration: 1.1, type: "sawtooth", volume: 0.09, slideTo: 1320 });
            break;
          case "fire":
            n({ duration: 0.6, volume: 0.36, frequency: 2400, slideTo: 200, sharpness: 0.7 });
            t(120, { duration: 0.55, type: "sawtooth", volume: 0.16, slideTo: 48 });
            break;
          case "core":
          case "shield":
            n({ duration: 1.1, volume: 0.3, frequency: 1800, slideTo: 90, sharpness: 0.6 });
            [12, 7, 3, 0].forEach((s, i) => t(330 * 2 ** (s / 12), { delay: i * 0.12, duration: 0.6, type: "triangle", volume: 0.12 }));
            break;
          case "exit":
            [0, 7, 12].forEach((s, i) => t(523 * 2 ** (s / 12), { delay: 0.35 + i * 0.12, duration: 0.8, type: "sine", volume: 0.07 }));
            break;
          case "won":
            [0, 4, 7, 11, 14, 19].forEach((s, i) => synth.tone(392 * 2 ** (s / 12), { delay: i * 0.09, duration: 0.7, type: "triangle", volume: 0.1 }));
            break;
          case "power":
            t(294, { duration: 0.6, type: "sine", volume: 0.14, slideTo: 880 });
            break;
        }
      }
    },
    /** 되감는 빠르기에 맞춰 바람과 똑딱임이 거꾸로 돈다. 실제로 되감긴 걸음을 받아 그만큼만 울린다. */
    wind(steps: number) {
      wind += steps;
      while (wind >= 9) {
        wind -= 9;
        synth.noise({ duration: 0.09, volume: 0.085, frequency: 3000, slideTo: 900, sharpness: 3 });
        synth.tone(1180 - (foot ^= 1) * 260, { duration: 0.035, type: "square", volume: 0.03 });
      }
    },
    rewound(back: number) {
      wind = 0;
      synth.noise({ duration: 0.55, volume: 0.2, frequency: 400, slideTo: 3600, sharpness: 1.2 });
      synth.tone(196, { duration: 0.7, type: "sine", volume: 0.16, slideTo: 392 + back });
    },
    click() {
      synth.tone(720, { duration: 0.05, type: "triangle", volume: 0.07 });
    },
  };
}
export type Sound = ReturnType<typeof createSound>;
