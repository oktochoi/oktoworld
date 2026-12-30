import type { Synth } from "@/engines/audio/synth";
import type { Attack } from "@/engines/laser/attacks";
import type { Game, Happening } from "@/engines/laser/game";

const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
const note = (step: number) => 440 * 2 ** (step / 12);
/** 어느 쪽에서 오는 빛인지 소리로도 들린다. */
const from = (a: Attack) => (["sweep", "over", "diagonal", "rotate"].includes(a.kind) ? -a.side * 0.7 : 0);

export function createSound(synth: Synth) {
  return {
    hear(list: readonly Happening[], game: Game) {
      for (const e of list) {
        switch (e.type) {
          case "spawn":
            if (e.attack.fake) break;
            synth.noise({ duration: 0.16, volume: 0.1, frequency: 1800, slideTo: 3200, sharpness: 4, pan: from(e.attack) });
            synth.tone(e.attack.kind === "pose" || e.attack.kind === "hands" ? 660 : 880, { duration: 0.09, type: "square", volume: 0.035 });
            break;
          case "locked":
            for (const delay of [0, 0.09, 0.18]) synth.tone(1320, { delay, duration: 0.06, type: "square", volume: 0.045 });
            break;
          case "fire":
            if (e.attack.kind === "pose") {
              synth.noise({ duration: 0.4, volume: 0.24, frequency: 240, slideTo: 90 });
              break;
            }
            synth.noise({ duration: 0.42, volume: 0.2, frequency: 2600, slideTo: 420, sharpness: 1.4, pan: from(e.attack) });
            synth.tone(210, { duration: 0.4, type: "sawtooth", volume: 0.075, slideTo: 70 });
            break;
          case "dodge": {
            const at = SCALE[Math.min(SCALE.length - 1, game.combo - 1)] ?? 0;
            synth.tone(note(at), { duration: 0.16, type: "triangle", volume: 0.12 });
            if (e.grade !== "good") synth.tone(note(at + 7), { delay: 0.07, duration: 0.26, type: "triangle", volume: 0.11 });
            break;
          }
          case "hit":
            synth.noise({ duration: 0.5, volume: 0.36, frequency: 900, slideTo: 90, sharpness: 0.6 });
            synth.tone(160, { duration: 0.5, type: "sawtooth", volume: 0.16, slideTo: 45 });
            break;
          case "blocked":
            synth.tone(520, { duration: 0.4, type: "triangle", volume: 0.14, slideTo: 1500 });
            synth.noise({ duration: 0.3, volume: 0.15, frequency: 3400, sharpness: 5 });
            break;
          case "itemUp":
            synth.tone(1050, { duration: 0.12, type: "sine", volume: 0.06, slideTo: 1400 });
            break;
          case "item":
            [0, 4, 7, 12].forEach((s, i) => synth.tone(note(s), { delay: i * 0.06, duration: 0.2, type: "triangle", volume: 0.1 }));
            break;
          case "bossIn":
            synth.tone(70, { duration: 1.6, type: "sawtooth", volume: 0.2, slideTo: 140 });
            synth.noise({ duration: 1.5, volume: 0.2, frequency: 120, slideTo: 700, attack: 0.9 });
            break;
          case "core":
            synth.tone(990, { duration: 0.18, type: "sine", volume: 0.07 });
            break;
          case "bossHit":
            synth.noise({ duration: 0.4, volume: 0.32, frequency: 420, slideTo: 120 });
            synth.tone(330, { duration: 0.35, type: "square", volume: 0.08, slideTo: 110 });
            break;
          case "rage":
            for (const delay of [0, 0.22, 0.44]) synth.tone(196, { delay, duration: 0.2, type: "sawtooth", volume: 0.12, slideTo: 294 });
            break;
          case "bossOut":
            synth.noise({ duration: 1.6, volume: 0.42, frequency: 700, slideTo: 50, sharpness: 0.4 });
            [0, 4, 7, 12, 16].forEach((s, i) => synth.tone(note(s), { delay: 0.7 + i * 0.09, duration: 0.4, type: "triangle", volume: 0.11 }));
            break;
          case "banner":
            synth.tone(330, { duration: 0.22, type: "triangle", volume: 0.09, slideTo: 660 });
            break;
          case "over":
            synth.tone(294, { delay: 0.25, duration: 1, type: "triangle", volume: 0.14, slideTo: 82 });
            break;
        }
      }
    },
    tick(last: boolean) {
      synth.tone(last ? 988 : 494, { duration: last ? 0.4 : 0.12, type: "triangle", volume: 0.13 });
    },
    step() {
      synth.tone(784, { duration: 0.18, type: "triangle", volume: 0.1 });
    },
    lost() {
      synth.tone(392, { duration: 0.3, type: "triangle", volume: 0.1, slideTo: 262 });
    },
  };
}
