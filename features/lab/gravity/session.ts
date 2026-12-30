import type { Merge } from "@/engines/gravity/collisions";
import { circularSpeed, hostBody, measure, orbitAround, orbitVelocity, type Orbit, type Totals } from "@/engines/gravity/diagnostics";
import { createPredictor } from "@/engines/gravity/predict";
import { createSimulation } from "@/engines/gravity/simulation";
import { World, type Body, type BodyInput, type BodyKind } from "@/engines/gravity/world";
import { defaultRadius, kindInfo, makeBody } from "./bodies";
import { findChallenge, freshMemory, type ChallengeId, type Memory, type Progress, type Stage } from "./challenges";
import { buildWorld, findPreset, type PresetId, type View } from "./presets";
import { createGravityScene, type Quality } from "./scene";
import type { createGravitySound } from "./sound";
import { MAX_BODIES, toUniverse, type Universe } from "./universe-file";

/** 만들 천체에 고른 값. radius가 null이면 질량에서 구한다. */
export interface Draft {
  mass: number;
  radius: number | null;
  hue: number;
  ring: boolean;
  /** 누르기만 하면 원 궤도에 올린다. */
  orbit: boolean;
  clockwise: boolean;
  /** 소행성을 한 번에 여러 개 뿌린다. */
  many: boolean;
}
export const freshDraft = (kind: BodyKind): Draft => ({
  mass: kindInfo(kind).mass,
  radius: null,
  hue: 0,
  ring: false,
  orbit: true,
  clockwise: false,
  many: kind === "asteroid",
});

export interface ChallengeView {
  id: ChallengeId;
  level: number;
  stage: Stage;
  placed: number;
  progress: Progress;
}

/** React가 화면을 그리는 데 쓰는 값. 천체의 좌표는 넣지 않는다. */
export interface Snapshot {
  title: string;
  paused: boolean;
  speed: number;
  trails: boolean;
  field: boolean;
  tool: BodyKind | null;
  selected: number;
  following: boolean;
  canUndo: boolean;
  quality: Quality;
  challenge: ChallengeView | null;
}

export interface Details extends Body {
  host: string;
  hostDistance: number | null;
  orbit: Orbit | null;
}

export interface Debug extends Totals {
  /** 천체를 마지막으로 바꾼 뒤 에너지가 달라진 비율. */
  drift: number;
  fps: number;
  steps: number;
  cost: number;
  calls: number;
}

export interface Hooks {
  onChange(snapshot: Snapshot): void;
  /** 1초에 몇 번, 글자로 보일 숫자를 알린다. */
  onHud(hud: { count: number; time: number; pace: number }): void;
  /** 매 프레임. 고른 천체의 화면 위치. */
  onReticle(at: { x: number; y: number; radius: number } | null): void;
  onGhost(at: { x: number; y: number; radius: number; speed: number | null } | null): void;
  onMessage(text: string): void;
  onMerge(merge: Merge): void;
}

export const SPEEDS = [0.25, 0.5, 1, 2, 4, 8, 16];
const UNDO = 20;
const CLICK_PIXELS = 7;
/** 화면 폭의 이만큼을 끌면 그 자리의 원 궤도 속력이 된다. */
const FULL_PULL = 0.24;

export type GravitySession = ReturnType<typeof createSession>;

