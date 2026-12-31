/**
 * 물리 엔진 셋을 같은 장면으로 견준다. matter-js와 rapier는 이 저장소에 없으므로
 * 다른 폴더에 planck, matter-js, @dimforge/rapier2d-compat를 설치하고 그 폴더를 넘긴다.
 *   node scripts/ink-lab/engines.mjs /다른/폴더
 */
import { createRequire } from "node:module";
import { readFileSync, readdirSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { pathToFileURL } from "node:url";
const home = process.argv[2];
const need = createRequire(home + "/x.js");
const planck = need("planck");
const Matter = need("matter-js");
const RAPIER = (await import(pathToFileURL(need.resolve("@dimforge/rapier2d-compat")).href)).default;
await RAPIER.init();

/** 물결선. 두께 0.16m. */
const wave = (n) => Array.from({ length: n + 1 }, (_, i) => [-2 + (4 * i) / n, 0.5 * Math.sin((i / n) * 9)]);
const pieces = (p) => p.slice(1).map((b, i) => ({ x: (p[i][0] + b[0]) / 2, y: (p[i][1] + b[1]) / 2, l: Math.hypot(b[0] - p[i][0], b[1] - p[i][1]), a: Math.atan2(b[1] - p[i][1], b[0] - p[i][0]) }));
const H = 0.08;
const engines = {
  planck(bullet = false) {
    const world = new planck.World({ gravity: { x: 0, y: -10 } });
    world.createBody().createFixture({ shape: new planck.Edge({ x: -50, y: 0 }, { x: 50, y: 0 }), friction: 0.5 });
    return {
      stroke(y, n, fixed) {
        const b = world.createBody({ type: fixed ? "static" : "dynamic", position: { x: 0, y } });
        for (const s of pieces(wave(n))) b.createFixture({ shape: new planck.Box(s.l / 2, H, { x: s.x, y: s.y }, s.a), density: 1, friction: 0.5 });
        return b;
      },
      ball(x, y, vy) {
        const b = world.createBody({ type: "dynamic", position: { x, y }, bullet });
        b.createFixture({ shape: new planck.Circle(0.2), density: 1 });
        b.setLinearVelocity({ x: 0, y: vy });
        return b;
      },
      step: () => world.step(1 / 60, 8, 3),
      at: (b) => [b.getPosition().x, b.getPosition().y, b.getAngle()],
    };
  },
  matter() {
    // 미터를 100px로. Matter의 기본값이 화면 단위에 맞춰져 있다.
    const U = 100;
    const engine = Matter.Engine.create({ gravity: { x: 0, y: -1 } });
    Matter.Composite.add(engine.world, Matter.Bodies.rectangle(0, -5 * U, 100 * U, 10 * U, { isStatic: true, friction: 0.5 }));
    return {
      stroke(y, n, fixed) {
        const parts = pieces(wave(n)).map((s) => Matter.Bodies.rectangle(s.x * U, s.y * U, s.l * U, 2 * H * U, { angle: s.a }));
        const b = Matter.Body.create({ parts, isStatic: fixed, friction: 0.5 });
        Matter.Body.setPosition(b, { x: b.position.x, y: b.position.y + y * U });
        Matter.Composite.add(engine.world, b);
        return b;
      },
      ball(x, y, vy) {
        const b = Matter.Bodies.circle(x * U, y * U, 0.2 * U);
        Matter.Body.setVelocity(b, { x: 0, y: (vy * U) / 60 });
        Matter.Composite.add(engine.world, b);
        return b;
      },
      step: () => Matter.Engine.update(engine, 1000 / 60),
      at: (b) => [b.position.x / U, b.position.y / U, b.angle],
    };
  },
  rapier(ccd = false) {
    const world = new RAPIER.World({ x: 0, y: -10 });
    world.timestep = 1 / 60;
    world.createCollider(RAPIER.ColliderDesc.cuboid(50, 5).setTranslation(0, -5).setFriction(0.5));
    return {
      stroke(y, n, fixed) {
        const b = world.createRigidBody((fixed ? RAPIER.RigidBodyDesc.fixed() : RAPIER.RigidBodyDesc.dynamic()).setTranslation(0, y));
        for (const s of pieces(wave(n))) world.createCollider(RAPIER.ColliderDesc.capsule(s.l / 2, H).setTranslation(s.x, s.y).setRotation(s.a - Math.PI / 2).setFriction(0.5), b);
        return b;
      },
      ball(x, y, vy) {
        const b = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(x, y).setLinvel(0, vy).setCcdEnabled(ccd));
        world.createCollider(RAPIER.ColliderDesc.ball(0.2), b);
        return b;
      },
      step: () => world.step(),
      at: (b) => [b.translation().x, b.translation().y, b.rotation()],
    };
  },
};
const out = {};
const variants = [["planck", false], ["planck + bullet", true], ["matter", false], ["rapier", false], ["rapier + ccd", true]];
for (const [name, fast] of variants) {
  const make = engines[name.split(" ")[0]];
  // 1. 빠른 공이 고정된 얇은 선을 지나치는가. 시작 높이를 조금씩 바꿔 100번
  let through = 0;
  for (let k = 0; k < 100; k++) {
    const w = make(fast);
    w.stroke(5, 24, true);
    const b = w.ball(-1.2 + k * 0.024, 9 + (k % 10) * 0.07, -60);
    for (let i = 0; i < 9; i++) w.step();
    if (w.at(b)[1] < 4) through++;
  }
  // 2. 떨어뜨린 물결선 열 개가 쌓여 멎는가, 한 걸음에 얼마나 걸리는가
  const w = make(fast);
  const bodies = Array.from({ length: 10 }, (_, i) => w.stroke(1.2 + i * 1.3, 24, false));
  const times = [];
  for (let i = 0; i < 1200; i++) {
    const t = performance.now();
    w.step();
    times.push(performance.now() - t);
  }
  const before = bodies.map((b) => w.at(b));
  for (let i = 0; i < 60; i++) w.step();
  const drift = Math.max(...bodies.map((b, i) => Math.hypot(w.at(b)[0] - before[i][0], w.at(b)[1] - before[i][1])));
  const moving = times.slice(60, 360).sort((a, b) => a - b);
  out[name] = { through, drift: +drift.toFixed(5), stepMedianMs: +moving[150].toFixed(3), stepP95Ms: +moving[285].toFixed(3), lowest: +Math.min(...bodies.map((b) => w.at(b)[1])).toFixed(2) };
}
const size = (f) => ({ min: readFileSync(f).length, gzip: gzipSync(readFileSync(f)).length });
const rd = home + "/node_modules/@dimforge/rapier2d-compat/dist/";
out.size = {
  planck: size(home + "/node_modules/planck/dist/planck.min.js"),
  matter: size(home + "/node_modules/matter-js/build/matter.min.js"),
  rapier: Object.fromEntries(readdirSync(rd).filter((f) => /\.(m?js|wasm)$/.test(f) && !/map/.test(f)).slice(0, 8).map((f) => [f, size(rd + f)])),
};
console.log(JSON.stringify(out, null, 1));
