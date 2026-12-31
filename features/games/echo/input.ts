import type { Input } from "@/engines/echo/world";

const KEYS: Record<string, readonly [number, number]> = { ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] };
const DASH = new Set(["Space", "ShiftLeft", "ShiftRight"]);

export interface Stick {
  /** 처음 닿은 자리와 지금 자리. 캔버스 왼쪽 위가 0이다. */
  x: number;
  y: number;
  dx: number;
  dy: number;
}
/**
 * 자판과 손가락을 한 가지 입력으로 모은다.
 * 여러 손가락 가운데 처음 닿은 하나가 조이스틱이 되고, 대시 단추는 따로 눌린다.
 */
export function createInput(canvas: HTMLElement, onStick: (stick: Stick | null) => void) {
  const held = new Set<string>();
  const input: Input = { x: 0, y: 0, dash: false };
  let stick: (Stick & { id: number }) | null = null;
  /** 화면에 늘 보이는 조이스틱이 보낸 값. */
  const pushed = { dx: 0, dy: 0 };
  let tapped = false;
  let dashHeld = false;
  const REACH = 46;

  const down = (event: PointerEvent) => {
    if (stick || (event.pointerType === "mouse" && event.button !== 0)) return;
    event.preventDefault();
    canvas.setPointerCapture(event.pointerId);
    const box = canvas.getBoundingClientRect();
    stick = { id: event.pointerId, x: event.clientX - box.left, y: event.clientY - box.top, dx: 0, dy: 0 };
    onStick(stick);
  };
  const move = (event: PointerEvent) => {
    if (!stick || event.pointerId !== stick.id) return;
    const box = canvas.getBoundingClientRect();
    let dx = event.clientX - box.left - stick.x;
    let dy = event.clientY - box.top - stick.y;
    const far = Math.hypot(dx, dy);
    if (far > REACH) {
      // 손가락이 멀리 가면 가운데가 따라온다. 방향을 바꿀 때 되돌아올 거리가 늘 짧다.
      const over = 1 - REACH / far;
      stick.x += dx * over;
      stick.y += dy * over;
      dx -= dx * over;
      dy -= dy * over;
    }
    stick.dx = dx / REACH;
    stick.dy = dy / REACH;
    onStick(stick);
  };
  const up = (event: PointerEvent) => {
    if (!stick || event.pointerId !== stick.id) return;
    stick = null;
    onStick(null);
  };
  canvas.addEventListener("pointerdown", down);
  canvas.addEventListener("pointermove", move);
  canvas.addEventListener("pointerup", up);
  canvas.addEventListener("pointercancel", up);

  return {
    /** 게임이 쓰는 키면 true. */
    press(code: string) {
      if (DASH.has(code)) tapped = dashHeld = true;
      else if (KEYS[code]) held.add(code);
      else return false;
      return true;
    },
    release(code: string) {
      if (DASH.has(code)) dashHeld = false;
      held.delete(code);
    },
    push(dx: number, dy: number) {
      pushed.dx = dx;
      pushed.dy = dy;
    },
    dash(on: boolean) {
      if (on) tapped = true;
      dashHeld = on;
    },
    read(): Input {
      let x = 0;
      let y = 0;
      for (const code of held) {
        x += KEYS[code][0];
        y += KEYS[code][1];
      }
      if (!x && !y) {
        ({ dx: x, dy: y } = stick ?? pushed);
        // 조금만 밀어도 거의 다 빨라진다. 손가락으로는 세밀한 속도보다 방향이 중요하다.
        const far = Math.hypot(x, y);
        if (far > 0.16) {
          const want = Math.min(1, 0.45 + far * 0.75) / far;
          x *= want;
          y *= want;
        } else x = y = 0;
      }
      input.x = x;
      input.y = y;
      // 한 걸음보다 짧게 눌렀다 떼도 놓치지 않는다.
      input.dash = tapped || dashHeld;
      tapped = false;
      return input;
    },
    clear() {
      held.clear();
      stick = null;
      pushed.dx = pushed.dy = 0;
      tapped = dashHeld = false;
      onStick(null);
    },
    dispose() {
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerup", up);
      canvas.removeEventListener("pointercancel", up);
    },
  };
}
export type Controls = ReturnType<typeof createInput>;
