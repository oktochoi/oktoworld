import type { Drone, Synth } from "@/engines/audio/synth";
import type { ArenaEvent } from "./arena";
import type { SurvivalEvent } from "./survival";

/** 전자 회로 같은 짧은 음. 걸음은 아주 작게, 결과는 또렷하게. */
export function createMazeSound(synth: Synth) {
  let foot = 0;
  let thought = 0;
  let heart = 0;
  let hum: Drone | null = null;
  const run = (notes: number[], gap: number, type: OscillatorType = "square", volume = 0.05) => notes.forEach((note, i) => synth.tone(note, { delay: i * gap, duration: 0.16, type, volume }));
  return {
    emit(event: ArenaEvent | SurvivalEvent) {
      switch (event) {
        case "beat":
          return synth.tone(330, { duration: 0.12, type: "square", volume: 0.05 });
        case "go":
          return synth.tone(660, { duration: 0.3, type: "square", volume: 0.06 });
        case "step":
          return synth.tone(foot++ % 2 ? 180 : 210, { duration: 0.05, type: "triangle", volume: 0.045 });
        case "deadend":
          return synth.tone(130, { duration: 0.16, type: "square", slideTo: 82, volume: 0.05 });
        case "think": {
          // 탐색이 빠를수록 촘촘해지지만 귀가 아프지 않게 초당 스무 번을 넘기지 않는다.
          const now = performance.now();
          if (now - thought < 50) return;
          thought = now;
          return synth.tone(700 + Math.random() * 500, { duration: 0.03, type: "square", volume: 0.012 });
        }
        case "found":
          return run([880, 1175], 0.07, "square", 0.035);
        case "win":
        case "clear":
          return run([523, 659, 784, 1047, 1319], 0.085, "square", 0.06);
        case "lose":
        case "over":
          return run([392, 330, 262, 196], 0.13, "sawtooth", 0.05);
        case "core":
          return run([784, 1175], 0.06, "square", 0.05);
        case "open":
          return run([587, 784, 988, 1175], 0.07, "triangle", 0.1);
        case "key":
          return run([1319, 1760], 0.06, "triangle", 0.09);
        case "warp":
          return synth.tone(300, { duration: 0.28, type: "sine", slideTo: 1200, volume: 0.09 });
        case "item":
          return run([988, 1319, 1568], 0.05, "triangle", 0.09);
        case "block":
          return synth.noise({ duration: 0.18, frequency: 260, volume: 0.25 });
        case "spotted":
          return run([196, 311, 196], 0.08, "sawtooth", 0.06);
        case "caught":
          synth.noise({ duration: 0.5, frequency: 900, slideTo: 90, volume: 0.35 });
          return synth.tone(160, { duration: 0.5, type: "sawtooth", slideTo: 50, volume: 0.1 });
      }
    },
    /** 추격자가 가까울수록 심장이 빨라지고 낮은 소리가 커진다. distance는 걸음 수. */
    danger(distance: number, dt: number) {
      const near = Math.max(0, 1 - distance / 16);
      hum ??= synth.drone([55, 55.7, 82.5]);
      hum?.set({ volume: near * 0.12, pitch: 1 + near * 0.35, seconds: 0.4 });
      heart += dt / (1.15 - 0.78 * near);
      if (heart < 1 || near <= 0) {
        if (near <= 0) heart = 0;
        return;
      }
      heart = 0;
      synth.tone(62, { duration: 0.12, volume: 0.1 + near * 0.2, slideTo: 40 });
      synth.tone(54, { delay: 0.15, duration: 0.1, volume: 0.07 + near * 0.14, slideTo: 38 });
    },
    quiet() {
      hum?.set({ volume: 0, seconds: 0.2 });
      heart = 0;
    },
  };
}
