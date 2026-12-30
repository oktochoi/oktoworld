import type { Drone, Synth } from "@/engines/audio/synth";
import type { GameEvent, GameState } from "./controller";

/** 시설과 로봇의 소리. 음원 없이 신시사이저로만 만든다. */
export function createFacilitySound(synth: Synth) {
  let drone: Drone | null = null;
  let untilStep = 0;
  let untilTick = 0;
  let foot = 1;

  /** 모터가 돌며 관절이 접히고 펴지는 소리. */
  const servo = (from: number, to: number, duration: number) => {
    synth.tone(from, { type: "sawtooth", slideTo: to, duration, volume: 0.035 });
    synth.tone(from * 1.51, { type: "square", slideTo: to * 1.49, duration, volume: 0.012 });
    synth.noise({ duration, frequency: from * 6, slideTo: to * 6, sharpness: 5, volume: 0.05 });
  };
  const clank = (delay = 0) => {
    synth.noise({ delay, duration: 0.12, frequency: 2300, sharpness: 3, volume: 0.16 });
    synth.tone(178, { delay, duration: 0.2, type: "triangle", volume: 0.12, slideTo: 120 });
  };
  const chord = (notes: number[], step: number, volume: number) =>
    notes.forEach((note, index) =>
      synth.tone(note, { delay: index * step, duration: 0.5, type: "triangle", volume }),
    );

  return {
    start() {
      drone ??= synth.drone([55, 55.4, 82.4]);
    },
    emit(event: GameEvent, state: GameState) {
      switch (event) {
        case "countdown":
          synth.tone(520, { duration: 0.12, type: "square", volume: 0.035 });
          break;
        case "move":
          servo(420, 150, 0.5);
          chord([392, 587], 0.09, 0.07);
          break;
        case "warning":
          servo(140, 460, 0.55);
          for (const delay of [0, 0.22]) {
            synth.tone(880, { delay, duration: 0.14, type: "square", volume: 0.05 });
          }
          break;
        case "freeze":
        case "scan":
          clank();
          synth.tone(196, { duration: 0.7, type: "sawtooth", volume: 0.09, slideTo: 98 });
          synth.tone(1320, { duration: 0.5, volume: 0.03 });
          break;
        case "safe":
          chord([659, 880], 0.07, 0.05);
          break;
        case "strike":
          for (const delay of [0, 0.16, 0.32]) {
            synth.tone(311, { delay, duration: 0.13, type: "square", volume: 0.09 });
          }
          synth.noise({ duration: 0.4, frequency: 3200, slideTo: 700, volume: 0.22 });
          break;
        case "mission":
          servo(260, 360, 0.3);
          chord([523, 659, 784], 0.08, 0.05);
          break;
        case "missionDone":
          chord([659, 784, 1047], 0.08, 0.07);
          break;
        case "blackout":
          synth.tone(220, { duration: 1.6, type: "sawtooth", volume: 0.1, slideTo: 32 });
          clank(0.1);
          clank(0.5);
          break;
        case "cue":
          for (const delay of [0, 0.2, 0.4]) {
            synth.tone(1175, { delay, duration: 0.1, volume: 0.09 });
          }
          break;
        case "clear":
          synth.noise({ duration: 2.4, attack: 0.5, frequency: 260, slideTo: 900, volume: 0.28 });
          clank(0.1);
          [262, 330, 392, 523, 659].forEach((note, index) =>
            synth.tone(note, { delay: 0.5 + index * 0.14, duration: 1.6, type: "triangle", volume: 0.07 }),
          );
          break;
        case "gameOver":
          synth.noise({ duration: 1.2, frequency: 1500, slideTo: 200, volume: 0.45 });
          synth.tone(92, { duration: 1.6, type: "sawtooth", slideTo: 34, volume: 0.26 });
          if (state.outcome === "caught") servo(200, 900, 0.5);
          break;
      }
    },
    /** 걸음 소리와 로봇이 훑는 소리. 소리가 꺼져 있어도 같은 정보가 화면에 있다. */
    update(dt: number, { phase, speed, scan }: GameState) {
      const scanning = phase === "FREEZE" || scan === "on";
      const active = !["IDLE", "PAUSED", "RESULT", "GAME_OVER"].includes(phase);
      drone?.set({
        volume: !active ? 0 : scanning ? 0.085 : phase === "BLACKOUT" ? 0.02 : 0.045,
        pitch: scanning ? 1.19 : phase === "WARNING" ? 1.1 : 1,
        seconds: 0.4,
      });
      untilStep -= dt * Math.min(1.4, speed / 2);
      if (speed > 0.5 && untilStep <= 0) {
        untilStep = 430;
        foot = -foot;
        synth.noise({ duration: 0.1, frequency: 190, volume: 0.26, pan: foot * 0.25 });
        synth.noise({ duration: 0.07, frequency: 2600, sharpness: 4, volume: 0.03, pan: foot * 0.25 });
      }
      untilTick -= dt;
      if (scanning && untilTick <= 0) {
        untilTick = 620;
        synth.tone(1760, { duration: 0.06, volume: 0.02 });
        synth.noise({ duration: 0.5, frequency: 700, slideTo: 1500, sharpness: 7, volume: 0.05 });
      }
    },
  };
}
