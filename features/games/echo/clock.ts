import { DT } from "../../../engines/echo/rules.ts";

/** 한 장면에 몰아서 계산하는 걸음의 상한. 넘친 시간은 버려야 밀린 계산이 다음 장면을 또 늦추지 않는다. */
export const MOST = 6;

/**
 * 걸음 하나의 2%(0.33ms)까지는 앞당겨 계산한다. 브라우저의 시각은 0.1ms로 반올림되므로, 딱 한 걸음이
 * 지났는데도 아주 조금 모자라 0걸음과 2걸음이 번갈아 돈다. 앞당긴 만큼은 빚으로 남겨 다음에 갚는다.
 */
const SLACK = 0.02;

/** 들쭉날쭉한 화면 간격을 1/60초 걸음으로 자른다. */
export class FixedClock {
  private left = 0;
  /** 다음 걸음까지 얼마나 왔는가(0~1). 화면은 이만큼 앞의 두 걸음 사이를 그린다. */
  get alpha() {
    return Math.max(0, this.left / DT);
  }
  /** 이번에 계산할 걸음 수. */
  advance(elapsed: number) {
    this.left += Math.max(0, elapsed);
    const steps = Math.floor(this.left / DT + SLACK);
    this.left -= steps * DT;
    if (steps <= MOST) return steps;
    this.left = 0;
    return MOST;
  }
  reset() {
    this.left = 0;
  }
}
