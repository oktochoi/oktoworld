import type { AttackId } from "@/engines/nemesis/attacks";
import type { Happening } from "@/engines/nemesis/world";
import type { Synth } from "@/engines/audio/synth";

/** 같은 소리가 한꺼번에 겹치면 커지기만 하므로 종류마다 쉬는 시간을 둔다. */
export function createSound(synth: Synth, now: () => number) {
  const last = new Map<string, number>();
  const may = (key: string, gap: number) => {
    const t = now();
    if (t - (last.get(key) ?? -1e9) < gap * 1000) return false;
    last.set(key, t);
    return true;
  };
  let step = 0;
  const cast: Partial<Record<AttackId, () => void>> = {
    beam: () => synth.tone(180, { duration: 0.95, type: "sawtooth", volume: 0.035, slideTo: 880 }),
    sweep: () => synth.tone(110, { duration: 1.2, type: "sawtooth", volume: 0.04, slideTo: 440 }),
    charge: () => synth.tone(90, { duration: 0.7, type: "square", volume: 0.035, slideTo: 260 }),
    snipe: () => [0, 0.16, 0.32].forEach((delay) => synth.tone(1320, { delay, duration: 0.06, type: "square", volume: 0.03 })),
    bolt: () => synth.noise({ duration: 0.7, volume: 0.07, frequency: 3200, slideTo: 5200, sharpness: 5 }),
    well: () => synth.tone(70, { duration: 1.1, volume: 0.13, slideTo: 38 }),
  };
  return {
    hear(events: readonly Happening[]) {
      for (const e of events) {
        switch (e.type) {
          case "shoot":
            if (e.v && may("shoot", 0.07)) {
              synth.tone(720 + (step++ % 3) * 30, { duration: 0.07, type: "square", volume: 0.018, slideTo: 260 });
              synth.noise({ duration: 0.05, volume: 0.07, frequency: 2600, sharpness: 0.8 });
            }
            break;
          case "hit":
            if (may("hit", 0.05)) synth.noise({ duration: 0.05, volume: 0.09, frequency: 1500, slideTo: 700, sharpness: 1.2 });
            break;
          case "crit":
            if (may("crit", 0.07)) {
              synth.tone(1180, { duration: 0.09, type: "triangle", volume: 0.06, slideTo: 1760 });
              synth.noise({ duration: 0.08, volume: 0.13, frequency: 2200, slideTo: 800, sharpness: 1 });
            }
            break;
          case "warn":
            if (e.attack && cast[e.attack]) cast[e.attack]!();
            else if (may("warn", 0.2)) synth.tone(330, { duration: 0.12, type: "square", volume: 0.02, slideTo: 440 });
            break;
          case "launch":
            if (may("launch", 0.1)) {
              synth.tone(210, { duration: 0.18, type: "sawtooth", volume: 0.035, slideTo: 80 });
              synth.noise({ duration: 0.16, volume: 0.1, frequency: 600, slideTo: 240, sharpness: 0.8 });
            }
            break;
          case "beam":
            if (may("beam", 0.1)) synth.noise({ duration: 0.4, volume: 0.24, frequency: 1800, slideTo: 420, sharpness: 0.7 });
            break;
          case "blast":
          case "explosion":
            if (may("boom", 0.08)) {
              synth.noise({ duration: 0.38, volume: 0.24, frequency: 320, slideTo: 80, sharpness: 0.6 });
              synth.tone(110, { duration: 0.3, volume: 0.13, slideTo: 40 });
            }
            break;
          case "bolt":
          case "lightning":
            if (may("bolt", 0.09)) synth.noise({ duration: 0.18, volume: 0.13, frequency: 4200, slideTo: 1200, sharpness: 1.4 });
            break;
          case "laser":
            synth.tone(1400, { duration: 0.28, type: "sawtooth", volume: 0.04, slideTo: 220 });
            break;
          case "slash":
            synth.noise({ duration: 0.16, volume: 0.16, frequency: 1800, slideTo: 5200, sharpness: 1.6 });
            break;
          case "dash":
            synth.noise({ duration: 0.2, volume: 0.22, frequency: 700, slideTo: 3000, sharpness: 0.9 });
            break;
          case "special":
            synth.tone(160, { duration: 0.35, type: "sawtooth", volume: 0.07, slideTo: 60 });
            synth.noise({ duration: 0.22, volume: 0.17, frequency: 900, slideTo: 300, sharpness: 0.8 });
            break;
          case "pulse":
          case "hole":
            synth.tone(66, { duration: 0.6, volume: 0.22, slideTo: 200 });
            synth.noise({ duration: 0.5, volume: 0.14, frequency: 300, slideTo: 1600, sharpness: 1 });
            break;
          case "strike":
            synth.noise({ duration: 0.5, volume: 0.28, frequency: 2400, slideTo: 90, sharpness: 0.5 });
            break;
          case "hurt":
            synth.tone(230, { duration: 0.22, type: "sawtooth", volume: 0.09, slideTo: 70 });
            synth.noise({ duration: 0.2, volume: 0.26, frequency: 700, slideTo: 180, sharpness: 0.7 });
            break;
          case "block":
          case "shieldHit":
            if (may("shield", 0.08)) synth.tone(e.type === "block" ? 660 : 520, { duration: 0.12, type: "triangle", volume: 0.07, slideTo: 990 });
            break;
          case "shieldBreak":
            synth.noise({ duration: 0.45, volume: 0.24, frequency: 4200, slideTo: 1100, sharpness: 2.5 });
            synth.tone(880, { duration: 0.35, type: "triangle", volume: 0.09, slideTo: 200 });
            break;
          case "plate":
          case "crash":
          case "break":
          case "kill":
            if (may("metal", 0.08)) {
              synth.noise({ duration: 0.26, volume: 0.24, frequency: 900, slideTo: 260, sharpness: 1.8 });
              synth.tone(310, { duration: 0.2, type: "triangle", volume: 0.07, slideTo: 120 });
            }
            break;
          case "teleport":
            synth.tone(e.v ? 300 : 900, { duration: 0.24, type: "triangle", volume: 0.07, slideTo: e.v ? 900 : 300 });
            break;
          case "heal":
            synth.tone(660, { duration: 0.12, type: "triangle", volume: 0.08 });
            synth.tone(990, { delay: 0.07, duration: 0.2, type: "triangle", volume: 0.07 });
            break;
          case "stop":
          case "revive":
            synth.tone(e.type === "stop" ? 880 : 220, { duration: 0.9, type: "triangle", volume: 0.13, slideTo: e.type === "stop" ? 110 : 880 });
            break;
          case "morph":
            [0, 0.18, 0.36].forEach((delay, i) => synth.tone(82 * (i + 1), { delay, duration: 0.6, type: "sawtooth", volume: 0.055, slideTo: 164 * (i + 1) }));
            synth.noise({ duration: 0.9, volume: 0.22, frequency: 200, slideTo: 1800, sharpness: 0.8 });
            break;
          case "win":
            synth.noise({ delay: 1.15, duration: 1, volume: 0.32, frequency: 500, slideTo: 60, sharpness: 0.5 });
            synth.tone(98, { delay: 1.15, duration: 0.9, volume: 0.2, slideTo: 32 });
            break;
          case "dead":
            synth.tone(330, { duration: 1, type: "sawtooth", volume: 0.08, slideTo: 40 });
            synth.noise({ duration: 0.8, volume: 0.28, frequency: 800, slideTo: 90, sharpness: 0.6 });
            break;
        }
      }
    },
    intro(boss: boolean) {
      synth.tone(boss ? 55 : 82.4, { duration: boss ? 1.8 : 0.7, type: "sawtooth", volume: 0.07, slideTo: boss ? 110 : 123.5 });
      if (boss) [0.5, 0.9, 1.3].forEach((delay) => synth.tone(174.6, { delay, duration: 0.25, type: "square", volume: 0.035 }));
    },
    card(rare: number) {
      [0, 4, 7, 12, 16].slice(0, 2 + rare).forEach((n, i) => synth.tone(392 * 2 ** (n / 12), { delay: i * 0.06, duration: 0.32, type: "triangle", volume: 0.09 }));
    },
    tick() {
      synth.tone(880, { duration: 0.05, type: "square", volume: 0.02 });
    },
  };
}
export type Sound = ReturnType<typeof createSound>;
