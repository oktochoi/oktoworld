import type { P } from "@/engines/ink/geometry";
import { createRandom } from "@/engines/random";

/** 손으로 그은 듯한 선. scripts/ink-lab/experiments.mjs가 쓰는 것과 같은 식이다. */
export const hand = (n: number, shake = 0.004, seed = 3): P[] => {
  const r = createRandom(seed);
  return Array.from({ length: n }, (_, i): P => {
    const t = i / (n - 1);
    return [1 + 8 * t + Math.sin(t * 21) * 0.25 + (r() - 0.5) * shake * 2, 5 + Math.sin(t * 9) * 1.2 + Math.sin(t * 27) * 0.18 + (r() - 0.5) * shake * 2];
  });
};
