import { EAST, NORTH, SOUTH, WEST, type Direction } from "@/engines/maze/maze";

/** 글자판의 배열이 달라도 같은 자리의 키를 쓴다. 한글 입력 중에도 된다. */
export const KEYS: Record<string, Direction> = { ArrowUp: NORTH, KeyW: NORTH, ArrowRight: EAST, KeyD: EAST, ArrowDown: SOUTH, KeyS: SOUTH, ArrowLeft: WEST, KeyA: WEST };

export type TouchMode = "swipe" | "pad" | "stick";
export interface Hands {
  press(direction: Direction): void;
  release(direction: Direction): void;
  swipe(direction: Direction): void;
}

export const towards = (dx: number, dy: number): Direction => (Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? EAST : WEST) : dy > 0 ? SOUTH : NORTH);

/**
 * 판 위의 손가락. 스와이프는 손을 떼지 않고 이어서 꺾을 수 있고,
 * 조이스틱은 처음 닿은 자리를 가운데로 삼아 기울인 쪽으로 계속 간다.
 */
export function watchTouch(target: HTMLElement, hands: Hands, mode: () => TouchMode, onStick: (stick: { x: number; y: number; dx: number; dy: number } | null) => void) {
  let id = -1;
  let x = 0;
  let y = 0;
  let held: Direction | 0 = 0;
  const box = () => target.getBoundingClientRect();
  const down = (event: PointerEvent) => {
    if (event.pointerType === "mouse" || id !== -1 || mode() === "pad") return;
    id = event.pointerId;
    ({ clientX: x, clientY: y } = event);
    target.setPointerCapture(id);
    if (mode() === "stick") onStick({ x: x - box().left, y: y - box().top, dx: 0, dy: 0 });
  };
  const move = (event: PointerEvent) => {
    if (event.pointerId !== id) return;
    const dx = event.clientX - x;
    const dy = event.clientY - y;
    const far = Math.hypot(dx, dy);
    if (mode() === "swipe") {
      if (far < 22) return;
      hands.swipe(towards(dx, dy));
      // 다음 꺾임은 지금 자리에서 다시 잰다.
      ({ clientX: x, clientY: y } = event);
      return;
    }
    const k = Math.min(1, 44 / (far || 1));
    onStick({ x: x - box().left, y: y - box().top, dx: dx * k, dy: dy * k });
    const next = far > 12 ? towards(dx, dy) : 0;
    if (next === held) return;
    if (held) hands.release(held);
    if (next) hands.press(next);
    held = next;
  };
  const up = (event: PointerEvent) => {
    if (event.pointerId !== id) return;
    id = -1;
    if (held) hands.release(held);
    held = 0;
    onStick(null);
  };
  target.addEventListener("pointerdown", down);
  target.addEventListener("pointermove", move);
  target.addEventListener("pointerup", up);
  target.addEventListener("pointercancel", up);
  return () => {
    target.removeEventListener("pointerdown", down);
    target.removeEventListener("pointermove", move);
    target.removeEventListener("pointerup", up);
    target.removeEventListener("pointercancel", up);
  };
}
