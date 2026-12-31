import { atan2, cos, sin } from "./exact.ts";

/** planck은 불릴 때 Math의 함수를 한 번 붙잡아 둔다. 그 순간에만 우리 것을 건넨다. */
export const kept = { sin: Math.sin, cos: Math.cos, atan2: Math.atan2 };
Object.assign(Math, { sin, cos, atan2 });
