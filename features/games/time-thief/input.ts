import { ACT_KEY, DASH_KEY, POWER_KEY, SNEAK_KEY, way } from "../../../engines/heist/input.ts";
import type { Steer } from "./records.ts";

const H = Math.SQRT1_2;
/**
 * 화면의 오른쪽(sx)과 아래(sy)를 바닥의 x, y로 바꾼다. 화면의 오른쪽은 바닥의 (1, -1), 아래는 (1, 1)이다.
 * 바닥은 위아래로 1/√3만큼 눌려 보이므로, 막대가 가리킨 쪽과 걷는 쪽이 눈에 같아지려면 아래 성분을 √3배 해야 한다.
 */
export const toFloor = (sx: number, sy: number, squash = true): [number, number] => {
  const d = squash ? sy * Math.sqrt(3) : sy;
  return [(sx + d) * H, (d - sx) * H];
};
const KEYS: Record<string, "up" | "down" | "left" | "right" | "sneak" | "back"> = {
  KeyW: "up", ArrowUp: "up", KeyS: "down", ArrowDown: "down", KeyA: "left", ArrowLeft: "left", KeyD: "right", ArrowRight: "right",
  ShiftLeft: "sneak", ShiftRight: "sneak", KeyR: "back",
};
export function createInput() {
  const held = new Set<string>();
  let stick: [number, number] = [0, 0];
  let once = 0;
  let steer: Steer = "screen";
  let back = false;
  let soft = false;
  return {
    setSteer(next: Steer) {
      steer = next;
    },
    /** 이 판이 쓰는 글쇠면 true. */
    key(code: string, down: boolean) {
      const k = KEYS[code];
      if (k) {
        if (down) held.add(code);
        else held.delete(code);
        return true;
      }
      const bit = { Space: DASH_KEY, KeyE: ACT_KEY, KeyQ: POWER_KEY }[code];
      if (bit && down) once |= bit;
      return !!bit;
    },
    /** 한 번 누른 것은 다음 걸음 하나가 가져간다. */
    tap(kind: "dash" | "act" | "power") {
      once |= { dash: DASH_KEY, act: ACT_KEY, power: POWER_KEY }[kind];
    },
    setStick(x: number, y: number) {
      stick = [x, y];
    },
    setBack(on: boolean) {
      back = on;
    },
    setSoft(on: boolean) {
      soft = on;
    },
    get rewinding() {
      return back || [...held].some((c) => KEYS[c] === "back");
    },
    clear() {
      held.clear();
      stick = [0, 0];
      once = 0;
      back = false;
    },
    drain() {
      once = 0;
    },
    take() {
      const on = (k: string) => [...held].some((c) => KEYS[c] === k);
      const sx = (on("right") ? 1 : 0) - (on("left") ? 1 : 0);
      const sy = (on("down") ? 1 : 0) - (on("up") ? 1 : 0);
      let code = 0;
      const push = Math.hypot(...stick);
      if (push > 0.22) code = way(...toFloor(stick[0], stick[1]));
      else if (sx || sy) code = steer === "aisle" ? way(sx || 0, sy || 0) : way(...toFloor(sx, sy, false));
      if (on("sneak") || soft || (push > 0.22 && push < 0.55)) code |= SNEAK_KEY;
      code |= once;
      once = 0;
      return code;
    },
  };
}
export type Input = ReturnType<typeof createInput>;
