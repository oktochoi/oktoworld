import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import type { Merge } from "@/engines/gravity/collisions";
import type { Prediction } from "@/engines/gravity/predict";
import { G, STEP, YEAR } from "@/engines/gravity/units";
import { KINDS, World, type BodyKind } from "@/engines/gravity/world";
import { LUMINOUS, makeBody } from "../bodies";
import { mulberry32 } from "../random";
import type { View } from "../presets";
import { bodyColor, createBodyViews, starColor } from "./body-views";
import { createEffects } from "./effects";
import { createField } from "./field";
import { createAim, createTrails } from "./lines";
import { createMarks } from "./marks";
import { createSky } from "./sky";
import { createViewCamera } from "./view-camera";

export type Quality = 0 | 1 | 2;

const LEVELS = {
  0: { ratio: 1, bloom: false, samples: 0, detail: 4, hole: 44, sky: 512 },
  1: { ratio: 1.5, bloom: true, samples: 0, detail: 5, hole: 64, sky: 768 },
  2: { ratio: 2, bloom: true, samples: 4, detail: 6, hole: 96, sky: 1024 },
} as const;
const ASTEROID = KINDS.indexOf("asteroid");
/** 궤적은 무거운 것부터 이만큼만 남긴다. */
const TRAILED = 48;

/**
 * 우주를 그리는 곳. React를 모르고, 물리 세계는 읽기만 한다.
 * render를 부를 때마다 지금 상태로 한 장을 그린다.
 */
