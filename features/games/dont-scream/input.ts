import type { Controls } from "@/engines/scream/game";

export type Press = "act" | "light" | "use" | "next" | "bag" | "pause";
const MOVE: Record<string, readonly [number, number]> = { KeyW: [0, 1], KeyS: [0, -1], KeyA: [-1, 0], KeyD: [1, 0] };
const TURN: Record<string, readonly [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };
const PRESS: Record<string, Press> = { KeyE: "act", KeyF: "light", KeyQ: "use", KeyR: "next", Tab: "bag", Escape: "pause" };

/** 자판과 마우스, 손가락을 한 가지 조작으로 모은다. */
export function createInput(onPress: (p: Press) => void) {
  const keys = new Set<string>();
  const stick = { x: 0, y: 0 };
  const held = { run: false, crouch: false, act: false };
  /** C는 눌러 두지 않아도 되게 켜고 끈다. */
  let low = false;
  const out: Controls = { x: 0, y: 0, yaw: 0, pitch: 0, run: false, crouch: false, hold: false };
  return {
    out,
    /** 한 프레임의 조작을 읽는다. */
    read(dt: number, look: number): Controls {
      let [x, y] = [stick.x, stick.y];
      let [tx, ty] = [0, 0];
      for (const k of keys) {
        const m = MOVE[k];
        const t = TURN[k];
        if (m) [x, y] = [x + m[0], y + m[1]];
        if (t) [tx, ty] = [tx + t[0], ty + t[1]];
      }
      const l = Math.hypot(x, y);
      [out.x, out.y] = l > 1 ? [x / l, y / l] : [x, y];
      out.yaw += tx * dt * 2.1 * look;
      out.pitch = Math.max(-1.35, Math.min(1.35, out.pitch + ty * dt * 1.5 * look));
      out.run = held.run || keys.has("ShiftLeft") || keys.has("ShiftRight");
      out.crouch = low || held.crouch || keys.has("ControlLeft");
      out.hold = held.act || keys.has("KeyE");
      return out;
    },
    turn(dx: number, dy: number) {
      out.yaw += dx;
      out.pitch = Math.max(-1.35, Math.min(1.35, out.pitch - dy));
    },
    key(code: string, down: boolean, repeat: boolean) {
      if (!down) return keys.delete(code);
      if (code in MOVE || code in TURN || code.startsWith("Shift") || code === "ControlLeft") {
        keys.add(code);
        return true;
      }
      if (code === "KeyC") {
        if (!repeat) low = !low;
        return true;
      }
      const p = PRESS[code];
      if (!p) return false;
      if (code === "KeyE") keys.add(code);
      if (!repeat) onPress(p);
      return true;
    },
    move(x: number, y: number) {
      stick.x = x;
      stick.y = y;
    },
    hold(what: keyof typeof held, down: boolean) {
      held[what] = down;
      if (what === "act" && down) onPress("act");
    },
    get low() {
      return low || held.crouch;
    },
    aim(yaw: number, pitch = 0) {
      out.yaw = yaw;
      out.pitch = pitch;
    },
    /** 멈추거나 창을 벗어나면 눌린 것을 모두 뗀다. */
    clear(all = false) {
      keys.clear();
      stick.x = stick.y = 0;
      held.run = held.act = false;
      if (all) low = held.crouch = false;
    },
  };
}
