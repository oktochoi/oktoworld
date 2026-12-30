/**
 * 눈 감김 점수(0~1)를 '떴다/감았다'로 바꾸는 순수 함수. 카메라나 모델을 모른다.
 * 눈 모양, 안경, 카메라 각도에 따라 점수의 범위가 달라서 사람마다 먼저 맞춘다.
 */
export interface EyeProfile {
  /** 편하게 떴을 때의 점수. */
  open: number;
  /** 감았을 때의 점수. */
  closed: number;
}

/** 이만큼 넘어가면 감은 것으로, 이보다 내려오면 뜬 것으로 본다. */
const CLOSE_AT = 0.55;
const OPEN_AT = 0.35;
const OPEN_SAMPLE_MS = 1200;
const MIN_RANGE = 0.18;

const level = ({ open, closed }: EyeProfile, ratio: number) =>
  open + (closed - open) * ratio;

/**
 * 감는 기준과 뜨는 기준을 다르게 둔다. 기준이 하나면 점수가 그 근처에서
 * 흔들릴 때 한 번의 깜빡임을 여러 번으로 센다.
 */
export function createBlinkDetector(profile: EyeProfile) {
  let { open } = profile;
  let closed = false;

  return {
    update(value: number): boolean {
      const now = { open, closed: profile.closed };
      closed = value > level(now, closed ? OPEN_AT : CLOSE_AT);
      // 조명이나 자세가 천천히 변하면 뜬 눈의 기준도 천천히 따라간다.
      if (!closed) {
        open += (value - open) * 0.01;
        open = Math.min(open, profile.closed - MIN_RANGE);
      }
      return closed;
    },
  };
}

export type CalibrationStep = "open" | "close" | "reopen" | "done";

/** 눈을 뜨고 있다가 한 번 감았다 뜨게 해서 두 점수를 구한다. */
export function createCalibration() {
  const samples: number[] = [];
  let step: CalibrationStep = "open";
  let elapsed = 0;
  let open = 0;
  let peak = 0;

  return {
    get step() {
      return step;
    },
    /** 뜬 눈을 잰 정도(0~1). */
    get progress() {
      return Math.min(1, elapsed / OPEN_SAMPLE_MS);
    },
    get profile(): EyeProfile | null {
      return step === "done" ? { open, closed: peak } : null;
    },
    push(value: number, dt: number) {
      if (step === "open") {
        samples.push(value);
        elapsed += dt;
        if (elapsed >= OPEN_SAMPLE_MS && samples.length >= 8) {
          // 도중에 한두 번 깜빡여도 흔들리지 않게 가운데 값을 쓴다.
          open = [...samples].sort((a, b) => a - b)[samples.length >> 1];
          peak = open;
          step = "close";
        }
      } else if (step === "close" || step === "reopen") {
        peak = Math.max(peak, value);
        if (peak - open >= MIN_RANGE) step = "reopen";
        if (step === "reopen" && value < level({ open, closed: peak }, OPEN_AT)) {
          step = "done";
        }
      }
    },
  };
}