/** 한 우주를 만들고, 움직이고, 그리고, 입력을 받는 일을 모두 잇는다. React를 모른다. */
export function createSession(
  canvas: HTMLCanvasElement,
  hooks: Hooks,
  sound: ReturnType<typeof createGravitySound>,
  options: { quality: Quality; autoQuality: boolean; reducedMotion: boolean; maxBodies: number },
) {
  const scene = createGravityScene(canvas, options);
  const world = new World(256);
  const predict = createPredictor({ maxPoints: 330 });

  let title = "";
  let tool: BodyKind | null = "earth";
  let draft = freshDraft("earth");
  let selected = 0;
  let origin: { bodies: BodyInput[]; view: View; title: string } = { bodies: [], view: { x: 0, y: 0, span: 420 }, title: "" };
  const history: { world: World; title: string; origin: typeof origin }[] = [];
  let challenge: (ChallengeView & { memory: Memory; mine: number[] }) | null = null;
  let sandbox: { world: World; view: View; title: string; origin: typeof origin } | null = null;
  let aim: { start: { x: number; y: number }; now: { x: number; y: number }; px: number; py: number; moved: boolean } | null = null;
  let baseline: number | null = null;
  let auto = options.autoQuality;
  let visible = true;
  let disposed = false;

  const simulation = createSimulation(world, {
    onMerge: (merge) => {
      baseline = null;
      scene.merged(merge);
      sound.merge(merge);
      hooks.onMerge(merge);
      challenge?.memory.merges.push(merge);
      if (merge.lostId === selected) select(merge.id);
      if (scene.followId === merge.lostId) scene.follow(world, merge.id);
    },
    onStep: () => {
      scene.recordTrails(world);
      watchChallenge();
    },
  });
  simulation.paused = options.reducedMotion;

  const snapshot = (): Snapshot => ({
    title,
    paused: simulation.paused,
    speed: simulation.speed,
    trails: scene.trails.visible,
    field: scene.field.on,
    tool,
    selected,
    following: scene.followId !== 0 && scene.followId === selected,
    canUndo: history.length > 0 && !challenge,
    quality: scene.quality,
    challenge: challenge && {
      id: challenge.id,
      level: challenge.level,
      stage: challenge.stage,
      placed: challenge.mine.length,
      progress: challenge.progress,
    },
  });
  const publish = () => !disposed && hooks.onChange(snapshot());

  function select(id: number) {
    selected = id;
    if (scene.followId && scene.followId !== id) scene.follow(world, 0);
    publish();
  }

  /** 되돌릴 수 있게 바꾸기 전의 모습을 남긴다. */
  function remember() {
    if (challenge) return;
    history.push({ world: world.clone(), title, origin });
    if (history.length > UNDO) history.shift();
  }

  function fill(bodies: BodyInput[], view: View, name: string, time = 0) {
    world.copyFrom(buildWorld(bodies));
    world.time = time;
    title = name;
    selected = 0;
    aim = null;
    baseline = null;
    scene.hideAim();
    scene.reset();
    scene.marks.set([]);
    scene.view.look(view, true);
    simulation.reset();
    origin = { bodies, view, title: name };
  }

  // ── 챌린지 ──────────────────────────────────────────────

  function showMarks() {
    if (!challenge) return scene.marks.set([]);
    const { zone } = challenge.stage;
    scene.marks.set([
      ...(zone && challenge.mine.length === 0 ? [{ ...zone, kind: "zone" as const }] : []),
      ...challenge.memory.gates.map((gate) => ({ ...gate, kind: gate.passed ? ("passed" as const) : ("gate" as const) })),
    ]);
  }

  function setUpStage(id: ChallengeId, level: number, stage: Stage) {
    fill(stage.bodies, stage.view, findChallenge(id).label);
    challenge = { id, level, stage, placed: 0, progress: { value: 0, text: "" }, memory: freshMemory(stage), mine: [] };
    tool = stage.kinds[0];
    draft = { ...freshDraft(tool), orbit: false, many: false, ...(stage.fixed && { mass: stage.fixed.mass, radius: stage.fixed.radius }) };
    simulation.paused = false;
    simulation.speed = 1;
    showMarks();
    publish();
  }

  function watchChallenge() {
    if (!challenge || challenge.progress.result || challenge.mine.length === 0) return;
    const { id, level, stage, mine, memory } = challenge;
    const passed = memory.gates.filter((gate) => gate.passed).length;
    // 던진 천체가 삼켜져 사라졌으면 합쳐진 기록이 이미 memory에 있다.
    const progress = findChallenge(id).watch(world, mine, memory, stage, level);
    if (memory.gates.filter((gate) => gate.passed).length !== passed) {
      sound.gate();
      showMarks();
    }
    const changed = progress.text !== challenge.progress.text || progress.result;
    challenge.progress = progress;
    if (progress.result === "won") sound.won();
    if (progress.result === "lost") sound.lost();
    if (changed) publish();
  }

  // ── 천체 만들기 ─────────────────────────────────────────

  const draftRadius = (kind: BodyKind) => draft.radius ?? defaultRadius(kind, draft.mass);

  /** 끈 거리와 방향을 속도로 바꾼다. 가까운 천체의 움직임은 더해 준다. */
  function launchVelocity(x: number, y: number, dx: number, dy: number) {
    const host = hostBody(world, x, y, draft.mass);
    const pull = scene.view.now.span * FULL_PULL;
    let reference = 40;
    if (host >= 0) {
      const distance = Math.max(world.radius[host] * 1.5, Math.hypot(x - world.x[host], y - world.y[host]));
      reference = circularSpeed(world.mass[host], distance, draft.mass);
    }
    let speed = (Math.hypot(dx, dy) / pull) * reference;
    speed = Math.min(speed, challenge?.stage.maxSpeed ?? 600);
    const angle = Math.atan2(dy, dx);
    const [bx, by] = host >= 0 && !challenge ? [world.vx[host], world.vy[host]] : [0, 0];
    return { vx: Math.cos(angle) * speed + bx, vy: Math.sin(angle) * speed + by, speed, host };
  }

  function draftBody(kind: BodyKind, x: number, y: number, velocity: { vx: number; vy: number }): BodyInput {
    return makeBody({
      kind,
      x,
      y,
      vx: velocity.vx,
      vy: velocity.vy,
      mass: draft.mass,
      radius: draftRadius(kind),
      hue: draft.hue,
      ring: kind === "gas" && draft.ring,
      seed: Math.random(),
      angle: Math.random() * 6,
    });
  }

  /** 놓을 수 없으면 까닭을 돌려준다. */
  function blocked(x: number, y: number, radius: number): string | null {
    if (challenge) {
      const { stage, mine, progress } = challenge;
      if (progress.result || mine.length >= stage.shots) return "이번에 던질 천체를 모두 썼어요.";
      if (stage.zone && Math.hypot(x - stage.zone.x, y - stage.zone.y) > stage.zone.radius) {
        return "점선으로 그린 원 안에서 던지세요.";
      }
    }
    if (world.count >= Math.min(MAX_BODIES, options.maxBodies)) return `천체는 ${options.maxBodies}개까지 만들 수 있어요.`;
    for (let i = 0; i < world.count; i++) {
      if (Math.hypot(world.x[i] - x, world.y[i] - y) < world.radius[i] + radius) return "다른 천체와 겹쳐요. 조금 떨어뜨려 놓으세요.";
    }
    return null;
  }

  function place(x: number, y: number, drag: { dx: number; dy: number } | null) {
    if (!tool) return false;
    const kind = tool;
    const radius = draftRadius(kind);
    const reason = blocked(x, y, radius);
    if (reason) {
      hooks.onMessage(reason);
      return false;
    }
    const velocity = drag
      ? launchVelocity(x, y, drag.dx, drag.dy)
      : draft.orbit
        ? { ...orbitVelocity(world, x, y, draft.mass, draft.clockwise), speed: 0 }
        : launchVelocity(x, y, 0, 0);
    remember();
    if (kind === "asteroid" && draft.many) {
      scatter(x, y, drag ? velocity : null);
    } else {
      const id = world.add(draftBody(kind, x, y, velocity));
      if (challenge) {
        challenge.mine.push(id);
        challenge.memory.launchSpeed = Math.hypot(velocity.vx, velocity.vy);
        challenge.memory.angle = null;
        challenge.memory.near = Infinity;
        challenge.memory.far = 0;
        challenge.memory.turned = 0;
        showMarks();
      }
    }
    baseline = null;
    scene.spawned(x, y, radius, kind);
    sound.launch(Math.min(1, Math.hypot(velocity.vx, velocity.vy) / 120));
    publish();
    return true;
  }

  /** 소행성 한 줌을 둥글게 흩뿌린다. 저마다 크기가 다르다. */
  function scatter(x: number, y: number, velocity: { vx: number; vy: number } | null) {
    const spread = scene.view.now.span * 0.055;
    const room = Math.min(24, options.maxBodies - world.count);
    for (let made = 0, tries = 0; made < room && tries < 200; tries++) {
      const angle = Math.random() * Math.PI * 2;
      const distance = Math.sqrt(Math.random()) * spread;
      const [px, py] = [x + Math.cos(angle) * distance, y + Math.sin(angle) * distance];
      const mass = draft.mass * (0.1 + Math.random() ** 2 * 1.4);
      const radius = defaultRadius("asteroid", mass);
      if (blocked(px, py, radius)) continue;
      const v = velocity ?? (draft.orbit ? orbitVelocity(world, px, py, mass, draft.clockwise) : { vx: 0, vy: 0 });
      world.add(
        makeBody({
          kind: "asteroid",
          x: px,
          y: py,
          vx: v.vx,
          vy: v.vy,
          mass,
          radius,
          hue: Math.max(-1, Math.min(1, draft.hue + Math.random() - 0.5)),
          seed: Math.random(),
          spin: Math.random() * 4 - 2,
        }),
      );
      made++;
    }
  }

  // ── 포인터 ──────────────────────────────────────────────

  const pointers = new Map<number, { x: number; y: number }>();
  let mode: "none" | "aim" | "pan" | "tilt" | "pinch" = "none";
  let pressed = 0;
  let downAt = { x: 0, y: 0 };
  let travelled = 0;
  let hover: { x: number; y: number } | null = null;

  const at = (event: PointerEvent | WheelEvent) => {
    const box = canvas.getBoundingClientRect();
    return { x: event.clientX - box.left, y: event.clientY - box.top };
  };

  /** 손가락으로도 고를 수 있게 작은 천체는 둘레를 넉넉히 잡는다. */
  function hit(px: number, py: number, slack: number) {
    let best = 0;
    let closest = Infinity;
    for (let i = 0; i < world.count; i++) {
      const spot = scene.view.toScreen(world.x[i], world.y[i]);
      if (!spot.ahead) continue;
      const distance = Math.hypot(spot.x - px, spot.y - py) - world.radius[i] * spot.perUnit;
      if (distance < slack && distance < closest) {
        closest = distance;
        best = world.id[i];
      }
    }
    return best;
  }

  const cancelAim = () => {
    aim = null;
    scene.hideAim();
    hooks.onGhost(null);
  };

  const pinchState = () => {
    const [a, b] = [...pointers.values()];
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, gap: Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)) };
  };
  let pinch = { x: 0, y: 0, gap: 1 };

  function onDown(event: PointerEvent) {
    const p = at(event);
    canvas.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, p);
    if (pointers.size === 2) {
      cancelAim();
      pressed = 0;
      mode = "pinch";
      pinch = pinchState();
      return;
    }
    if (pointers.size > 2) return;
    downAt = p;
    travelled = 0;
    const touch = event.pointerType !== "mouse";
    pressed = event.button === 0 ? hit(p.x, p.y, touch ? 16 : 7) : 0;
    if (event.button === 2) mode = "tilt";
    else if (event.button === 1 || event.shiftKey) mode = "pan";
    else if (tool && !pressed) {
      mode = "aim";
      const start = scene.view.toWorld(p.x, p.y);
      aim = { start, now: start, px: p.x, py: p.y, moved: false };
    } else mode = "pan";
  }

  function onMove(event: PointerEvent) {
    const p = at(event);
    const previous = pointers.get(event.pointerId);
    if (!previous) {
      hover = event.pointerType === "mouse" ? p : null;
      return;
    }
    pointers.set(event.pointerId, p);
    travelled = Math.max(travelled, Math.hypot(p.x - downAt.x, p.y - downAt.y));
    if (mode === "pinch" && pointers.size >= 2) {
      const next = pinchState();
      scene.view.pan(pinch.x, pinch.y, next.x, next.y);
      scene.view.zoom(pinch.gap / next.gap, next.x, next.y, true);
      if (scene.followId) scene.follow(world, 0);
      pinch = next;
    } else if (mode === "pan" && travelled > CLICK_PIXELS) {
      if (scene.followId) {
        scene.follow(world, 0);
        publish();
      }
      scene.view.pan(previous.x, previous.y, p.x, p.y);
    } else if (mode === "tilt") {
      scene.view.tilt((previous.x - p.x) * 0.006, (previous.y - p.y) * 0.005);
    } else if (mode === "aim" && aim) {
      aim.now = scene.view.toWorld(p.x, p.y);
      aim.moved ||= travelled > CLICK_PIXELS;
    }
  }

  function onUp(event: PointerEvent) {
    if (!pointers.delete(event.pointerId)) return;
    const cancelled = event.type === "pointercancel";
    if (mode === "pinch") {
      if (pointers.size === 0) mode = "none";
      return;
    }
    if (mode === "aim" && aim && !cancelled) {
      const { start, now, moved } = aim;
      place(start.x, start.y, moved ? { dx: now.x - start.x, dy: now.y - start.y } : null);
    } else if (mode === "pan" && travelled <= CLICK_PIXELS && !cancelled) {
      if (pressed || !tool) select(pressed);
    }
    cancelAim();
    mode = "none";
  }

  const onContext = (event: Event) => event.preventDefault();
  const onLeave = () => {
    hover = null;
  };
  const onDouble = (event: MouseEvent) => {
    const p = at(event as PointerEvent);
    const id = hit(p.x, p.y, 10);
    if (!id) return;
    select(id);
    api.follow(true);
  };
  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerup", onUp);
  canvas.addEventListener("pointercancel", onUp);
  canvas.addEventListener("pointerleave", onLeave);
  canvas.addEventListener("contextmenu", onContext);
  canvas.addEventListener("dblclick", onDouble);

  // ── 반복 ────────────────────────────────────────────────

  let frame = 0;
  let before = performance.now();
  let hudAt = 0;
  let slow = 0;
  let frames = 0;
  let fps = 60;

  function drawAim() {
    if (!aim || !tool) return;
    const { start, now, moved } = aim;
    const velocity: { vx: number; vy: number; host: number; speed?: number } = moved
      ? launchVelocity(start.x, start.y, now.x - start.x, now.y - start.y)
      : draft.orbit
        ? orbitVelocity(world, start.x, start.y, draft.mass, draft.clockwise)
        : launchVelocity(start.x, start.y, 0, 0);
    // 위성을 던질 때는 어미 행성이 멈춰 있는 것처럼 보고 길을 그려야 고리가 보인다.
    const host = velocity.host;
    let heaviest = 0;
    for (let i = 1; i < world.count; i++) if (world.mass[i] > world.mass[heaviest]) heaviest = i;
    const relativeTo = host >= 0 && host !== heaviest ? world.id[host] : -1;
    const path = predict(world, draftBody(tool, start.x, start.y, velocity), { seconds: 26, relativeTo });
    scene.showAim(start, moved ? now : null, path);
    const spot = scene.view.toScreen(start.x, start.y);
    hooks.onGhost({
      x: spot.x,
      y: spot.y,
      radius: draftRadius(tool) * spot.perUnit,
      speed: moved ? (velocity.speed ?? null) : null,
    });
  }

  function drawPointer() {
    if (aim) return;
    if (!hover || !tool || pointers.size) {
      hooks.onGhost(null);
      return;
    }
    const spot = scene.view.toWorld(hover.x, hover.y);
    const size = draftRadius(tool) * scene.view.toScreen(spot.x, spot.y).perUnit;
    hooks.onGhost(hit(hover.x, hover.y, 7) ? null : { ...hover, radius: size, speed: null });
  }

  function tick() {
    if (disposed) return;
    frame = requestAnimationFrame(tick);
    const now = performance.now();
    const elapsed = now - before;
    before = now;
    if (!visible) return;
    const dt = elapsed / 1000;

    // 겨누는 동안과 챌린지의 첫 천체를 던지기 전에는 시간을 멈춘다.
    const frozen = aim !== null || (challenge !== null && challenge.mine.length === 0);
    if (!frozen) simulation.advance(dt);
    if (!world.isFinite()) {
      // 여기까지 오면 안 되지만, 화면이 통째로 사라지는 것보다 되돌리는 편이 낫다.
      hooks.onMessage("계산이 망가져 처음으로 되돌렸어요.");
      fill(origin.bodies, origin.view, origin.title);
    }
    drawAim();
    drawPointer();
    scene.render(world, dt, frozen || simulation.paused ? 0 : simulation.alpha);

    const i = selected ? world.indexOf(selected) : -1;
    if (selected && i < 0) select(0);
    if (i >= 0) {
      const spot = scene.view.toScreen(world.x[i], world.y[i]);
      hooks.onReticle({ x: spot.x, y: spot.y, radius: world.radius[i] * spot.perUnit });
    } else hooks.onReticle(null);

    fps += (1000 / Math.max(1, elapsed) - fps) * 0.05;
    if (now - hudAt > 160) {
      hudAt = now;
      hooks.onHud({ count: world.count, time: world.time, pace: simulation.paused || frozen ? 1 : simulation.pace });
    }
    // 그리기가 계속 밀리면 화질을 한 단계 낮춘다. 물리 때문에 느린 것은 세지 않는다.
    if (auto && elapsed < 250) {
      frames++;
      if (elapsed - simulation.cost > 26) slow++;
      if (frames >= 90) {
        if (slow > 45 && scene.quality > 0) {
          scene.setQuality((scene.quality - 1) as Quality);
          publish();
        }
        frames = slow = 0;
      }
    }
  }

  const api = {
    world,
    simulation,
    start() {
      before = performance.now();
      frame = requestAnimationFrame(tick);
    },
    resize: (width: number, height: number) => scene.resize(width, height),
    setVisible(value: boolean) {
      visible = value;
      before = performance.now();
    },
    openPreset(id: PresetId) {
      const preset = findPreset(id);
      if (title) remember();
      sandbox = null;
      challenge = null;
      fill(preset.build(Math.random), preset.view, preset.label);
      if (!tool) tool = "earth";
      publish();
    },
    openUniverse({ bodies, view, name, time }: Universe) {
      if (title) remember();
      sandbox = null;
      challenge = null;
      fill(bodies, view, name, time);
      publish();
    },
    universe: (name: string) => toUniverse(world, { x: scene.view.goal.x, y: scene.view.goal.y, span: scene.view.goal.span }, name),
    setTool(next: BodyKind | null) {
      if (challenge && next && !challenge.stage.kinds.includes(next)) return;
      cancelAim();
      const fixed = challenge?.stage.fixed;
      if (next && next !== tool) {
        draft = freshDraft(next);
        if (challenge) draft = { ...draft, orbit: false, many: false, ...(fixed && { mass: fixed.mass, radius: fixed.radius }) };
      }
      tool = next;
      publish();
    },
    get draft() {
      return draft;
    },
    setDraft(change: Partial<Draft>) {
      draft = { ...draft, ...change };
    },
    /** 화면 가운데 가까운 빈자리에 만든다. 마우스 없이도 쓸 수 있다. */
    placeHere() {
      if (!tool) return;
      const { x, y, span } = scene.view.goal;
      const radius = draftRadius(tool);
      for (let ring = 0; ring < 14; ring++) {
        const distance = challenge?.stage.zone ? 0 : span * (0.12 + ring * 0.05);
        const angle = Math.random() * Math.PI * 2;
        const zone = challenge?.stage.zone;
        const [px, py] = [(zone?.x ?? x) + Math.cos(angle) * distance, (zone?.y ?? y) + Math.sin(angle) * distance];
        if (!blocked(px, py, radius)) {
          place(px, py, null);
          return;
        }
      }
      hooks.onMessage(blocked(x, y, radius) ?? "놓을 자리가 없어요.");
    },
    select,
    follow(on: boolean) {
      if (on && selected) {
        const i = world.indexOf(selected);
        if (i < 0) return;
        scene.follow(world, selected);
        const { goal } = scene.view;
        goal.span = Math.min(goal.span, Math.max(world.radius[i] * 9, 26));
      } else scene.follow(world, 0);
      publish();
    },
    remove(id: number) {
      const i = world.indexOf(id);
      if (i < 0 || challenge) return;
      remember();
      world.removeAt(i);
      baseline = null;
      select(0);
    },
    rename(id: number, name: string) {
      if (world.indexOf(id) >= 0) world.names.set(id, name);
    },
    setPaused(value: boolean) {
      simulation.paused = value;
      publish();
    },
    setSpeed(value: number) {
      simulation.speed = value;
      publish();
    },
    setTrails(value: boolean) {
      scene.trails.visible = value;
      publish();
    },
    setField(value: boolean) {
      scene.field.on = value;
      publish();
    },
    setQuality(value: Quality | "auto") {
      auto = value === "auto";
      if (value !== "auto") scene.setQuality(value);
      publish();
    },
    setTilt(value: number) {
      scene.view.goal.tilt = value;
    },
    get tilt() {
      return scene.view.goal.tilt;
    },
    zoom: (factor: number) => scene.view.zoom(factor),
    wheel(event: WheelEvent) {
      const p = at(event);
      const lines = event.deltaMode === 1 ? 16 : 1;
      scene.view.zoom(Math.exp(Math.max(-120, Math.min(120, event.deltaY * lines)) * (event.ctrlKey ? 0.01 : 0.0022)), p.x, p.y);
    },
    pan(dx: number, dy: number) {
      const step = scene.view.goal.span * 0.08;
      if (scene.followId) scene.follow(world, 0);
      scene.view.goal.x += dx * step;
      scene.view.goal.y += dy * step;
    },
    /** 모든 천체가 들어오게 카메라를 맞춘다. */
    fit() {
      scene.follow(world, 0);
      scene.view.goal.turn = 0;
      scene.view.look(origin.view);
      publish();
    },
    cancel() {
      if (aim) {
        cancelAim();
        mode = "none";
        return;
      }
      if (selected) select(0);
      else if (tool && !challenge) {
        tool = null;
        publish();
      }
    },
    undo() {
      const last = history.pop();
      if (!last) return;
      world.copyFrom(last.world);
      title = last.title;
      origin = last.origin;
      baseline = null;
      cancelAim();
      scene.clearTrails();
      simulation.reset();
      select(world.indexOf(selected) >= 0 ? selected : 0);
    },
    reset() {
      if (challenge) {
        setUpStage(challenge.id, challenge.level, challenge.stage);
        return;
      }
      remember();
      fill(origin.bodies, origin.view, origin.title);
      publish();
    },
    startChallenge(id: ChallengeId, level: number) {
      if (!challenge && !sandbox) {
        const { x, y, span } = scene.view.goal;
        sandbox = { world: world.clone(), view: { x, y, span }, title, origin };
      }
      setUpStage(id, level, findChallenge(id).stage(level, Math.random));
    },
    leaveChallenge() {
      challenge = null;
      tool = "earth";
      draft = freshDraft("earth");
      if (sandbox) {
        const saved = sandbox;
        sandbox = null;
        fill(saved.origin.bodies, saved.view, saved.title);
        world.copyFrom(saved.world);
        origin = saved.origin;
      } else fill(origin.bodies, origin.view, origin.title);
      publish();
    },
    details(): Details | null {
      const i = selected ? world.indexOf(selected) : -1;
      if (i < 0) return null;
      const host = hostBody(world, world.x[i], world.y[i], world.mass[i], i);
      return {
        ...world.read(i),
        host: host < 0 ? "" : world.names.get(world.id[host]) || kindInfo(world.kindAt(host)).label,
        hostDistance: host < 0 ? null : Math.hypot(world.x[i] - world.x[host], world.y[i] - world.y[host]),
        orbit: host < 0 ? null : orbitAround(world, i, host),
      };
    },
    debug(): Debug {
      const totals = measure(world);
      baseline ??= totals.energy;
      return {
        ...totals,
        drift: baseline ? (totals.energy - baseline) / Math.abs(baseline) : 0,
        fps,
        steps: simulation.steps,
        cost: simulation.cost,
        calls: scene.drawCalls,
      };
    },
    portrait: (kind: BodyKind, hue = 0) => scene.portrait(kind, hue).toDataURL("image/png"),
    capture: (width: number, height: number) => scene.capture(world, width, height),
    snapshot,
    /** 만들어 둔 GPU 자원의 수. 새는지 볼 때 쓴다. */
    memory: () => scene.memory,
    dispose() {
      disposed = true;
      cancelAnimationFrame(frame);
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onUp);
      canvas.removeEventListener("pointerleave", onLeave);
      canvas.removeEventListener("contextmenu", onContext);
      canvas.removeEventListener("dblclick", onDouble);
      scene.dispose();
    },
  };
  return api;
}
