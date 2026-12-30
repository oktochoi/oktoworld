import type { Game } from "@/engines/laser/game";
import { Puppet } from "@/engines/laser/bots";
import type { View } from "./draw/palette";

export type Pad = "left" | "right" | "down" | "handL" | "handR" | "out";
const KEYS: Record<string, Pad> = {
  ArrowLeft: "left", KeyA: "left", ArrowRight: "right", KeyD: "right", ArrowDown: "down", KeyS: "down",
  KeyQ: "handL", KeyE: "handR", KeyW: "out", ArrowUp: "out",
};

/**
 * 카메라 없이 몸을 움직인다. 카메라와 같은 관절을 만들어 같은 판정을 받는다.
 * 손은 누른 쪽에 있는 판이나 구슬로 뻗고, 없으면 위로 든다. 화면을 누르면 그 자리로 가까운 손이 간다.
 */
export function createInput(canvas: HTMLElement, view: () => View) {
  const held = new Map<Pad, number>();
  const points = new Map<number, [number, number]>();
  let on = false;
  const press = (pad: Pad, down: boolean) => {
    if (down) held.set(pad, (held.get(pad) ?? 0) + 1);
    else held.delete(pad);
  };
  const place = (event: PointerEvent) => {
    const box = canvas.getBoundingClientRect();
    const v = view();
    points.set(event.pointerId, [(event.clientX - box.left - v.x) / v.k, (event.clientY - box.top - v.y) / v.k]);
  };
  const start = (event: PointerEvent) => {
    if (!on || event.button > 0) return;
    canvas.setPointerCapture(event.pointerId);
    place(event);
  };
  const move = (event: PointerEvent) => points.has(event.pointerId) && place(event);
  const end = (event: PointerEvent) => points.delete(event.pointerId);
  canvas.addEventListener("pointerdown", start);
  canvas.addEventListener("pointermove", move);
  canvas.addEventListener("pointerup", end);
  canvas.addEventListener("pointercancel", end);
  return {
    press,
    key(code: string, down: boolean) {
      const pad = KEYS[code];
      if (!pad) return false;
      if (down) held.set(pad, 1);
      else held.delete(pad);
      return true;
    },
    enable(value: boolean) {
      on = value;
    },
    clear() {
      held.clear();
      points.clear();
    },
    /** 누른 것을 몸의 목표로 옮긴다. */
    aim(puppet: Puppet, game: Game) {
      puppet.toLean = (held.has("right") ? 1 : 0) - (held.has("left") ? 1 : 0);
      // 단추로는 중간에 멈출 수 없으므로 두 빛의 사이와 안전 구역에서는 그 자리에 선다.
      for (const { attack: a, settled } of game.watches) if (!settled && !a.fake && (a.kind === "gate" || a.kind === "zone") && a.side === puppet.toLean) puppet.toLean = a.side * a.need;
      puppet.toDuck = held.has("down") ? 1 : 0;
      const [l, r] = [held.has("handL"), held.has("handR")];
      puppet.hands.fill(NaN);
      puppet.arms = held.has("out") ? "out" : "rest";
      const marks: [number, number][] = [];
      for (const w of game.watches) if (w.attack.pads && !w.settled) marks.push(...w.attack.pads);
      for (const o of game.orbs) marks.push([o.x, o.y]);
      const near = (side: -1 | 1) => marks.filter(([x]) => x * side > 0)[0];
      const put = (side: -1 | 1, at: readonly [number, number]) => {
        const k = side < 0 ? 0 : 2;
        // 손의 가운데는 손목보다 조금 앞에 있다.
        puppet.hands[k] = at[0] - side * 0.06;
        puppet.hands[k + 1] = at[1] + 0.12;
      };
      if (puppet.arms === "rest") {
        const [ml, mr] = [l && near(-1), r && near(1)];
        if (ml) put(-1, ml);
        if (mr) put(1, mr);
        const [upL, upR] = [l && !ml, r && !mr];
        if (upL || upR) puppet.arms = upL && upR ? "up" : upL ? "left" : "right";
      }
      for (const at of points.values()) {
        const side = at[0] < puppet.body.p[0] ? -1 : 1;
        put(side, at);
        puppet.arms = "rest";
      }
    },
    dispose() {
      canvas.removeEventListener("pointerdown", start);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerup", end);
      canvas.removeEventListener("pointercancel", end);
    },
  };
}
