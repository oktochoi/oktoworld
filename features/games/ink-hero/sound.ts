import type { Synth } from "@/engines/audio/synth";
import type { Event } from "@/engines/ink/sim";
import type { InkId } from "@/engines/ink/materials";

/** 사건을 소리로 바꾼다. 같은 소리가 되풀이되지 않게 높이와 크기를 조금씩 흔든다. */
export function createSound(synth: Synth) {
  let scribble = 0;
  const last = new Map<string, number>();
  let clock = 0;
  const vary = () => 0.94 + Math.random() * 0.12;
  /** 같은 소리는 이만큼 사이를 둔다. */
  const once = (key: string, gap: number) => {
    if (clock - (last.get(key) ?? -9) < gap) return false;
    last.set(key, clock);
    return true;
  };
  const squeak = (hz: number, to: number, volume = 0.07, delay = 0) => synth.tone(hz * vary(), { type: "triangle", duration: 0.13, slideTo: to, volume, delay });
  return {
    tick(dt: number) {
      clock += dt;
    },
    /** 연필이 종이를 긁는 소리. 빠르게 그을수록 밝다. */
    pencil(speed: number, dt: number, ink: InkId) {
      scribble += dt;
      if (speed < 0.3 || scribble < 0.055) return;
      scribble = 0;
      const k = Math.min(1, speed / 14);
      synth.noise({ duration: 0.075, volume: 0.025 + k * 0.045, frequency: ({ normal: 2600, rubber: 1500, steel: 4300, balloon: 1900, ice: 5200, glass: 5600 }[ink] + k * 1200) * vary(), sharpness: 1.3 });
    },
    touch: () => synth.noise({ duration: 0.04, volume: 0.1, frequency: 1700, sharpness: 1.6 }),
    blocked: () => once("no", 0.35) && synth.tone(170, { type: "square", duration: 0.09, volume: 0.035 }),
    dry: () => synth.tone(420, { type: "sine", duration: 0.22, slideTo: 150, volume: 0.09 }),
    undo: () => synth.noise({ duration: 0.12, volume: 0.07, frequency: 2600, slideTo: 900 }),
    click: () => synth.tone(660 * vary(), { type: "sine", duration: 0.06, volume: 0.05 }),
    go() {
      synth.tone(330, { type: "triangle", duration: 0.1, volume: 0.09 });
      synth.tone(494, { type: "triangle", duration: 0.16, volume: 0.09, delay: 0.08 });
      synth.noise({ duration: 0.3, volume: 0.05, frequency: 500, slideTo: 2400 });
    },
    coo(kind: "hi" | "joy" | "sad" | "oh" | "hop") {
      if (!once(`coo${kind}`, 0.2)) return;
      if (kind === "hi") [[620, 820], [780, 980]].forEach(([a, b], i) => squeak(a, b, 0.06, i * 0.1));
      if (kind === "joy") [[700, 940], [860, 1180], [1040, 1380]].forEach(([a, b], i) => squeak(a, b, 0.065, i * 0.11));
      if (kind === "sad") [[620, 470], [500, 300]].forEach(([a, b], i) => squeak(a, b, 0.07, i * 0.17));
      if (kind === "oh") squeak(560, 900, 0.06);
      if (kind === "hop") squeak(520, 840, 0.04);
    },
    star(i: number) {
      const base = [784, 988, 1319][i] ?? 1319;
      synth.tone(base, { type: "triangle", duration: 0.4, volume: 0.11 });
      synth.tone(base * 1.5, { type: "sine", duration: 0.5, volume: 0.06, delay: 0.04 });
    },
    coin: () => [1175, 1568].forEach((f, i) => synth.tone(f, { type: "square", duration: 0.09, volume: 0.03, delay: i * 0.06 })),
    buy: () => [523, 659, 784, 1047].forEach((f, i) => synth.tone(f, { type: "triangle", duration: 0.16, volume: 0.08, delay: i * 0.06 })),
    win: () => [523, 659, 784, 1047, 1319].forEach((f, i) => synth.tone(f, { type: "triangle", duration: 0.26 + i * 0.05, volume: 0.09, delay: i * 0.085 })),
    lose: () => [392, 370, 349, 262].forEach((f, i) => synth.tone(f, { type: "triangle", duration: 0.22 + (i === 3 ? 0.3 : 0), volume: 0.08, delay: i * 0.13, slideTo: i === 3 ? 190 : undefined })),
    hear(list: readonly Event[]) {
      for (const e of list) {
        const pan = Math.max(-0.7, Math.min(0.7, (e.x - 5) / 6));
        const loud = Math.min(1, e.n / 9);
        switch (e.k) {
          case "hit": {
            if (e.a === "drop" || e.b === "drop") break;
            const kinds = [e.a, e.b];
            const heavy = kinds.includes("rock");
            if (!once(`hit${heavy}${e.ink ?? ""}`, 0.06)) break;
            if (e.ink === "steel") {
              for (const [k, v] of [[1, 1], [2.76, 0.5], [5.4, 0.25]]) synth.tone(310 * k * vary(), { duration: 0.35 / k + 0.1, volume: 0.07 * loud * v });
            } else if (e.ink === "glass" || e.ink === "ice") synth.tone(1900 * vary(), { duration: 0.16, volume: 0.05 * loud });
            else if (kinds.includes("plank") || kinds.includes("crate") || kinds.includes("domino") || kinds.includes("link")) {
              synth.tone(230 * vary(), { type: "triangle", duration: 0.07, volume: 0.1 * loud });
              synth.noise({ duration: 0.05, volume: 0.08 * loud, frequency: 1100, pan });
            } else if (heavy) {
              synth.tone(92 * vary(), { type: "sine", duration: 0.2, slideTo: 48, volume: 0.2 * loud });
              synth.noise({ duration: 0.16, volume: 0.13 * loud, frequency: 320, pan });
            } else synth.noise({ duration: 0.07, volume: 0.08 * loud, frequency: 700, pan });
            break;
          }
          case "bounce":
            if (once("boing", 0.05)) synth.tone(190 * vary(), { type: "sine", duration: 0.26, slideTo: 520 + loud * 260, volume: 0.1 + loud * 0.05 });
            break;
          case "splash":
            if (once("drip", 0.045)) synth.tone((900 + Math.random() * 700) * (e.a === "ink" ? 0.7 : 1), { duration: 0.05, slideTo: 2100, volume: 0.022 });
            break;
          case "break":
            if (once("crack", 0.1)) {
              synth.noise({ duration: 0.3, volume: 0.16, frequency: 5200, sharpness: 0.8, pan });
              for (let i = 0; i < 4; i++) synth.tone(1700 + Math.random() * 2400, { duration: 0.12, volume: 0.035, delay: i * 0.03 });
            }
            break;
          case "star":
          case "gem":
            [988, 1319, 1568].forEach((f, i) => synth.tone(f, { type: "triangle", duration: 0.2, volume: 0.08, delay: i * 0.055 }));
            break;
          case "ring":
            for (const [k, v] of [[1, 1], [2, 0.6], [2.98, 0.4], [4.2, 0.2]]) synth.tone(740 * k, { duration: 1.4 / k, volume: 0.1 * v });
            break;
          case "press":
            synth.tone(330, { type: "square", duration: 0.07, volume: 0.05 });
            synth.tone(494, { type: "square", duration: 0.09, volume: 0.05, delay: 0.07 });
            break;
          case "open":
            synth.noise({ duration: 0.6, volume: 0.1, frequency: 240, slideTo: 620, pan });
            break;
          case "warn":
            if (once("warn", 0.5)) for (let i = 0; i < 3; i++) synth.tone(1040, { type: "square", duration: 0.07, volume: 0.03, delay: i * 0.22 });
            break;
          case "bolt":
            synth.noise({ duration: 0.12, volume: 0.32, frequency: 3800, slideTo: 700, sharpness: 0.5 });
            synth.noise({ duration: 1.1, volume: 0.2, frequency: 130, sharpness: 0.6, delay: 0.05 });
            break;
          case "fire":
            synth.tone(130, { duration: 0.22, slideTo: 45, volume: 0.24 });
            synth.noise({ duration: 0.2, volume: 0.16, frequency: 420, pan });
            break;
          case "sink":
            synth.noise({ duration: 0.45, volume: 0.13, frequency: 700, slideTo: 220, pan });
            break;
          case "tie":
            synth.tone(620, { type: "triangle", duration: 0.12, slideTo: 930, volume: 0.09 });
            break;
          case "hop":
            this.coo("hop");
            break;
        }
      }
    },
  };
}
export type Sound = ReturnType<typeof createSound>;
