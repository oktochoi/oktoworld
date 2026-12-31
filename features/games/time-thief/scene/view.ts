import * as THREE from "three";
import type { Event, Sim } from "@/engines/heist/sim";
import { A, CHASE, D, DETECTING, DID_DASH, E, G, SLOTS, STUNNED, TAPE } from "@/engines/heist/state";
import { WARN } from "@/engines/heist/sim";
import { bake } from "./bake";
import { makeDevice, makeExit, relicModel, type Now, type View } from "./devices";
import { makeBeams, makeCone, makeDust, makeSparks, makeTrail, makeWaves } from "./effects";
import { makeGuard, type Guard } from "./guards";
import { buildHall, type Hall } from "./hall";
import { drop, dropShapes, glowSprite, haloMap, PAL, paints, shared, THEMES, type Paints } from "./kit";
import { makePost } from "./post";
import { LINES, makeThief, type Act } from "./thief";

export type Quality = "low" | "medium" | "high";
const GRADE = {
  low: { ratio: 1, post: false, samples: 0, shadow: 0, dust: 60 },
  medium: { ratio: 1.5, post: true, samples: 2, shadow: 1024, dust: 140 },
  high: { ratio: 2, post: true, samples: 4, shadow: 2048, dust: 240 },
} as const;
/** 세 축이 똑같이 줄어 보이는 등각의 눈길. */
const EYE = new THREE.Vector3(1, 1, 1).normalize();
const FAR = 40;
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const turnTo = (a: number, b: number, k: number) => {
  const d = b - a;
  return a + (d - Math.PI * 2 * Math.round(d / Math.PI / 2)) * k;
};

export interface Frame {
  world: Sim;
  /** 한 걸음 앞의 상태. 화면은 두 걸음 사이를 그린다. */
  prev: Float64Array;
  alpha: number;
  act: Act;
  /** 되감은 걸음 수. */
  back: number;
  /** 되감는 동안 생겨날 분신의 길. x, y가 번갈아 온다. */
  path: readonly number[] | null;
  reach: number;
  /** 카메라가 따라갈 자리. 없으면 나. */
  look?: { x: number; y: number; zoom: number } | null;
  calm: boolean;
  /** 장치를 쓸 수 있을 때 띄우는 표시. */
  hint: number;
}

