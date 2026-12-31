import type { Input } from "@/engines/nemesis/world";

const MOVE: Record<string, readonly [number, number]> = { KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };
const PRESS: Record<string, "dash" | "skill" | "alt" | "special" | "fire"> = { Space: "dash", ShiftLeft: "dash", ShiftRight: "dash", KeyQ: "skill", KeyE: "alt", KeyR: "special", KeyF: "fire" };
export interface Stick {
  side: "move" | "aim";
  x: number;
  y: number;
  dx: number;
  dy: number;
}
const REACH = 44;

/** 자판, 마우스, 손가락 여러 개를 한 가지 조작으로 모은다. */
export function createInput(canvas: HTMLElement, onStick: (side: Stick["side"], stick: Stick | null) => void) {
  const held = new Set<string>();
  const down = { dash: false, skill: false, alt: false, special: false, fire: false };
  /** 한 걸음보다 짧게 눌렀다 떼도 놓치지 않는다. */
  const tapped = { dash: false, skill: false, alt: false, special: false };
  const sticks: Partial<Record<Stick["side"], Stick & { id: number }>> = {};
  /** 화면에 늘 보이는 조이스틱이 보낸 값. */
  const pushed = { dx: 0, dy: 0 };
  const mouse = { x: 0, y: 0, left: false, right: false, seen: false };

  /** 왼손으로 단추를 누르면 움직이는 쪽이 오른쪽이 된다. */
  const layout = { flip: false };
  const local = (event: PointerEvent): [number, number] => {
    const box = canvas.getBoundingClientRect();
    return [event.clientX - box.left, event.clientY - box.top];
  };
  const start = (event: PointerEvent) => {
    const [x, y] = local(event);
    if (event.pointerType === "mouse") {
      Object.assign(mouse, { x, y, seen: true });
      if (event.button === 0) mouse.left = true;
      if (event.button === 2) mouse.right = tapped.special = true;
      canvas.setPointerCapture(event.pointerId);
      return;
    }
    event.preventDefault();
    const side = x < canvas.clientWidth * 0.5 !== layout.flip ? "move" : "aim";
    if (sticks[side]) return;
    canvas.setPointerCapture(event.pointerId);
    const stick = { id: event.pointerId, side, x, y, dx: 0, dy: 0 } as const;
    sticks[side] = { ...stick };
    onStick(side, sticks[side]!);
  };
  const move = (event: PointerEvent) => {
    const [x, y] = local(event);
    if (event.pointerType === "mouse") {
      Object.assign(mouse, { x, y, seen: true });
      return;
    }
    for (const side of ["move", "aim"] as const) {
      const s = sticks[side];
      if (!s || s.id !== event.pointerId) continue;
      let dx = x - s.x;
      let dy = y - s.y;
      const far = Math.hypot(dx, dy);
      if (far > REACH) {
        // 손가락이 멀리 가면 가운데가 따라온다.
        const over = 1 - REACH / far;
        s.x += dx * over;
        s.y += dy * over;
        dx -= dx * over;
        dy -= dy * over;
      }
      s.dx = dx / REACH;
      s.dy = dy / REACH;
      onStick(side, s);
    }
  };
  const end = (event: PointerEvent) => {
    if (event.pointerType === "mouse") {
      if (event.button === 0) mouse.left = false;
      if (event.button === 2) mouse.right = false;
      return;
    }
    for (const side of ["move", "aim"] as const) {
      if (sticks[side]?.id !== event.pointerId) continue;
      delete sticks[side];
      onStick(side, null);
    }
  };
  const menu = (event: Event) => event.preventDefault();
  canvas.addEventListener("pointerdown", start);
  canvas.addEventListener("pointermove", move);
  canvas.addEventListener("pointerup", end);
  canvas.addEventListener("pointercancel", end);
  canvas.addEventListener("contextmenu", menu);

  return {
    mouse,
    layout,
    press(code: string) {
      if (MOVE[code]) held.add(code);
      else if (PRESS[code]) {
        const key = PRESS[code];
        if (key !== "fire" && !down[key]) tapped[key] = true;
        down[key] = true;
      } else return false;
      return true;
    },
    release(code: string) {
      held.delete(code);
      if (PRESS[code]) down[PRESS[code]] = false;
    },
    push(dx: number, dy: number) {
      pushed.dx = dx;
      pushed.dy = dy;
    },
    button(key: "dash" | "skill" | "alt" | "special", on: boolean) {
      if (on) tapped[key] = true;
      down[key] = on;
    },
    /** aim은 겨눌 방향을 정하는 함수. 손가락으로 직접 겨누고 있으면 그쪽을 쓴다. */
    read(out: Input, auto: { fire: boolean }, aim: () => number) {
      let x = 0;
      let y = 0;
      for (const code of held) {
        x += MOVE[code][0];
        y += MOVE[code][1];
      }
      const s = sticks.move ?? pushed;
      if (!x && !y) {
        const far = Math.hypot(s.dx, s.dy);
        if (far > 0.18) {
          const want = Math.min(1, 0.45 + far * 0.75) / far;
          x = s.dx * want;
          y = s.dy * want;
        }
      }
      out.x = x;
      out.y = y;
      const a = sticks.aim;
      const manual = a && Math.hypot(a.dx, a.dy) > 0.25;
      out.aim = manual ? Math.atan2(a.dy, a.dx) : aim();
      out.fire = auto.fire || mouse.left || down.fire || Boolean(manual);
      out.dash = tapped.dash || down.dash;
      out.special = tapped.special || mouse.right || down.special;
      out.skill = tapped.skill || down.skill;
      out.alt = tapped.alt || down.alt;
      tapped.dash = tapped.special = tapped.skill = tapped.alt = false;
      return out;
    },
    clear() {
      held.clear();
      for (const key of ["dash", "skill", "alt", "special", "fire"] as const) down[key] = false;
      tapped.dash = tapped.special = tapped.skill = tapped.alt = false;
      mouse.left = mouse.right = false;
      pushed.dx = pushed.dy = 0;
      for (const side of ["move", "aim"] as const) {
        delete sticks[side];
        onStick(side, null);
      }
    },
    dispose() {
      canvas.removeEventListener("pointerdown", start);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerup", end);
      canvas.removeEventListener("pointercancel", end);
      canvas.removeEventListener("contextmenu", menu);
    },
  };
}
export type Controls = ReturnType<typeof createInput>;
