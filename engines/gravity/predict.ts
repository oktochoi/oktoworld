import type { Merge } from "./collisions.ts";
import { createStepper } from "./simulation.ts";
import { STEP } from "./units.ts";
import { World, type BodyInput } from "./world.ts";

export interface Prediction {
  /** x, y가 번갈아 들어 있다. */
  points: Float32Array;
  count: number;
  /** 다른 천체와 닿을 것으로 보이는 자리. */
  hit: { x: number; y: number; targetId: number } | null;
}

/**
 * 던지려는 천체의 앞날을 복사한 세계에서 미리 계산한다. 원래 세계는 건드리지 않는다.
 * 무거운 순서로 heavy개만 넣고 단계도 넓게 잡으므로 근사다. 오래된 뒤일수록 틀린다.
 */
export function createPredictor({
  maxPoints = 360,
  heavy = 16,
  stride = 2,
  budget = 4,
}: { maxPoints?: number; heavy?: number; stride?: number; budget?: number } = {}) {
  const copy = new World(heavy + 1);
  const points = new Float32Array(maxPoints * 2);

  return function predict(
    world: World,
    body: BodyInput,
    { seconds = 24, relativeTo = -1 }: { seconds?: number; relativeTo?: number } = {},
  ): Prediction {
    copy.clear();
    const order = Array.from({ length: world.count }, (_, i) => i)
      .sort((a, b) => world.mass[b] - world.mass[a])
      .slice(0, heavy);
    const ids = new Map<number, number>();
    let anchor = -1;
    for (const i of order) {
      const id = copy.add(world.read(i));
      ids.set(id, world.id[i]);
      if (world.id[i] === relativeTo) anchor = id;
    }
    const own = copy.add(body);
    let hit: Prediction["hit"] = null;
    const onMerge = (merge: Merge) => {
      if (merge.id !== own && merge.lostId !== own) return;
      const target = merge.id === own ? merge.lostId : merge.id;
      hit = { x: merge.x, y: merge.y, targetId: ids.get(target) ?? -1 };
    };

    const stepper = createStepper();
    const dt = STEP * stride;
    const steps = Math.ceil(seconds / dt);
    const every = Math.max(1, Math.ceil(steps / (maxPoints - 2)));
    const anchorIndex = () => (anchor < 0 ? -1 : copy.indexOf(anchor));
    const baseIndex = anchorIndex();
    const baseX = baseIndex < 0 ? 0 : copy.x[baseIndex];
    const baseY = baseIndex < 0 ? 0 : copy.y[baseIndex];
    const deadline = performance.now() + budget;
    let count = 0;
    const record = (x: number, y: number) => {
      if (count >= maxPoints) return;
      const a = anchorIndex();
      points[count * 2] = a < 0 ? x : x - copy.x[a] + baseX;
      points[count * 2 + 1] = a < 0 ? y : y - copy.y[a] + baseY;
      count++;
    };
    record(body.x, body.y);
    for (let step = 1; step <= steps; step++) {
      stepper.step(copy, dt, onMerge);
      const struck = hit as Prediction["hit"];
      if (struck) {
        record(struck.x, struck.y);
        struck.x = points[(count - 1) * 2];
        struck.y = points[(count - 1) * 2 + 1];
        break;
      }
      if (step % every === 0) {
        const i = copy.indexOf(own);
        record(copy.x[i], copy.y[i]);
        if (performance.now() > deadline) break;
      }
    }
    return { points, count, hit };
  };
}