export function createView(canvas: HTMLCanvasElement) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const s = shared();
  s.eye.value.copy(EYE);
  const p = paints(s);
  // 층의 빛을 받지 않는 재질. 유물을 따로 찍을 때 쓴다.
  const std = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ vertexColors: true, ...o });
  const plain: Paints = { ...p, matte: std({ roughness: 0.7 }), gloss: std({ roughness: 0.22 }), gold: std({ roughness: 0.25, metalness: 0.9 }) };
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
  const post = makePost(renderer);

  // 금과 유리에 비칠 둘레. 위는 달빛, 아래는 등불 빛의 작은 방이다.
  const room = new THREE.Scene();
  const shell = new THREE.Mesh(new THREE.SphereGeometry(10, 24, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: "varying vec3 vP; void main(){ vec3 c = mix(vec3(.30,.19,.16), vec3(.20,.27,.5), smoothstep(-.5,.5,vP.y)); c += vec3(2.4,2.7,3.4) * smoothstep(.86,.97, dot(vP, normalize(vec3(-.5,.8,.35)))); c += vec3(2.6,1.6,.7) * smoothstep(.88,.98, dot(vP, normalize(vec3(.8,.25,-.4)))); c += vec3(.5,.7,1.3) * step(.9, sin(vP.x*7.)) * step(.1, vP.y) * .5; gl_FragColor = vec4(c, 1.); }",
  }));
  room.add(shell);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(room, 0.03);
  scene.environment = env.texture;
  scene.environmentIntensity = 0.46;
  shell.geometry.dispose();
  shell.material.dispose();
  pmrem.dispose();

  // 새벽 네 시부터 일곱 시 사이에 들어온 도둑은 달빛 대신 동틀 녘의 빛을 본다.
  const hour = new Date().getHours();
  const moon = new THREE.DirectionalLight(hour >= 4 && hour < 7 ? "#FFB79A" : "#C9D6FF", 1.7);
  moon.castShadow = true;
  moon.shadow.camera.near = 1;
  moon.shadow.camera.far = 40;
  moon.shadow.bias = -0.0006;
  moon.shadow.normalBias = 0.03;
  moon.shadow.radius = 3.2;
  const sky = new THREE.HemisphereLight("#8FA3F0", "#4A3350", 0.62);
  scene.add(moon, moon.target, sky);

  const world = new THREE.Group();
  scene.add(world);
  const me = makeThief(p, s);
  const ghosts = LINES.map((c) => makeThief(p, s, c));
  const aura = glowSprite("#FFD9A0", 1.7, 0.22);
  const blob = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: haloMap(), color: "#05060F", transparent: true, opacity: 0.5, depthWrite: false }));
  blob.renderOrder = 1;
  const anchorMark = new THREE.Mesh(new THREE.RingGeometry(0.28, 0.34, 6).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: PAL.cyan, transparent: true, opacity: 0.8 }));
  const decoy = makeThief(p, s, "#FF9FD6");
  scene.add(me.root, ...ghosts.map((g) => g.root), aura, blob, anchorMark, decoy.root);
  const beams = makeBeams(s, 64);
  const sparks = makeSparks(700);
  const trail = makeTrail(420);
  const waves = makeWaves();
  scene.add(beams.mesh, sparks.points, trail.mesh, waves.group);
  const hintMark = new THREE.Mesh(new THREE.RingGeometry(0.4, 0.45, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: PAL.ivory, transparent: true, depthWrite: false }));
  hintMark.renderOrder = 5;
  scene.add(hintMark);

  /** 분신과 함께 있을 때만 보이는 점 네 개. 벽시계를 네 번 만지라는 귀띔이다. */
  let whisper: THREE.Group | null = null;
  /** 보스 둘레의 되감을 수 없는 자리. */
  let frost: THREE.Mesh | null = null;
  let hall: Hall | null = null;
  let devices: View[] = [];
  let guards: Guard[] = [];
  let cones: ReturnType<typeof makeCone>[] = [];
  let exit: ReturnType<typeof makeExit> | null = null;
  let dust: THREE.Points | null = null;
  let grade: (typeof GRADE)[Quality] = GRADE.high;
  let [width, height, scale] = [4, 4, 1];
  let cap = 2;
  const cam = { x: 0, y: 0, zoom: 1, kick: 0, back: 0, slow: 0, first: true };
  const spare = new Set<unknown>([haloMap(), ...Object.values(p)]);

  const clear = () => {
    drop(world, spare);
    world.clear();
    if (dust) {
      scene.remove(dust);
      dust.geometry.dispose();
      (dust.material as THREE.Material).dispose();
      dust = null;
    }
    s.bake.value.dispose();
    devices = [];
    guards = [];
    cones = [];
  };
  const size = () => {
    const ratio = Math.min(grade.ratio, cap, window.devicePixelRatio || 1) * scale;
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    if (grade.post) post.resize(width * ratio, height * ratio, grade.samples);
  };
  const back = (a: string, b: string) => {
    const c = document.createElement("canvas");
    c.width = 64;
    c.height = 128;
    const g = c.getContext("2d")!;
    const f = g.createRadialGradient(32, 50, 4, 32, 64, 86);
    f.addColorStop(0, a);
    f.addColorStop(1, b);
    g.fillStyle = f;
    g.fillRect(0, 0, 64, 128);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  const now: Now = { on: 0, t: 0, x: 0, y: 0, v: 0, n: 0, mode: 0, gone: false };

  return {
    renderer,
    get info() {
      return { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures, scale };
    },
    setQuality(q: Quality) {
      grade = GRADE[q];
      moon.castShadow = grade.shadow > 0;
      renderer.shadowMap.enabled = grade.shadow > 0;
      if (grade.shadow) {
        moon.shadow.map?.dispose();
        moon.shadow.map = null;
        moon.shadow.mapSize.set(grade.shadow, grade.shadow);
      }
      scene.traverse((o) => {
        const m = (o as THREE.Mesh).material;
        for (const one of m ? (Array.isArray(m) ? m : [m]) : []) one.needsUpdate = true;
      });
      size();
    },
    /** 느린 기기에서 그리는 점의 수만 줄인다. 규칙은 그대로다. */
    setScale(k: number) {
      if (Math.abs(k - scale) < 0.01) return;
      scale = k;
      size();
    },
    resize(w: number, h: number) {
      [width, height] = [w, h];
      cap = w < 600 ? 1.75 : 2;
      size();
    },
    setLevel(sim: Sim, seed = 7) {
      clear();
      const { plan } = sim;
      const theme = THEMES[plan.level.theme ?? "gallery"];
      if (scene.background instanceof THREE.Texture) scene.background.dispose();
      scene.background = back(...theme.back);
      s.size.value.set(plan.w, plan.h);
      hall = buildHall(plan, theme, p, s, seed);
      s.bake.value = bake(plan, hall.lamps, hall.windows);
      world.add(hall.group);
      devices = plan.devices.map((_, i) => makeDevice(plan, i, p, s, theme));
      devices.forEach((d) => {
        d.group.traverse((o) => {
          if ((o as THREE.Mesh).isMesh && !(o as THREE.Mesh).castShadow) o.receiveShadow = false;
        });
        world.add(d.group);
      });
      exit = makeExit(...plan.exit, p, s);
      world.add(exit.group);
      for (const g of plan.level.guards ?? []) {
        const made = makeGuard(g.kind, p, s);
        guards.push(made);
        const cone = makeCone(s);
        cones.push(cone);
        world.add(made.root, cone.mesh);
      }
      whisper = frost = null;
      const clock = plan.devices.find((d) => d.thing.type === "switch" && d.thing.clock);
      if (clock) {
        whisper = new THREE.Group();
        const ink = new THREE.MeshBasicMaterial({ color: "#C9A6FF", transparent: true, depthWrite: false });
        for (let i = 0; i < 4; i++) {
          const dot = new THREE.Mesh(new THREE.CircleGeometry(0.075, 20).rotateX(-Math.PI / 2), ink);
          dot.position.set(clock.x - 0.36 + i * 0.24, 0.05, clock.y + 0.42);
          whisper.add(dot);
        }
        world.add(whisper);
      }
      const still = plan.level.still ? plan.marks.get(plan.level.still) : undefined;
      if (still) {
        frost = new THREE.Mesh(new THREE.RingGeometry(1.52, 1.6, 72, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: PAL.danger, transparent: true, depthWrite: false }));
        frost.position.set(still[0], 0.045, still[1]);
        world.add(frost);
      }
      dust = makeDust(plan.w, plan.h, grade.dust, s);
      scene.add(dust);
      cam.first = true;
      me.jump();
      ghosts.forEach((g) => g.jump());
    },
    kick(k: number) {
      cam.kick = Math.max(cam.kick, k);
    },
    /** 걸음 사이에 일어난 일을 빛과 알갱이로 바꾼다. */
    happen(list: readonly Event[], sim: Sim) {
      for (const e of list) {
        if (e.kind === "gem" || e.kind === "relic") {
          sparks.burst(e.x, 0.8, e.y, e.kind === "gem" ? "#FF8FB8" : PAL.gold, 34, 2.6, 0.8);
          sparks.burst(e.x, 0.8, e.y, PAL.ivory, 12, 1.6, 0.9, 0.1);
          waves.ring(e.x, e.y, 1.9, PAL.gold, 0.7);
          me.gesture();
        } else if (e.kind === "crystal") {
          sparks.gather(e.x, 0.6, e.y, PAL.cyan, 26);
          waves.ring(e.x, e.y, 1.7, PAL.cyan, 0.7);
        } else if (e.kind === "key" || e.kind === "unlock") sparks.burst(e.x, 0.6, e.y, PAL.gold, 18, 1.8, 0.6);
        else if (e.kind === "press" || e.kind === "check") waves.ring(e.x, e.y, 1.3, PAL.cyan, 0.5);
        else if (e.kind === "release") waves.ring(e.x, e.y, 1, PAL.gold, 0.4);
        else if (e.kind === "switch" || e.kind === "mirror" || e.kind === "tick") {
          waves.ring(e.x, e.y, 1.3, PAL.cyan, 0.45);
          me.gesture();
        } else if (e.kind === "deny") sparks.burst(e.x, 0.5, e.y, PAL.danger, 8, 1.2, 0.35, 0.1);
        else if (e.kind === "door" || e.kind === "shut") for (let i = 0; i < 8; i++) sparks.puff(e.x + (Math.random() - 0.5) * 0.8, e.y + (Math.random() - 0.5) * 0.8, "#8C93C9", 0.22);
        else if (e.kind === "echo") {
          const c = LINES[sim.echo(e.n, E.id) % 3];
          sparks.gather(e.x, 0.45, e.y, c, 40);
          waves.ring(e.x, e.y, 2, c, 0.8);
        } else if (e.kind === "fade" || e.kind === "pop") {
          const c = LINES[sim.echo(e.n, E.id) % 3];
          sparks.burst(e.x, 0.45, e.y, c, e.kind === "pop" ? 46 : 28, e.kind === "pop" ? 2.6 : 1, 0.8, 0.13, -0.6);
          if (e.kind === "pop") waves.ring(e.x, e.y, 1.8, c, 0.5);
        } else if (e.kind === "dash") for (let i = 0; i < 9; i++) sparks.puff(e.x, e.y, PAL.moon, 0.26);
        else if (e.kind === "step" && e.n) sparks.puff(e.x, e.y, "#9AA5D8", 0.11);
        else if (e.kind === "alarm") {
          waves.ring(e.x, e.y, 2.6, PAL.danger, 0.6);
          cam.kick = Math.max(cam.kick, 0.4);
        } else if (e.kind === "caught") {
          cam.kick = 1;
          waves.ring(e.x, e.y, 2.4, PAL.danger, 0.8);
        } else if (e.kind === "core" || e.kind === "shield") {
          sparks.burst(e.x, 0.8, e.y, e.kind === "core" ? PAL.cyan : "#B07BFF", 60, 3.4, 1);
          waves.ring(e.x, e.y, 4.5, e.kind === "core" ? PAL.cyan : "#B07BFF", 1);
          cam.kick = 1;
        } else if (e.kind === "fire") cam.kick = Math.max(cam.kick, 0.7);
        else if (e.kind === "exit") waves.ring(e.x, e.y, 3, PAL.moon, 1.1);
        else if (e.kind === "won") {
          sparks.burst(e.x, 0.6, e.y, PAL.gold, 60, 3, 1.3);
          sparks.burst(e.x, 0.6, e.y, PAL.moon, 40, 2.2, 1.4);
        } else if (e.kind === "power") waves.ring(e.x, e.y, 3.6, PAL.cyan, 0.7);
      }
    },
    rewound(x: number, y: number) {
      waves.ring(x, y, 5.5, PAL.cyan, 1);
      waves.ring(x, y, 3.2, "#B79BFF", 0.8);
      sparks.gather(x, 0.5, y, PAL.cyan, 50, 1.8, 0.5);
    },
    draw(f: Frame, dt: number) {
      const { world: sim, prev, alpha: k } = f;
      const st = sim.s;
      const t = (s.time.value += dt);
      const at = (i: number) => lerp(prev[i], st[i], k);
      // 순간 이동(자리 바꾸기, 되감기)은 사이를 메우지 않는다.
      const jump = Math.hypot(st[G.x] - prev[G.x], st[G.y] - prev[G.y]) > 0.6;
      const [mx, my] = jump ? [st[G.x], st[G.y]] : [at(G.x), at(G.y)];
      cam.back = lerp(cam.back, f.act === "rewind" ? 1 : 0, 1 - Math.exp(-dt * (f.act === "rewind" ? 12 : 5)));
      cam.slow = lerp(cam.slow, f.act === "caught" ? 1 : 0, 1 - Math.exp(-dt * 7));
      s.rewind.value = cam.back;
      s.focus.value.set(mx, 0.5, my);

      me.update(dt, { x: mx, y: my, dir: turnTo(prev[G.dir], st[G.dir], k), sneak: st[G.sneak] > 0, dash: st[G.dash] > 0, push: st[G.push] > 0, hidden: st[G.hidden] > 0, act: f.act });
      aura.position.set(mx, 0.55, my);
      (aura.material as THREE.SpriteMaterial).opacity = 0.16 + cam.back * 0.4;
      (aura.material as THREE.SpriteMaterial).color.set(cam.back > 0.3 ? PAL.cyan : "#FFD9A0");
      blob.position.set(mx, 0.04, my);
      blob.scale.setScalar(0.95);

      trail.begin();
      ghosts.forEach((g) => (g.root.visible = false));
      for (let i = 0; i < SLOTS; i++) {
        const id = sim.echo(i, E.id);
        const tape = sim.tapes.get(id);
        if (!tape || !sim.echo(i, E.live)) continue;
        const g = ghosts[id % 3];
        const o = sim.echo0 + i * E.size;
        const was = prev[o + E.live] > 0 && prev[o + E.id] === id;
        const [ex, ey] = was ? [lerp(prev[o + E.x], st[o + E.x], k), lerp(prev[o + E.y], st[o + E.y], k)] : [st[o + E.x], st[o + E.y]];
        const off = st[o + E.off];
        g.root.visible = true;
        g.update(dt, { x: ex, y: ey, dir: st[o + E.dir], sneak: st[o + E.sneak] > 0, dash: (st[o + E.act] & DID_DASH) > 0 || false, push: false, hidden: false, act: f.act === "rewind" ? "rewind" : "play" });
        const left = tape.start + tape.length - sim.tick;
        g.material!.uniforms.uOff.value = Math.min(1, Math.max(0, off - 0.15) * 2);
        g.material!.uniforms.uFade.value = Math.min(1, Math.max(0.35, left / 40));
        if (f.act !== "rewind")
          for (let n = Math.max(0, sim.tick - tape.start) + 6; n < tape.length; n += 9) trail.dot(tape.data[n * TAPE], tape.data[n * TAPE + 1], 0.035, LINES[id % 3], 0.75);
      }
      if (f.path) {
        const list = f.path;
        const n = list.length / 2;
        const c = LINES[(sim.ledger.ids + 1) % 3];
        for (let i = 0; i < n; i += 5) {
          const u = i / Math.max(1, n - 1);
          const run = 0.5 + 0.5 * Math.sin(u * 26 - t * 11);
          trail.dot(list[i * 2], list[i * 2 + 1], 0.045 + run * 0.035, c, 0.6 + run * 0.9);
        }
        if (n > 1) trail.dot(list[(n - 1) * 2], list[(n - 1) * 2 + 1], 0.16, c, 0.55);
      }
      trail.end();
      if (whisper) {
        whisper.visible = sim.living > 0;
        (((whisper.children[0] as THREE.Mesh).material) as THREE.MeshBasicMaterial).opacity = 0.6 + 0.35 * Math.sin(t * 3);
      }
      if (frost) (frost.material as THREE.MeshBasicMaterial).opacity = st[G.still] ? 0.95 : 0.35 + 0.12 * Math.sin(t * 2);
      decoy.root.visible = st[G.decoy] > 0;
      if (st[G.decoy] > 0) decoy.update(dt, { x: st[G.decoyX], y: st[G.decoyY], dir: t * 0.7, sneak: false, dash: false, push: false, hidden: false, act: "play" });
      anchorMark.visible = !!sim.anchor;
      if (sim.anchor) {
        anchorMark.position.set(sim.anchor.state[G.x], 0.05, sim.anchor.state[G.y]);
        anchorMark.rotation.y = t;
      }

      beams.begin();
      sim.plan.devices.forEach((d, i) => {
        const o = sim.dev0 + i * D.size;
        now.on = st[o + D.on];
        now.t = st[o + D.t];
        now.x = at(o + D.x);
        now.y = at(o + D.y);
        now.v = d.thing.type === "laser" ? turnTo(prev[o + D.v], st[o + D.v], k) : st[o + D.v];
        now.n = st[o + D.n];
        now.gone = d.thing.type === "crystal" && (sim.ledger.crystals & (1 << i)) !== 0;
        now.mode = d.thing.type === "laser" ? sim.laser(i) : d.thing.type === "core" ? (sim.coreReady(i) ? 1 : 0) : d.thing.type === "platform" ? (sim.holds(d.thing.need) ? 1 : 0) : 0;
        devices[i]?.update(now, dt, t);
        const pts = sim.beams.get(i);
        if (!pts || d.thing.type !== "laser") return;
        if (now.mode === 1) beams.line(pts, PAL.danger, 0.012, 0.35 + 0.3 * Math.sin(t * 40));
        else {
          beams.line(pts, d.thing.light ? "#A9C6FF" : "#FF3D55", d.thing.light ? 0.05 : 0.042, d.thing.light ? 0.9 : 1.25);
          beams.line(pts, d.thing.light ? "#7FA6FF" : "#FF2540", 0.17, 0.2);
        }
      });
      const heat = [0, 0, 0, 0, 0.55, 1, 0.2, 0, 0];
      sim.plan.level.guards?.forEach((_, i) => {
        const o = sim.guard0 + i * A.size;
        const look = { x: at(o + A.x), y: at(o + A.y), dir: turnTo(prev[o + A.dir], st[o + A.dir], k), state: st[o + A.state], t: st[o + A.t], gauge: st[o + A.gauge], walk: at(o + A.walk), phase: st[G.phaseNo] };
        const g = guards[i];
        if (!g) return;
        g.update(dt, look, camera);
        if (g.eye) cones[i].update(sim.blocks, look.x, look.y, look.dir, g.eye, g.tint, heat[look.state] ?? 0, look.state !== STUNNED);
        else {
          cones[i].mesh.visible = false;
          if (look.state === DETECTING) {
            const u = look.t / WARN;
            beams.line(sim.shot(i), "#FFB04A", 0.02 + 0.06 * u * u, 0.5 + 0.5 * Math.sin(t * (14 + u * 40)), 1.0);
            beams.line(sim.shot(i), "#FF5267", 0.012, 0.8, 0.07);
          } else if (look.state === CHASE) {
            beams.line(sim.shot(i), "#FFFFFF", 0.14, 1.6, 0.9);
            beams.line(sim.shot(i), "#FF3D7A", 0.42, 0.8, 0.9);
          }
        }
      });
      beams.end();
      exit?.update(sim.ready, dt, t);
      const flow = f.act === "rewind" ? -5 : st[G.frozen] > 0 ? 0 : 1;
      for (const q of hall?.spin ?? []) q.node.rotation[q.axis] += dt * q.speed * flow;
      hintMark.visible = f.hint >= 0;
      if (f.hint >= 0) {
        hintMark.position.set(sim.dev(f.hint, D.x), 0.05, sim.dev(f.hint, D.y));
        hintMark.scale.setScalar(1.1 + 0.07 * Math.sin(t * 6));
        (hintMark.material as THREE.MeshBasicMaterial).opacity = 0.65 + 0.3 * Math.sin(t * 6);
      }
      if (f.act === "rewind" && Math.random() < 0.7) sparks.gather(mx, 0.5, my, PAL.cyan, 2, 1.3, 0.4);
      waves.update(dt);

      // 카메라는 용수철처럼 늦게 따라가고, 보는 쪽으로 조금 앞서 간다.
      const { w, h } = sim.plan;
      const ratio = width / height;
      const base = ratio > 1 ? Math.max(8.4, Math.min(10.2, (w + h) * 0.4)) : 11;
      const across = base * ratio;
      const seen = across < 7.6 ? base * (7.6 / across) : base;
      const zoom = f.look?.zoom ?? (f.act === "rewind" ? 0.93 : f.act === "caught" ? 0.72 : 1);
// 좁은 화면은 방 전체를 담지 못하니 도둑 쪽으로 더 붙는다. 붙잡히면 창에 가리지 않게 아래로 내린다.
      const near = ratio > 1 ? 0.62 : 0.9;
      const lift = f.act === "caught" ? 1.3 : 0;
      const [tx, ty] = f.look ? [f.look.x, f.look.y] : [lerp(w / 2, mx + Math.cos(st[G.dir]) * 0.5, near) - lift, lerp(h / 2, my + Math.sin(st[G.dir]) * 0.5, near) - lift];
      if (cam.first) [cam.x, cam.y, cam.zoom, cam.first] = [tx, ty, f.look?.zoom ?? 1.25, false];
      const follow = 1 - Math.exp(-dt * (f.look ? 2.2 : 3.6));
      cam.x = lerp(cam.x, tx, follow);
      cam.y = lerp(cam.y, ty, follow);
      cam.zoom = lerp(cam.zoom, zoom, 1 - Math.exp(-dt * 3));
      cam.kick = Math.max(0, cam.kick - dt * 2.6);
      const shake = f.calm ? 0 : cam.kick * cam.kick * 0.11;
      const high = seen * cam.zoom * 0.5;
      camera.left = -high * ratio;
      camera.right = high * ratio;
      camera.top = high;
      camera.bottom = -high;
      camera.position.set(cam.x + Math.sin(t * 61) * shake, 0.35, cam.y + Math.cos(t * 53) * shake).addScaledVector(EYE, FAR);
      camera.up.set(0, 1, 0);
      camera.lookAt(cam.x + Math.sin(t * 61) * shake, 0.35, cam.y + Math.cos(t * 53) * shake);
      camera.updateProjectionMatrix();
      if (moon.castShadow) {
        const r = Math.min(13, high * Math.max(1, ratio) * 1.15 + 2);
        const c = moon.shadow.camera;
        c.left = c.bottom = -r;
        c.right = c.top = r;
        c.updateProjectionMatrix();
        const step = (2 * r) / grade.shadow;
        const [sx, sy] = [Math.round(cam.x / step) * step, Math.round(cam.y / step) * step];
        moon.target.position.set(sx, 0, sy);
        moon.position.set(sx - 5, 13, sy + 6.5);
      } else {
        moon.position.set(cam.x - 5, 13, cam.y + 6.5);
        moon.target.position.set(cam.x, 0, cam.y);
      }
      moon.color.set("#C9D6FF").lerp(new THREE.Color("#7FE8E6"), cam.back * 0.6);
      const px = (height * renderer.getPixelRatio()) / (high * 2);
      sparks.update(dt, px * 1);
      if (dust) (dust.material as THREE.ShaderMaterial).uniforms.uScale.value = px * 1.4;
      if (grade.post) {
        const u = post.uniforms;
        u.uBack.value = f.calm ? cam.back * 0.35 : cam.back;
        u.uSlow.value = cam.slow;
        u.uTime.value = t;
        const v = new THREE.Vector3(mx, 0.5, my).project(camera);
        u.uAt.value.set(v.x * 0.5 + 0.5, v.y * 0.5 + 0.5);
        renderer.info.autoReset = false;
        renderer.info.reset();
        post.render(scene, camera);
      } else {
        renderer.info.autoReset = true;
        renderer.setRenderTarget(null);
        renderer.render(scene, camera);
      }
    },
    /** 전시실에서 돌려 볼 유물. 한 바퀴를 열여섯 장으로 나눠 한 줄로 그린다. */
    strip(id: string) {
      const px = 132;
      const small = new THREE.Scene();
      small.environment = env.texture;
      small.environmentIntensity = 1;
      const key = new THREE.DirectionalLight("#FFF1D6", 2.4);
      key.position.set(-2, 3, 3);
      small.add(key, new THREE.HemisphereLight("#9FB4FF", "#553A50", 1.2));
      const model = relicModel(id, plain);
      small.add(model);
      const eye = new THREE.OrthographicCamera(-0.33, 0.33, 0.33, -0.33, 0.1, 10);
      eye.position.set(0, 0.9, 3);
      eye.lookAt(0, 0, 0);
      const target = new THREE.WebGLRenderTarget(px, px, { samples: 4, colorSpace: THREE.SRGBColorSpace });
      const out = document.createElement("canvas");
      out.width = px * 16;
      out.height = px;
      const g = out.getContext("2d")!;
      const pixels = new Uint8Array(px * px * 4);
      const alpha = renderer.getClearAlpha();
      renderer.setClearAlpha(0);
      for (let i = 0; i < 16; i++) {
        model.rotation.y = (i / 16) * Math.PI * 2;
        renderer.setRenderTarget(target);
        renderer.clear();
        renderer.render(small, eye);
        renderer.readRenderTargetPixels(target, 0, 0, px, px, pixels);
        const image = g.createImageData(px, px);
        for (let y = 0; y < px; y++) image.data.set(pixels.subarray((px - 1 - y) * px * 4, (px - y) * px * 4), y * px * 4);
        g.putImageData(image, i * px, 0);
      }
      renderer.setRenderTarget(null);
      renderer.setClearAlpha(alpha);
      target.dispose();
      drop(model, new Set(Object.values(plain)));
      return out.toDataURL("image/png");
    },
    /** 세계의 한 점이 화면의 어디인가. */
    project(x: number, z: number, up = 0) {
      const v = new THREE.Vector3(x, up, z).project(camera);
      return [((v.x + 1) / 2) * width, ((1 - v.y) / 2) * height] as const;
    },
    dispose() {
      clear();
      drop(scene);
      beams.mesh.dispose();
      trail.mesh.dispose();
      if (scene.background instanceof THREE.Texture) scene.background.dispose();
      env.dispose();
      haloMap().dispose();
      moon.shadow.map?.dispose();
      post.dispose();
      Object.values(plain).forEach((m) => m.dispose());
      dropShapes();
      renderer.dispose();
      // 페이지로 돌아오면 같은 캔버스를 다시 쓴다. 남은 그림 뒤집기 설정이 다음 렌더러의 준비를 방해하지 않게 한다.
      const gl = renderer.getContext();
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    },
  };
}
export type SceneView = ReturnType<typeof createView>;
