/**
 * 같은 네발이 40마리 × 12초를 세 물리엔진에서 돌려 시간과 뼈의 오차를 견준다. 다른 개체와는 부딪히지 않는다.
 * matter-js와 @dimforge/rapier2d-compat은 이 저장소에 설치하지 않았다. 두 패키지를 받은 다른 폴더에
 * 이 파일을 복사하고 OKTO=<저장소 경로> node engines.mjs 로 돌린다.
 */
import M from "matter-js";
import RAPIER from "@dimforge/rapier2d-compat";
const R = new URL("../../engines/evolution/", process.env.OKTO ? `file://${process.env.OKTO}/scripts/evolution-lab/` : import.meta.url).href;
const { PRESETS } = await import(R + "presets.ts");
const { Body, STEP } = await import(R + "physics.ts");
const { createTerrain, EARTH } = await import(R + "terrain.ts");
const { createRandom, wave } = await import(new URL("../random.ts", R).href);
const { amplitudeOf, frequencyOf } = await import(R + "genome.ts");
const c = PRESETS[0].creature, n = c.muscles.length * 3, rnd = createRandom(1), N = 40, genes = Array.from({ length: N }, () => Array.from({ length: n }, () => rnd()));
const len = (l) => Math.hypot(c.nodes[l.a].x - c.nodes[l.b].x, c.nodes[l.a].y - c.nodes[l.b].y);
const strain = (get, rest2) => Math.max(...c.bones.map((l, k) => {
  const p = get(l.a), q = get(l.b);
  return Math.abs(Math.hypot(p.x - q.x, p.y - q.y) / rest2[k] - 1);
}));
const rest = c.bones.map(len);
const show = (name, ms, st, d, re) => console.log(name.padEnd(26), `${ms.toFixed(0)}ms`, `뼈 오차 최대 ${(st * 100).toFixed(1)}%`, `거리 중앙값 ${d.sort((a2, b) => a2 - b)[N >> 1].toFixed(1)} 최대 ${d[N - 1].toFixed(1)}`, "다시 돌려 같은가", re);
const own = () => {
  const b = new Body(c, createTerrain(EARTH), { gravity: 9.8 });
  let st = 0;
  const d = [];
  for (const g of genes) {
    b.reset(g);
    for (let i = 0; i < 12 / STEP; i++) {
      b.step();
      if (i % 48 == 0) st = Math.max(st, b.strain());
    }
    d.push(b.distance);
  }
  return { st, d };
};
own();
let t = performance.now(), a = own();
t = performance.now() - t;
show("직접(XPBD 1/480)", t, a.st, [...a.d], String(own().d) === String(a.d));
await RAPIER.init();
const rap = (hz) => {
  let st = 0;
  const d = [];
  for (const g of genes) {
    const w = new RAPIER.World({ x: 0, y: -9.8 });
    w.timestep = 1 / hz;
    w.createCollider(RAPIER.ColliderDesc.cuboid(500, 1).setTranslation(0, -1).setFriction(1).setCollisionGroups(65538));
    const B = c.nodes.map((p) => {
      const b = w.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(p.x, p.y + p.radius));
      w.createCollider(RAPIER.ColliderDesc.ball(p.radius).setMass(p.mass).setFriction(p.friction).setCollisionGroups(131073), b);
      return b;
    });
    c.bones.forEach((l) => {
      w.createImpulseJoint(RAPIER.JointData.rope(len(l), { x: 0, y: 0 }, { x: 0, y: 0 }), B[l.a], B[l.b], true);
      w.createImpulseJoint(RAPIER.JointData.spring(len(l), 6e4, 35, { x: 0, y: 0 }, { x: 0, y: 0 }), B[l.a], B[l.b], true);
    });
    for (let i = 0; i < 12 * hz; i++) {
      const T = i / hz;
      c.muscles.forEach((l, k) => {
        const p = B[l.a].translation(), q = B[l.b].translation(), v = B[l.a].linvel(), u = B[l.b].linvel();
        const dx = q.x - p.x, dy = q.y - p.y, L = Math.hypot(dx, dy) || 1e-9;
        const tg = len(l) * (1 + amplitudeOf(g[k * 3]) * wave(frequencyOf(g[k * 3 + 1]) * T + g[k * 3 + 2]) * Math.min(1, T * 2));
        let f = 900 * (L - tg);
        f = Math.max(-110, Math.min(110, f)) + 35 * ((u.x - v.x) * dx + (u.y - v.y) * dy) / L;
        f /= hz * L;
        B[l.a].applyImpulse({ x: f * dx, y: f * dy }, true);
        B[l.b].applyImpulse({ x: -f * dx, y: -f * dy }, true);
      });
      w.step();
      if (i % Math.round(hz / 10) == 0) st = Math.max(st, strain((k) => B[k].translation(), rest));
    }
    d.push(B.reduce((s, b, k) => s + b.translation().x * c.nodes[k].mass, 0) / c.nodes.reduce((s, p) => s + p.mass, 0));
    w.free();
  }
  return { st, d };
};
for (const hz of [120, 480]) {
  t = performance.now();
  a = rap(hz);
  t = performance.now() - t;
  show(`Rapier 0.21 (1/${hz})`, t, a.st, [...a.d], hz == 120 ? String(rap(hz).d) === String(a.d) : "-");
}
const mat = (hz) => {
  const S = 100;
  let st = 0;
  const d = [];
  for (const g of genes) {
    const e = M.Engine.create({ gravity: { x: 0, y: 0.98, scale: 1e-3 } });
    const fl = M.Bodies.rectangle(0, 50, 1e5, 100, { isStatic: true, friction: 1, collisionFilter: { category: 1, mask: 2 } });
    const B = c.nodes.map((p) => {
      const b = M.Bodies.circle(p.x * S, -(p.y + p.radius) * S, p.radius * S, { friction: p.friction, frictionAir: 0, restitution: 0.1, collisionFilter: { category: 2, mask: 1 } });
      M.Body.setMass(b, p.mass);
      return b;
    });
    M.Composite.add(e.world, [fl, ...B]);
    c.bones.forEach((l) => M.Composite.add(e.world, M.Constraint.create({ bodyA: B[l.a], bodyB: B[l.b], length: len(l) * S, stiffness: 1 })));
    const ms = c.muscles.map((l) => {
      const k = M.Constraint.create({ bodyA: B[l.a], bodyB: B[l.b], length: len(l) * S, stiffness: 0.1, damping: 0.1 });
      M.Composite.add(e.world, k);
      return k;
    });
    for (let i = 0; i < 12 * hz; i++) {
      const T = i / hz;
      ms.forEach((k, j) => {
        k.length = S * len(c.muscles[j]) * (1 + amplitudeOf(g[j * 3]) * wave(frequencyOf(g[j * 3 + 1]) * T + g[j * 3 + 2]) * Math.min(1, T * 2));
      });
      M.Engine.update(e, 1e3 / hz);
      if (i % Math.round(hz / 10) == 0) st = Math.max(st, strain((k) => ({ x: B[k].position.x / S, y: B[k].position.y / S }), rest));
    }
    d.push(B.reduce((s, b, k) => s + b.position.x / S * c.nodes[k].mass, 0) / c.nodes.reduce((s, p) => s + p.mass, 0));
  }
  return { st, d };
};
for (const hz of [60, 120]) {
  t = performance.now();
  a = mat(hz);
  t = performance.now() - t;
  show(`Matter.js 0.20 (1/${hz})`, t, a.st, [...a.d], hz == 60 ? String(mat(hz).d) === String(a.d) : "-");
}
