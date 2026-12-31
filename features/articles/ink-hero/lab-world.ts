import { Box, Circle, World, type Body } from "@/engines/ink/planck";
import { addMass, massOf, type P } from "@/engines/ink/geometry";
import { INKS, THICK, type InkId } from "@/engines/ink/materials";

export interface Piece {
  ink: InkId;
  points: P[];
}
/** 기운 판을 평평하게 눕힌 세계. 중력을 대신 기울인다. */
export const tilted = (degrees: number, friction = 10) => {
  const a = (degrees * Math.PI) / 180;
  const world = new World({ gravity: { x: 10 * Math.sin(a), y: -10 * Math.cos(a) } });
  world.createBody().createFixture({ shape: new Box(80, 1, { x: 0, y: -1 }), friction });
  return world;
};
/** 획들을 게임과 같은 식으로 한 물체에 담는다. */
export function solid(world: World, pieces: readonly Piece[], extra: { x: number; y: number; r: number; mass: number }[] = [], friction = 10) {
  const list = [...pieces.map((s) => massOf(s.points, THICK, INKS[s.ink].density)), ...extra.map((e) => ({ mass: e.mass, x: e.x, y: e.y, inertia: (e.mass * e.r * e.r) / 2 }))];
  const all = addMass(list);
  const body = world.createBody({ type: "dynamic", position: { x: all.x, y: all.y } });
  for (const s of pieces)
    s.points.slice(1).forEach((b, i) => {
      const a = s.points[i];
      body.createFixture({ shape: new Box(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2, THICK / 2, { x: (a[0] + b[0]) / 2 - all.x, y: (a[1] + b[1]) / 2 - all.y }, Math.atan2(b[1] - a[1], b[0] - a[0])), density: 1, friction });
    });
  for (const e of extra) body.createFixture({ shape: new Circle({ x: e.x - all.x, y: e.y - all.y }, e.r), density: 1, friction });
  body.setMassData({ mass: all.mass, center: { x: 0, y: 0 }, I: all.inertia });
  return { body, center: all };
}
export type { Body };
