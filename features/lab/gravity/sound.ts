import type { Merge } from "@/engines/gravity/collisions";
import type { Synth } from "@/engines/audio/synth";

/** 우주에는 소리를 전할 공기가 없다. 여기서 나는 소리는 조작을 알리는 신호다. */
export function createGravitySound(synth: Synth) {
  let last = 0;
  const chord = (notes: number[], gap: number, volume = 0.08) =>
    notes.forEach((note, i) => synth.tone(note, { delay: i * gap, duration: 0.9, type: "triangle", volume }));
  return {
    launch(power: number) {
      synth.noise({ duration: 0.45, volume: 0.05 + power * 0.06, frequency: 500, slideTo: 1800, sharpness: 1.4 });
      synth.tone(240 + power * 160, { duration: 0.4, slideTo: 520 + power * 240, volume: 0.05 });
    },
    merge(merge: Merge) {
      // 한꺼번에 많이 부딪히면 소리가 뭉개지므로 사이를 둔다.
      const now = performance.now();
      if (now - last < 70) return;
      last = now;
      const size = Math.min(1, merge.lostRadius / 12);
      if (merge.kind === "blackhole") {
        synth.tone(190 - size * 60, { duration: 0.9, slideTo: 32, volume: 0.08 + size * 0.1 });
        return;
      }
      synth.noise({ duration: 0.25 + size * 1.1, volume: 0.05 + size * 0.24, frequency: 420 - size * 300, slideTo: 60 });
      if (size > 0.15) synth.tone(90, { duration: 0.7, slideTo: 34, volume: 0.1 + size * 0.14 });
      if (merge.became) chord([220, 330, 440, 660], 0.16);
    },
    won: () => chord([392, 494, 587, 784], 0.11),
    lost: () => chord([294, 247, 196], 0.16, 0.06),
    gate: () => synth.tone(880, { duration: 0.3, volume: 0.07 }),
  };
}
