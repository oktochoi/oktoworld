import type { MotionProfile, ProfileProblem } from "./motion-profile.ts";
import { makeProfile } from "./motion-profile.ts";

export type CalibrationStep = "position" | "still" | "moving" | "done";

const POSITION_MS = 900;
/** 안내를 읽고 자세를 바꾸는 동안의 값은 버린다. */
const SETTLE_MS = 700;
export const STILL_MS = 3000;
export const MOVING_MS = 2500;

/** 자리 잡기 → 3초 멈추기 → 가볍게 움직이기 순서로 재서 개인 기준을 만든다. */
export function createMotionCalibration() {
  let step: CalibrationStep = "position";
  let elapsed = 0;
  let problem: ProfileProblem | null = null;
  let profile: MotionProfile | null = null;
  const still: number[] = [];
  const moving: number[] = [];

  const enter = (next: CalibrationStep) => {
    step = next;
    elapsed = 0;
  };
  const restart = () => {
    still.length = moving.length = 0;
    enter("position");
  };

  return {
    get step() {
      return step;
    },
    /** 이 단계가 얼마나 지났는지 0~1. */
    get progress() {
      if (step === "position") return 0;
      if (step === "done") return 1;
      const total = step === "still" ? STILL_MS : MOVING_MS;
      return Math.min(1, Math.max(0, elapsed - SETTLE_MS) / total);
    },
    /** 직전에 실패한 이유. 다시 재는 동안 안내로 보여 준다. */
    get problem() {
      return problem;
    },
    get profile() {
      return profile;
    },
    push(dt: number, ratio: number, usable: boolean) {
      if (step === "done") return;
      if (!usable) {
        // 재는 도중 화면을 벗어나면 섞인 값을 버리고 처음부터 한다.
        restart();
        return;
      }
      elapsed += dt;
      if (step === "position") {
        if (elapsed >= POSITION_MS) enter("still");
        return;
      }
      if (elapsed < SETTLE_MS) return;
      if (step === "still") {
        still.push(ratio);
        if (elapsed >= SETTLE_MS + STILL_MS) enter("moving");
        return;
      }
      moving.push(ratio);
      if (elapsed < SETTLE_MS + MOVING_MS) return;
      const result = makeProfile(still, moving);
      if ("problem" in result) {
        problem = result.problem;
        restart();
      } else {
        profile = result.profile;
        problem = null;
        enter("done");
      }
    },
  };
}

export type MotionCalibration = ReturnType<typeof createMotionCalibration>;
