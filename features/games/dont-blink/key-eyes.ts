/** 카메라 없이 할 때의 눈. 누르고 있으면 감고, 너무 오래 뜨면 저절로 감긴다. */
export const DRY_MS = 7000;
export const FORCED_BLINK_MS = 260;
/** 아주 짧게 눌러도 한 번 깜빡인 것으로 친다. */
export const MIN_BLINK_MS = 120;

export function createKeyEyes() {
  let dryness = 0;
  let shutFor = 0;

  return {
    get dryness() {
      return dryness;
    },
    update(dt: number, held: boolean): boolean {
      if (held) shutFor = Math.max(shutFor - dt, MIN_BLINK_MS);
      else shutFor = Math.max(0, shutFor - dt);

      if (shutFor > 0) {
        dryness = Math.max(0, dryness - dt / 100);
        return true;
      }
      dryness = Math.min(1, dryness + dt / DRY_MS);
      if (dryness >= 1) {
        shutFor = FORCED_BLINK_MS;
        return true;
      }
      return false;
    },
  };
}
