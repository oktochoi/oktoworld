import type { Synth } from "@/engines/audio/synth";

export function createEvolutionSound(synth: Synth) {
  const notes = (list: number[], gap: number, volume = 0.06, type: OscillatorType = "triangle") =>
    list.forEach((note, i) => synth.tone(note, { delay: i * gap, duration: 0.28, type, volume }));
  return {
    /** 한 세대가 끝났을 때. 나아졌으면 올라가고 아니면 짧게 한 번. */
    generation: () => synth.tone(330, { duration: 0.12, volume: 0.035, type: "triangle" }),
    record: () => notes([523, 659, 784, 1047], 0.07),
    count: () => synth.tone(440, { duration: 0.12, volume: 0.07, type: "square" }),
    go: () => synth.tone(880, { duration: 0.35, volume: 0.07, type: "square" }),
    won: () => notes([523, 659, 784, 1047, 1319], 0.1, 0.07),
    lost: () => notes([330, 277, 220], 0.16, 0.05),
    tap: () => synth.tone(620, { duration: 0.07, volume: 0.03, type: "sine" }),
  };
}
export type EvolutionSound = ReturnType<typeof createEvolutionSound>;