export function createGravityScene(
  canvas: HTMLCanvasElement,
  { quality, reducedMotion }: { quality: Quality; reducedMotion: boolean },
) {
  let level = LEVELS[quality];
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  renderer.info.autoReset = false;

  const scene = new THREE.Scene();
  const view = createViewCamera(reducedMotion);
  const sky = createSky(renderer, level.sky, mulberry32(20));
  scene.add(sky.group);
  const bodies = createBodyViews(scene, sky, level.hole);
  const trails = createTrails(scene, quality === 0 ? 8000 : 20000);
  const aim = createAim(scene, 400);
  const effects = createEffects(scene, quality === 0 ? 900 : 2400);
  const field = createField(scene);
  const marks = createMarks(scene);

  let width = 1;
  let height = 1;
  /** 조작판이 가리는 위아래의 높이. */
  const COVER = { top: 56, bottom: 128 };
  let composer: EffectComposer | null = null;
  const pixelRatio = () => Math.min(window.devicePixelRatio || 1, level.ratio);

  function makeComposer(w: number, h: number, ratio: number, options: { bloom: boolean; samples: number; screen: boolean }) {
    const target = new THREE.WebGLRenderTarget(w * ratio, h * ratio, { type: THREE.HalfFloatType, samples: options.samples });
    const next = new EffectComposer(renderer, target);
    next.renderToScreen = options.screen;
    next.setPixelRatio(ratio);
    next.setSize(w, h);
    next.addPass(new RenderPass(scene, view.camera));
    if (options.bloom) {
      next.addPass(new UnrealBloomPass(new THREE.Vector2(w * ratio, h * ratio), 0.26, 0.55, 0.95));
    }
    next.addPass(new OutputPass());
    return next;
  }
  const dropComposer = (item: EffectComposer | null) => {
    item?.passes.forEach((pass) => pass.dispose());
    item?.dispose();
  };
  function rebuild() {
    dropComposer(composer);
    renderer.setPixelRatio(pixelRatio());
    renderer.setSize(width, height, false);
    composer = makeComposer(width, height, pixelRatio(), { ...level, screen: true });
  }

  let clock = 0;
  const viewport = new THREE.Vector2();
  const color = new THREE.Color();

  /** 카메라와 화면 크기에 맞춰 모든 부품을 한 장면 앞으로 보낸다. */
  function prepare(world: World, dt: number, ahead: number, pixels: THREE.Vector2, ratio: number) {
    const focal = view.focal(pixels.y);
    sky.update(view.now.x, view.now.y, ratio);
    bodies.update(world, { time: clock, camera: view.camera, focal: focal / ratio, detail: level.detail, ahead });
    trails.update(world.time, YEAR * 0.95, pixels, ratio);
    effects.update(clock, focal);
    marks.update(clock);
    field.update(world, view.now.x, view.now.y, view.now.span / Math.min(1, view.camera.aspect) * Math.max(1, view.camera.aspect) * 0.9, dt);
  }

  // 궤적: 물리 단계마다 불려서, 충분히 움직였을 때만 선분을 하나 남긴다.
  const last = new Map<number, { x: number; y: number }>();
  let trailed: number[] = [];
  let trailTick = 0;

  // 따라가는 천체.
  let followId = 0;
  let followX = 0;
  let followY = 0;

  const api = {
    view,
    field,
    marks,
    trails,
    get quality() {
      return (Object.keys(LEVELS) as unknown as Quality[]).find((key) => LEVELS[key] === level) as Quality;
    },
    setQuality(next: Quality) {
      level = LEVELS[next];
      bodies.setHoleSteps(level.hole);
      rebuild();
    },
    resize(w: number, h: number) {
      if (w === width && h === height && composer) return;
      width = w;
      height = h;
      view.resize(w, h, COVER);
      rebuild();
    },
    follow(world: World, id: number) {
      followId = id;
      const i = world.indexOf(id);
      if (i < 0) return;
      followX = world.x[i];
      followY = world.y[i];
      view.goal.x = followX;
      view.goal.y = followY;
    },
    get followId() {
      return followId;
    },
    recordTrails(world: World) {
      if (++trailTick % 30 === 1) {
        const few = world.count <= TRAILED;
        trailed = [];
        for (let i = 0; i < world.count; i++) {
          if (few || world.kind[i] !== ASTEROID) trailed.push(world.id[i]);
        }
        if (trailed.length > TRAILED) trailed.length = TRAILED;
        for (const id of last.keys()) if (!trailed.includes(id)) last.delete(id);
      }
      const gap = Math.max(0.6, view.now.span * 0.006);
      for (const id of trailed) {
        const i = world.indexOf(id);
        if (i < 0) continue;
        const x = world.x[i];
        const y = world.y[i];
        const from = last.get(id);
        if (!from) {
          last.set(id, { x, y });
          continue;
        }
        if ((x - from.x) ** 2 + (y - from.y) ** 2 < gap * gap) continue;
        bodyColor(world.kindAt(i), world.hue[i], color);
        trails.add(from.x, from.y, x, y, color, world.time);
        from.x = x;
        from.y = y;
      }
    },
    clearTrails() {
      trails.clear();
      last.clear();
      trailTick = 0;
    },
    showAim(start: { x: number; y: number }, tip: { x: number; y: number } | null, path: Prediction) {
      aim.show(start, tip, path, view.now.span * 0.011, viewport, renderer.getPixelRatio());
    },
    hideAim: () => aim.hide(),
    /** 합쳐진 두 천체의 종류에 맞는 효과를 낸다. */
    merged(merge: Merge) {
      const speed = Math.hypot(merge.impactX, merge.impactY);
      const small = merge.lostRadius;
      if (merge.kind === "blackhole") {
        effects.wave(merge.x, merge.y, merge.radius * 5 + small * 2, color.setRGB(1, 0.62, 0.34), { life: 0.9, inward: true });
        effects.burst({ x: merge.x, y: merge.y, vx: merge.vx, vy: merge.vy, impactX: merge.impactX, impactY: merge.impactY, count: Math.min(160, 12 + small * 9), speed: speed * 0.18, size: 0.5 + small * 0.12, tint: color });
        return;
      }
      const hot = LUMINOUS.has(merge.kind);
      if (hot) starColor(merge.kind, 0, color);
      else color.setRGB(1, 0.66, 0.36);
      const escape = Math.sqrt((2 * G * merge.mass) / merge.radius);
      const big = Math.sqrt(Math.min(1, small / Math.max(merge.radius, 0.1)));
      effects.burst({
        x: merge.x,
        y: merge.y,
        vx: merge.vx,
        vy: merge.vy,
        impactX: merge.impactX,
        impactY: merge.impactY,
        count: Math.round(Math.min(700, 16 + small * 60 * big)),
        // 파편은 표면을 벗어날 만큼 빨라야 흩어진다. 탈출 속력에 부딪힌 속력을 얹는다.
        speed: Math.min(260, 10 + speed * 0.5 + escape * 0.75),
        size: 0.45 + Math.min(1.7, small * 0.13),
        tint: color,
      });
      if (small > 1.2) effects.wave(merge.x, merge.y, (small + merge.radius * 0.5) * 6, color);
      if (merge.became) effects.wave(merge.x, merge.y, merge.radius * 22, color.setRGB(1, 0.8, 0.6), { life: 2.6 });
    },
    /** 새 천체가 놓인 자리를 알린다. */
    spawned(x: number, y: number, radius: number, kind: BodyKind) {
      effects.wave(x, y, radius * 5, bodyColor(kind, 0, color), { life: 0.7 });
    },
    reset() {
      api.clearTrails();
      effects.clear();
      followId = 0;
    },
    settle: () => bodies.settle(),
    render(world: World, dt: number, alpha: number) {
      if (!composer) return;
      clock += Math.min(dt, 0.1);
      if (followId) {
        const i = world.indexOf(followId);
        if (i < 0) followId = 0;
        else {
          const x = world.x[i] + world.vx[i] * alpha * STEP;
          const y = world.y[i] + world.vy[i] * alpha * STEP;
          view.now.x += x - followX;
          view.now.y += y - followY;
          view.goal.x += x - followX;
          view.goal.y += y - followY;
          followX = x;
          followY = y;
        }
      }
      view.update(Math.min(dt, 0.1));
      renderer.getDrawingBufferSize(viewport);
      prepare(world, dt, alpha * STEP, viewport, renderer.getPixelRatio());
      renderer.info.reset();
      composer.render();
    },
    get drawCalls() {
      return renderer.info.render.calls;
    },
    get memory() {
      return { ...renderer.info.memory, programs: renderer.info.programs?.length ?? 0 };
    },
    /** 화면과 상관없는 크기로 한 장을 그려 2D 캔버스로 돌려준다. */
    capture(world: World, w: number, h: number, look?: View) {
      const previous = { ...view.now, goal: { ...view.goal } };
      const [oldWidth, oldHeight] = [width, height];
      view.resize(w, h);
      if (look) view.look(look, true);
      const shot = makeComposer(w, h, 1, { bloom: true, samples: 4, screen: false });
      const ratio = Math.max(1, Math.min(w, h) / 700);
      const pixels = new THREE.Vector2(w, h);
      prepare(world, 0, 0, pixels, ratio);
      shot.render();
      const image = readCanvas(renderer, shot.readBuffer, w, h);
      dropComposer(shot);
      const { goal, ...now } = previous;
      Object.assign(view.now, now);
      Object.assign(view.goal, goal);
      view.resize(oldWidth, oldHeight, COVER);
      return image;
    },
    /** 고르는 단추에 넣을 천체 초상. 실제로 쓰는 셰이더로 그린다. */
    portrait(kind: BodyKind, hue = 0, size = 128) {
      const single = new World(1);
      single.add(makeBody({ kind, x: 0, y: 0, hue, seed: 0.42, radius: 10, spin: 0, angle: 0.9, ring: kind === "gas" }));
      const reach = { blackhole: 11, neutron: 9, gas: 4, star: 4, dwarf: 4.2 } as Partial<Record<BodyKind, number>>;
      sky.group.visible = false;
      sky.power.value = 0;
      const stage = createBodyViews(portraitScene, sky, 80);
      const eye = createViewCamera(true);
      eye.resize(size, size);
      Object.assign(eye.goal, { x: 0, y: 0, span: 10 * (reach[kind] ?? 2.5), tilt: kind === "blackhole" ? 1.12 : 0.72, turn: 0 });
      eye.snap();
      const target = new THREE.WebGLRenderTarget(size, size, { type: THREE.HalfFloatType, samples: 4 });
      const shot = new EffectComposer(renderer, target);
      shot.renderToScreen = false;
      shot.addPass(new RenderPass(portraitScene, eye.camera));
      shot.addPass(new OutputPass());
      stage.update(single, { time: 1, camera: eye.camera, focal: eye.focal(size), detail: 5, ahead: 0 });
      stage.settle();
      stage.update(single, { time: 1, camera: eye.camera, focal: eye.focal(size), detail: 5, ahead: 0 });
      shot.render();
      const image = readCanvas(renderer, shot.readBuffer, size, size);
      dropComposer(shot);
      stage.dispose();
      sky.group.visible = true;
      sky.power.value = 1;
      return image;
    },
    dispose() {
      dropComposer(composer);
      composer = null;
      bodies.dispose();
      trails.dispose();
      aim.dispose();
      effects.dispose();
      field.dispose();
      marks.dispose();
      sky.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
  const portraitScene = new THREE.Scene();
  return api;
}

/** 렌더 타깃을 읽어 위아래를 바로 세운 캔버스로 옮긴다. */
function readCanvas(renderer: THREE.WebGLRenderer, target: THREE.WebGLRenderTarget, w: number, h: number) {
  const half = new Uint16Array(w * h * 4);
  renderer.readRenderTargetPixels(target, 0, 0, w, h, half);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const context = canvas.getContext("2d")!;
  const image = context.createImageData(w, h);
  for (let y = 0; y < h; y++) {
    const from = (h - 1 - y) * w * 4;
    const to = y * w * 4;
    for (let i = 0; i < w * 4; i += 4) {
      image.data[to + i] = THREE.DataUtils.fromHalfFloat(half[from + i]) * 255;
      image.data[to + i + 1] = THREE.DataUtils.fromHalfFloat(half[from + i + 1]) * 255;
      image.data[to + i + 2] = THREE.DataUtils.fromHalfFloat(half[from + i + 2]) * 255;
      image.data[to + i + 3] = 255;
    }
  }
  context.putImageData(image, 0, 0);
  return canvas;
}

export type GravityScene = ReturnType<typeof createGravityScene>;
