import type { MotionReading } from "./motion.ts";

/**
 * 지금 잰 값을 믿어도 되는지 판단한다. 카메라를 가리거나 자리를 비운 것을
 * '완벽하게 멈춤'으로 읽지 않기 위한 장치다.
 */
export type SensorState =
  | "ok"
  /** 잠깐 믿을 수 없다. 판정만 건너뛴다. */
  | "ignore"
  | "covered"
  | "lost"
  | "unstable";

const COVERED_CONTRAST = 6;
const COVERED_MS = 400;
const LOST_MS = 1500;
const UNSTABLE_MS = 1600;
/** 0.1초 사이에 이보다 크게 밝기가 바뀌면 자동 노출이 따라가는 중이다. */
const EXPOSURE_JUMP = 0.16;
/** 사람이 없는 곳까지 이만큼 움직이면 카메라가 흔들린 것이다. */
const SHAKE = 0.22;

export function createMotionSensor() {
  let coveredFor = 0;
  let lostFor = 0;
  let unstableFor = 0;

  return {
    reset() {
      coveredFor = lostFor = unstableFor = 0;
    },
    update(
      dt: number,
      reading: MotionReading | null,
      /** 자세 모델이 마지막으로 본 결과. */
      present: boolean,
    ): SensorState {
      if (!reading) return "ignore";
      const covered = reading.contrast < COVERED_CONTRAST;
      coveredFor = covered ? coveredFor + dt : 0;
      lostFor = present ? 0 : lostFor + dt;
      const jumped = Math.abs(reading.exposure - 1) > EXPOSURE_JUMP;
      const shaking = reading.outside > SHAKE;
      // 한 번 흔들린 뒤 잠깐 멀쩡해 보여도 바로 0으로 되돌리지 않는다.
      unstableFor =
        jumped || shaking ? unstableFor + dt : Math.max(0, unstableFor - dt * 0.5);

      if (coveredFor >= COVERED_MS) return "covered";
      if (lostFor >= LOST_MS) return "lost";
      if (unstableFor >= UNSTABLE_MS) return "unstable";
      return covered || jumped || shaking ? "ignore" : "ok";
    },
  };
}
