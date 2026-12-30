import type { Drone, Synth } from "@/engines/audio/synth";
import { MAX_DISTANCE, type GameEvent, type GameState } from "./controller";

/** 게임의 소리. 음원 없이 신시사이저로만 만든다. */
export function createHorrorSound(synth: Synth) {
  let drone: Drone | null = null;
  let untilHeart = 0;
  let untilBreath = 0;
  let side = 1;

  const footstep = (delay: number, volume: number, pan: number) => {
    synth.noise({ delay, duration: 0.16, frequency: 130, volume, pan });
    synth.noise({
      delay: delay + 0.03,
      duration: 0.3,
      frequency: 900,
      slideTo: 300,
      sharpness: 6,
      volume: volume * 0.25,
      pan,
    });
  };

  return {
    start() {
      drone ??= synth.drone([41.2, 43.65, 61.9]);
    },
    emit(event: GameEvent, { distance }: GameState) {
      switch (event) {
        case "night":
          synth.tone(98, { duration: 2.4, volume: 0.12, slideTo: 92 });
          break;
        case "safe":
          synth.tone(659, { duration: 0.18, volume: 0.05 });
          synth.tone(988, { duration: 0.3, volume: 0.04, delay: 0.07 });
          break;
        case "step": {
          const loud = 0.5 + (MAX_DISTANCE - distance) * 0.12;
          footstep(0, loud, -0.2);
          footstep(0.19, loud * 0.8, 0.2);
          synth.tone(1480, { type: "sawtooth", slideTo: 1220, duration: 0.7, volume: 0.035 });
          synth.tone(1567, { type: "sawtooth", slideTo: 1180, duration: 0.7, volume: 0.035 });
          break;
        }
        case "red":
          for (const delay of [0, 0.42, 0.84]) {
            synth.tone(233, { type: "square", delay, duration: 0.3, volume: 0.05 });
            synth.tone(247, { type: "square", delay, duration: 0.3, volume: 0.05 });
          }
          break;
        case "falseBell":
          // 진짜 종은 맑은 두 음이고, 가짜는 음이 어긋나고 뒤집혀 있다.
          synth.tone(622, { duration: 1.1, volume: 0.1, slideTo: 587 });
          synth.tone(880, { duration: 1.3, volume: 0.09, delay: 0.3, slideTo: 830 });
          break;
        case "bell":
          for (const [note, delay] of [[784, 0], [523, 0.42]]) {
            synth.tone(note, { delay, duration: 1.7, volume: 0.16 });
            synth.tone(note * 2.76, { delay, duration: 0.6, volume: 0.04 });
          }
          break;
        case "dawn":
          [262, 330, 392, 523].forEach((note, index) =>
            synth.tone(note, { delay: index * 0.13, duration: 1.4, volume: 0.06 }),
          );
          break;
        case "caught":
          drone?.set({ volume: 0, seconds: 0.4 });
          synth.noise({ duration: 1.5, frequency: 1900, slideTo: 600, volume: 0.7, sharpness: 0.7 });
          for (const note of [820, 873, 1240, 1311]) {
            synth.tone(note, { type: "sawtooth", slideTo: note * 0.45, duration: 1.4, volume: 0.1 });
          }
          synth.tone(62, { duration: 1.6, volume: 0.4, slideTo: 30 });
          break;
      }
    },
    /** 심장 소리는 가까울수록 빨라지고, 눈을 감고 있을 때는 숨소리가 맴돈다. */
    update(dt: number, { phase, distance }: GameState) {
      const near = 1 - (distance - 1) / (MAX_DISTANCE - 1);
      const active = phase === "stare" || phase === "warning" || phase === "hide";
      if (!active) {
        drone?.set({ volume: phase === "bell" || phase === "dawn" ? 0.02 : 0 });
        return;
      }
      drone?.set({
        volume: 0.05 + near * 0.06,
        pitch: phase === "stare" ? 1 + near * 0.12 : 1.26,
      });

      untilHeart -= dt;
      if (untilHeart <= 0) {
        untilHeart = 1150 - near * 650;
        synth.tone(58, { duration: 0.16, volume: 0.22 + near * 0.2, slideTo: 40 });
        synth.tone(52, { duration: 0.18, volume: 0.16 + near * 0.16, slideTo: 36, delay: 0.17 });
      }

      untilBreath -= dt;
      if (phase === "hide" && untilBreath <= 0) {
        untilBreath = 1500;
        side = -side;
        const pan = side * 0.85;
        synth.noise({ duration: 0.8, attack: 0.35, frequency: 700, slideTo: 1300, volume: 0.14, sharpness: 1.4, pan });
        synth.noise({ delay: 0.8, duration: 0.6, attack: 0.1, frequency: 900, slideTo: 380, volume: 0.17, sharpness: 1.2, pan });
        footstep(0.5, 0.2, pan);
      }
    },
  };
}
