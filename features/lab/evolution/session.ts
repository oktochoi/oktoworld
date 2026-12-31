import type { Creature } from "@/engines/evolution/creature";
import { makePlan, type Checkpoint, type Generation, type Plan } from "@/engines/evolution/evolution";
import { score, type Score, type Weights } from "@/engines/evolution/fitness";
import { adapt, type Settings } from "@/engines/evolution/ga";
import { GENES_PER_MUSCLE, amplitudeOf, frequencyOf } from "@/engines/evolution/genome";
import { Body, STEP } from "@/engines/evolution/physics";
import { createTerrain, type Environment, type Terrain } from "@/engines/evolution/terrain";
import { challengeSetup, type ChallengeId, type Stage } from "./challenges";
import { createClient, type Cohort, type Trial } from "./client";
import { drawCreature, headOf } from "./draw/creature";
import {
  burst,
  drawConfetti,
  drawFlag,
  drawGround,
  drawShadow,
  drawTag,
  drawWall,
  meters,
  screenSpace,
  toScreen,
  toWorld,
  worldSpace,
  type Camera,
  type Confetti,
  type Frame,
} from "./draw/stage";
import { isMilestone, pack, type Experiment } from "./experiment-file";
import { RACE_SECONDS, RACE_STEPS, createRace, finishRace, type Entrant, type Race } from "./race";
import type { EvolutionSound } from "./sound";

export const SPEEDS = [1, 2, 5, 10] as const;
const NOTHING = { distance: -Infinity, generation: 0 };
/** 물리에 한 프레임 동안 쓸 수 있는 시간(ms). 넘치면 느리게 흐를 뿐 계산 간격은 그대로다. */
const BUDGET = 9;
const RESULT_SECONDS = 1.3;

export interface Overlays {
  trail: boolean;
  center: boolean;
  velocity: boolean;
  forces: boolean;
  marks: boolean;
}
export const NO_OVERLAYS: Overlays = { trail: false, center: false, velocity: false, forces: false, marks: false };

export interface ChallengeState {
  id: ChallengeId;
  level: number;
  stage: Stage;
  best: number;
  result: "won" | "lost" | null;
}
export interface RaceView {
  phase: Race["phase"];
  environment: Environment;
  racers: { key: string; label: string; hue: number; place: number; distance: number }[];
}
/** React가 그리는 데 쓰는 상태. 매 프레임 바뀌는 숫자는 onHud로 따로 보낸다. */
export interface View {
  plan: Plan;
  ready: boolean;
  generation: number;
  history: Generation[];
  scores: Score[];
  record: { distance: number; generation: number };
  paused: boolean;
  speed: number;
  /** 화면을 건너뛰고 낳을 세대. left가 Infinity면 멈출 때까지. */
  training: { left: number; total: number; until: number } | null;
  selected: number;
  /** 다음 세대의 부모로 고른 번호. 없으면 -1. */
  favorite: number;
  following: boolean;
  race: RaceView | null;
  challenge: ChallengeState | null;
}
export interface Hud {
  time: number;
  seconds: number;
  leader: number;
  /** 바라는 배속을 따라가지 못하면 1보다 작다. */
  pace: number;
}
export interface Details {
  index: number;
  distance: number;
  speed: number;
  energy: number;
  fitness: number;
  parents: [number, number] | null;
  elite: boolean;
  muscles: { amplitude: number; frequency: number; phase: number; drive: number }[];
}
export interface SessionCallbacks {
  onChange(view: View): void;
  onHud(hud: Hud): void;
  onMessage(text: string): void;
  onFailed(): void;
}

/** 유전자가 비슷하면 색도 비슷하다. 무리가 한 색으로 모이는 것이 다양성이 줄었다는 뜻이다. */
export function hueOf(base: number, genes: ArrayLike<number>, offset: number, size: number) {
  let sum = 0;
  for (let i = 0; i < size; i++) sum += (genes[offset + i] - 0.5) * (i % 2 ? 1 : -1) * (1 + (i % 5) * 0.4);
  return (((base + (sum * 170) / Math.sqrt(size)) % 360) + 360) % 360;
}

export function createSession(canvas: HTMLCanvasElement, callbacks: SessionCallbacks, sound: EvolutionSound, { reducedMotion }: { reducedMotion: boolean }) {
  const context = canvas.getContext("2d", { alpha: false })!;
  const frame: Frame = { width: 1, height: 1, ratio: 1, originX: 0, originY: 0 };
  const camera: Camera = { x: 0.6, y: 0, scale: 120 };
  let zoom = 1;
  /** 아래에서 올라온 판이 가린 높이(화소). */
  let covered = 0;

  let plan!: Plan;
  let terrain!: Terrain;
  let cohort: Cohort | null = null;
  let history: Generation[] = [];
  /** 화면에서 이미 끝까지 달린 세대만. 결과를 먼저 알려 주면 보는 재미가 없다. */
  let shown: Generation[] = [];
  let shownScores: Score[] = [];
  let record = NOTHING;
  let bodies: Body[] = [];
  let hues: number[] = [];
  let steps = 0;
  let owed = 0;
  let phase: "wait" | "live" | "result" = "wait";
  let resultTime = 0;
  let next: Cohort | null = null;
  let asked = false;
  let training: View["training"] = null;

  let paused = false;
  let hidden = false;
  let speed = 2;
  let following = true;
  let selected = -1;
  let favorite = -1;
  let leader = 0;
  let overlays = NO_OVERLAYS;
  let trail: number[] = [];
  let trailOf = -1;
  let race: Race | null = null;
  let challenge: ChallengeState | null = null;
  let confetti: Confetti[] = [];
  let clock = 0;
  let last = 0;
  let handle = 0;
  let hudAt = 0;
  let paceShown = 1;
  let changed = false;

  const view = (): View => ({
    plan,
    ready: cohort !== null,
    generation: cohort?.record.generation ?? 1,
    history: shown,
    scores: shownScores,
    record,
    paused,
    speed,
    training,
    selected,
    favorite,
    following,
    race: race && {
      phase: race.phase,
      environment: race.environment,
      racers: race.racers.map(({ key, label, hue, place, body }) => ({ key, label, hue, place, distance: body.distance })),
    },
    challenge,
  });
  /** 한 프레임에 여러 번 바뀌어도 React에는 한 번만 알린다. */
  const notify = () => {
    changed = true;
  };

  const client = createClient({
    onCohort(cohortNow) {
      asked = false;
      const first = cohort === null;
      remember(cohortNow.record);
      if (training) {
        // 학습을 시키기 직전에 부탁한 한 세대가 뒤늦게 도착한 것이다.
        if (cohortNow.record.generation < training.until) return;
        training = null;
        show(cohortNow);
      } else if (first || phase === "wait") show(cohortNow);
      else next = cohortNow;
      judge();
      notify();
    },
    onProgress(item, left) {
      remember(item);
      if (training) training = { ...training, left };
      judge();
      notify();
    },
    onFailed: callbacks.onFailed,
  });

  /** 기록을 쌓는다. 1등의 유전자는 모든 세대의 것을 이 화면에서만 들고 있는다. */
  function remember(item: Generation) {
    if (history.length && history[history.length - 1].generation >= item.generation) return;
    history = [...history, item];
    reveal();
  }
  function reveal() {
    const now = cohort?.record.generation ?? 0;
    shown = training ? history : history.filter(({ generation }) => generation < now || (generation === now && phase === "result"));
    record = NOTHING;
    for (const { bestDistance, generation } of shown) if (bestDistance > record.distance) record = { distance: bestDistance, generation };
    if (training) shownScores = [];
    else if (cohort && phase === "result") shownScores = cohort.scores;
    notify();
  }

  function judge() {
    if (!challenge || challenge.result || !shown.length) return;
    const best = Math.max(0, record.distance);
    const { target, generations } = challenge.stage;
    const result = best >= target ? "won" : shown[shown.length - 1].generation >= generations ? "lost" : null;
    if (best === challenge.best && !result) return;
    challenge = { ...challenge, best, result };
    if (result) {
      stopTraining();
      if (result === "won") {
        sound.won();
        confetti.push(...burst(frame.width / 2, frame.height * 0.45, 90));
      } else sound.lost();
    }
    notify();
  }

  function show(cohortNow: Cohort) {
    const { creature, environment, budget } = plan;
    const size = creature.muscles.length * GENES_PER_MUSCLE;
    const count = cohortNow.genes.length / size;
    cohort = cohortNow;
    next = null;
    while (bodies.length < count) bodies.push(new Body(creature, terrain, { gravity: environment.gravity, budget }));
    bodies.length = count;
    bodies.forEach((body, i) => body.reset(cohortNow.genes, i * size));
    hues = bodies.map((_, i) => hueOf(creature.hue, cohortNow.genes, i * size, size));
    steps = owed = 0;
    phase = "live";
    selected = -1;
    favorite = -1;
    leader = 0;
    trail = [];
    trailOf = -1;
    if (following) camera.x = Math.min(camera.x, startX());
    reveal();
  }

  function open(nextPlan: Plan, from?: Checkpoint, past: Generation[] = []) {
    plan = nextPlan;
    terrain = createTerrain(plan.environment);
    cohort = next = null;
    bodies = [];
    history = past;
    shown = [];
    shownScores = [];
    record = NOTHING;
    training = null;
    race = null;
    asked = false;
    phase = "wait";
    following = true;
    paused = false;
    camera.x = startX();
    client.open(plan, from);
    notify();
  }
  /** 하던 실험의 설정을 이어받아 처음부터 다시 시작한다. */
  function restart(change: Partial<Plan> = {}, keepGenes = false) {
    const kept = keepGenes && cohort && !change.creature ? { ...cohort.checkpoint, generation: 1, record: -Infinity, stalled: 0 } : undefined;
    open({ ...plan, seed: Math.floor(Math.random() * 1e9), ...change }, kept);
  }

  const startX = () => (frame.width / 2 - frame.originX) / camera.scale - 0.3;
  const champion = () => {
    if (training) return 0;
    const scores = cohort?.scores ?? [];
    let top = 0;
    scores.forEach(({ fitness }, i) => {
      if (fitness > scores[top].fitness) top = i;
    });
    return top;
  };
  const focus = () => (selected >= 0 && selected < bodies.length ? selected : phase === "result" ? champion() : leader);

  /** Worker가 마지막으로 낳은, 또는 지금 낳고 있는 세대. */
  const latest = () => (history[history.length - 1]?.generation ?? 1) + (asked ? 1 : 0);
  function stopTraining() {
    if (!training) return;
    training = { ...training, until: 0 };
    client.stop();
  }

  function advance(count: number) {
    if (challenge) {
      if (challenge.result) return;
      // 챌린지는 정해진 세대를 넘어 키우지 않는다.
      count = Math.min(count, challenge.stage.generations - latest());
      if (count <= 0) {
        // 마지막 세대라면 남은 시간을 한 번에 달린다.
        if (phase !== "live") return;
        const rest = Math.round(plan.seconds / STEP) - steps;
        for (const body of bodies) for (let i = 0; i < rest; i++) body.step();
        steps += rest;
        endGeneration();
        return;
      }
    }
    if (training || !cohort) return;
    training = { left: count, total: count, until: latest() + count };
    reveal();
    client.advance(Number.isFinite(count) ? count : 1e6, favorite);
    notify();
  }

  function stepLive(dt: number) {
    const total = Math.round(plan.seconds / STEP);
    owed += dt * speed;
    let todo = Math.min(Math.floor(owed / STEP), total - steps);
    owed -= todo * STEP;
    const began = performance.now();
    const asking = todo;
    while (todo > 0) {
      const chunk = Math.min(12, todo);
      for (const body of bodies) for (let i = 0; i < chunk; i++) body.step();
      steps += chunk;
      todo -= chunk;
      if (performance.now() - began > BUDGET) break;
    }
    if (asking) paceShown += ((asking - todo) / asking - paceShown) * 0.1;
    let lead = leader < bodies.length ? leader : 0;
    bodies.forEach((body, i) => {
      if (!body.broken && body.centerX > bodies[lead].centerX + (i === lead ? 0 : 0.12)) lead = i;
    });
    leader = lead;
    if (overlays.trail) {
      const now = focus();
      if (trailOf !== now) trail = [];
      trailOf = now;
      const { centerX, centerY } = bodies[now];
      const n = trail.length;
      if (!n || Math.abs(trail[n - 2] - centerX) + Math.abs(trail[n - 1] - centerY) > 0.05) trail.push(centerX, centerY);
      if (trail.length > 1600) trail.splice(0, 2);
    }
    if (steps >= total) endGeneration();
  }

  function endGeneration() {
    resultTime = 0;
    phase = "result";
    if (training) return;
    const now = cohort!.record;
    const before = record.distance;
    reveal();
    if (now.generation > 1 && now.bestDistance > before + 0.01) {
      sound.record();
      if (!reducedMotion && !race) {
        const [x, y] = toScreen(camera, frame, bodies[champion()].centerX, bodies[champion()].centerY);
        confetti.push(...burst(x, y - 30));
      }
    } else sound.generation();
    judge();
    if (!challenge?.result) {
      asked = true;
      client.advance(1, favorite);
    }
    notify();
  }

  function stepRace(dt: number) {
    if (!race || race.phase === "done") return;
    if (race.phase === "ready") {
      const before = Math.ceil(race.countdown);
      race.countdown -= dt;
      if (race.countdown <= 0) {
        race.phase = "run";
        owed = 0;
        sound.go();
        notify();
      } else if (Math.ceil(race.countdown) < before) sound.count();
      return;
    }
    owed += dt * Math.min(speed, 2);
    const todo = Math.min(Math.floor(owed / STEP), RACE_STEPS - race.steps);
    owed -= todo * STEP;
    for (const { body } of race.racers) for (let i = 0; i < todo; i++) body.step();
    race.steps += todo;
    if (race.steps >= RACE_STEPS) {
      finishRace(race);
      sound.won();
      if (!reducedMotion) confetti.push(...burst(frame.width / 2, frame.height * 0.4, 70));
      notify();
    }
  }

  const faceTime = (i: number) => {
    // 저마다 다른 때에 깜빡인다.
    const t = (clock + i * 1.37) % 3.7;
    return t < 0.14 ? Math.sin((t / 0.14) * Math.PI) : 0;
  };

  function follow(dt: number) {
    if (race) {
      const lead = Math.max(...race.racers.map(({ body }) => body.centerX));
      const wide = frame.width / camera.scale;
      const want = Math.max(wide / 2 - 1.2, lead - wide * 0.18);
      camera.x += (want - camera.x) * (1 - Math.exp(-dt * 4));
      return;
    }
    if (!bodies.length) return;
    const body = bodies[focus()];
    const targetY = terrain.height(body.centerX);
    if (following) {
      const want = Math.max(startX(), body.centerX - (frame.width * 0.08) / camera.scale);
      // 배속이 빠르면 카메라도 빨리 따라간다.
      camera.x += (want - camera.x) * (1 - Math.exp(-dt * (3 + speed)));
      camera.y += (targetY - camera.y) * (1 - Math.exp(-dt * 4));
    } else camera.y += (terrain.height(camera.x) - camera.y) * (1 - Math.exp(-dt * 4));
  }

  function fit() {
    const tall = plan ? Math.max(1.1, ...plan.creature.nodes.map(({ y }) => y)) - Math.min(0, ...(plan?.creature.nodes.map(({ y }) => y) ?? [])) : 1.2;
    camera.scale = Math.min(frame.width / 5.2, 190, ((frame.height - covered) * 0.5) / tall) * zoom;
    frame.originX = frame.width / 2;
    frame.originY = (frame.height - covered) * (covered ? 0.82 : 0.76);
  }

  function drawEvolution(target: CanvasRenderingContext2D, view_: Frame, cam: Camera, dt: number) {
    drawWall(target, cam, view_, plan.environment);
    drawGround(target, cam, view_, terrain, plan.environment);
    if (!cohort) return;
    const { creature } = plan;
    const first = shown[0];
    if (first?.generation === 1 && record.generation > 1) drawFlag(target, cam, view_, terrain, first.bestDistance, `1세대 ${first.bestDistance.toFixed(1)}m`, "#E3E5DD", clock, 58);
    if (record.distance > 0)
      drawFlag(target, cam, view_, terrain, record.distance, `최고 ${record.distance.toFixed(1)}m`, "#B9F75D", clock);

    if (overlays.marks) {
      screenSpace(target, view_);
      target.fillStyle = "rgba(41,70,232,0.55)";
      for (const { centerX } of bodies) {
        const [x, y] = toScreen(cam, view_, centerX, terrain.height(centerX));
        target.beginPath();
        target.arc(x, y + 34, 3, 0, 7);
        target.fill();
      }
    }
    const [left] = toWorld(cam, view_, -80, 0);
    const [right] = toWorld(cam, view_, view_.width + 80, 0);
    const main = focus();
    // 학습 중에는 가장 최근의 1등만 보여 준다.
    const only = training !== null && training.total > 10;
    const seen = bodies.map((_, i) => i).filter((i) => i !== main && !only && bodies[i].centerX > left - 1 && bodies[i].centerX < right + 1);
    worldSpace(target, cam, view_);
    for (const i of seen) drawCreature(target, creature, bodies[i], { hue: hues[i], plain: true });
    const body = bodies[main];
    drawShadow(target, cam, view_, terrain, creature, body);
    if (overlays.trail && trailOf === main && trail.length > 2) {
      screenSpace(target, view_);
      target.beginPath();
      for (let i = 0; i < trail.length; i += 2) target.lineTo(...toScreen(cam, view_, trail[i], trail[i + 1]));
      target.strokeStyle = "#2946E8";
      target.lineWidth = 2;
      target.stroke();
    }
    worldSpace(target, cam, view_);
    const head = headOf(creature);
    const vx = body.vx[head];
    const vy = body.vy[head];
    drawCreature(target, creature, body, {
      hue: hues[main],
      lookX: Math.max(-1, Math.min(1, 0.35 + vx * 0.4)),
      lookY: Math.max(-1, Math.min(1, vy * 0.35)),
      blink: faceTime(main),
      happy: phase === "result" && main === champion(),
    });
    drawOverlays(target, cam, view_, body);
    const top = Math.max(...body.y) + 0.24;
    const [tx, ty] = toScreen(cam, view_, body.centerX, top);
    const text = phase === "result" && main === champion() ? `1등 ${meters(body.distance)}` : meters(body.distance);
    drawTag(target, view_, tx, Math.max(28, ty), text, phase === "result" && main === champion() ? "#2946E8" : "#171923");
    confetti = drawConfetti(target, view_, confetti, dt);
  }

  function drawOverlays(target: CanvasRenderingContext2D, cam: Camera, view_: Frame, body: Body) {
    screenSpace(target, view_);
    const arrow = (x: number, y: number, dx: number, dy: number, color: string) => {
      const length = Math.sqrt(dx * dx + dy * dy);
      if (length < 5) return;
      const ux = dx / length;
      const uy = dy / length;
      target.strokeStyle = target.fillStyle = color;
      target.lineWidth = 2.5;
      target.beginPath();
      target.moveTo(x, y);
      target.lineTo(x + dx - ux * 6, y + dy - uy * 6);
      target.stroke();
      target.beginPath();
      target.moveTo(x + dx, y + dy);
      target.lineTo(x + dx - ux * 9 - uy * 5, y + dy - uy * 9 + ux * 5);
      target.lineTo(x + dx - ux * 9 + uy * 5, y + dy - uy * 9 - ux * 5);
      target.fill();
    };
    if (overlays.velocity)
      for (let i = 0; i < body.nodes; i++) {
        const [x, y] = toScreen(cam, view_, body.x[i], body.y[i]);
        arrow(x, y, body.vx[i] * 26, -body.vy[i] * 26, "#2946E8");
      }
    if (overlays.forces)
      for (let i = 0; i < body.nodes; i++) {
        if (!body.touching[i]) continue;
        const [x, y] = toScreen(cam, view_, body.x[i], terrain.height(body.x[i]));
        target.fillStyle = "#FF655B";
        target.beginPath();
        target.ellipse(x, y, 13, 5, 0, 0, 7);
        target.fill();
      }
    if (overlays.center) {
      const [x, y] = toScreen(cam, view_, body.centerX, body.centerY);
      target.fillStyle = "#FFFFFF";
      target.strokeStyle = "#171923";
      target.lineWidth = 2;
      target.beginPath();
      target.arc(x, y, 8, 0, 7);
      target.fill();
      target.stroke();
      target.fillStyle = "#171923";
      for (const from of [0, Math.PI]) {
        target.beginPath();
        target.moveTo(x, y);
        target.arc(x, y, 8, from, from + Math.PI / 2);
        target.fill();
      }
    }
  }

  function drawRace(target: CanvasRenderingContext2D, view_: Frame, cam: Camera, dt: number) {
    if (!race) return;
    const { racers, environment } = race;
    // 레인은 머리글과 결과 판을 피해 가운데에 쌓는다.
    const lane = view_.height / racers.length;
    const tallest = Math.max(...racers.map(({ creature: { nodes } }) => Math.max(...nodes.map(({ y }) => y)) - Math.min(...nodes.map(({ y }) => y)))) + 0.7;
    cam.scale = Math.min(view_.width / 5.6, 170, (lane * 0.72) / tallest);
    racers.forEach((racer, i) => {
      const { body, creature } = racer;
      const top = lane * i;
      const strip: Frame = { ...view_, originY: top + lane * 0.8 };
      const mine: Camera = { x: cam.x, y: race!.terrain.height(Math.min(cam.x + view_.width / 2 / cam.scale, Math.max(cam.x - view_.width / 2 / cam.scale, body.centerX))), scale: cam.scale };
      target.save();
      screenSpace(target, view_);
      target.beginPath();
      target.rect(0, top, view_.width, lane);
      target.clip();
      drawWall(target, mine, strip, environment);
      drawGround(target, mine, strip, race!.terrain, environment, { numbers: lane > 84, until: top + lane + 4 });
      drawShadow(target, mine, strip, race!.terrain, creature, body);
      worldSpace(target, mine, strip);
      const head = headOf(creature);
      drawCreature(target, creature, body, {
        hue: racer.hue,
        lookX: Math.max(-1, Math.min(1, 0.35 + body.vx[head] * 0.4)),
        lookY: Math.max(-1, Math.min(1, body.vy[head] * 0.35)),
        blink: faceTime(i),
        happy: racer.place === 1,
      });
      const [x] = toScreen(mine, strip, body.centerX, 0);
      const [, y] = toScreen(mine, strip, 0, Math.max(...body.y) + 0.2);
      const text = meters(body.distance);
      if (x < 0) drawTag(target, view_, 34, top + lane * 0.5, `◀ ${text}`);
      else drawTag(target, view_, x, Math.max(top + 24, y), text);
      screenSpace(target, view_);
      const name = racer.place ? `${racer.place}등 ${racer.label}` : racer.label;
      target.font = '800 13.5px "Pretendard Variable", sans-serif';
      const wide = target.measureText(name).width + 20;
      target.beginPath();
      target.roundRect(10, top + 10, wide, 26, 8);
      target.fillStyle = racer.place === 1 ? "#B9F75D" : "#FFFFFF";
      target.fill();
      target.lineWidth = 1.5;
      target.strokeStyle = "#171923";
      target.stroke();
      target.fillStyle = "#171923";
      target.textAlign = "left";
      target.fillText(name, 20, top + 27.5);
      target.restore();
    });
    screenSpace(target, view_);
    target.fillStyle = "#171923";
    for (let i = 1; i < racers.length; i++) target.fillRect(0, Math.round(lane * i) - 1, view_.width, 2);
    if (race.phase === "ready") {
      const number = Math.ceil(race.countdown);
      const pop = 1 + (race.countdown % 1) * 0.35;
      target.font = `900 ${Math.round(110 * pop)}px "Pretendard Variable", sans-serif`;
      target.textAlign = "center";
      target.lineJoin = "round";
      target.lineWidth = 14;
      target.strokeStyle = "#F5F5EF";
      target.strokeText(String(number), view_.width / 2, view_.height / 2 + 36);
      target.fillStyle = "#2946E8";
      target.fillText(String(number), view_.width / 2, view_.height / 2 + 36);
    }
    confetti = drawConfetti(target, view_, confetti, dt);
  }

  function draw(target: CanvasRenderingContext2D, view_: Frame, cam: Camera, dt: number) {
    if (race) drawRace(target, view_, cam, dt);
    else drawEvolution(target, view_, cam, dt);
  }

  function tick(now: number) {
    handle = requestAnimationFrame(tick);
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    if (!plan) return;
    if (!paused) {
      clock += dt;
      if (race) stepRace(dt);
      else if (phase === "live") stepLive(dt);
      else if (phase === "result") {
        resultTime += dt;
        if (training) {
          if (resultTime > 0.4) showLatest();
        } else if (next && resultTime > RESULT_SECONDS / Math.max(1, speed / 2)) show(next);
      }
    }
    if (!race) fit();
    follow(dt);
    draw(context, frame, camera, paused ? 0 : dt);
    if (now - hudAt > 90) {
      hudAt = now;
      callbacks.onHud({
        time: race ? race.steps * STEP : steps * STEP,
        seconds: race ? RACE_SECONDS : plan.seconds,
        leader: race ? Math.max(...race.racers.map(({ body }) => body.distance)) : (bodies[leader]?.distance ?? 0),
        pace: paceShown,
      });
    }
    if (changed) {
      changed = false;
      callbacks.onChange(view());
    }
  }

  /** 학습하는 동안에는 방금 나온 1등 한 마리만 달린다. */
  function showLatest() {
    const champion = history[history.length - 1]?.champion;
    if (!champion?.length || !bodies.length) return;
    bodies.length = 1;
    bodies[0].reset(champion);
    hues = [hueOf(plan.creature.hue, champion, 0, champion.length)];
    selected = -1;
    favorite = -1;
    leader = 0;
    steps = owed = 0;
    trail = [];
    phase = "live";
  }

  const start = () => {
    if (handle || hidden) return;
    last = performance.now();
    handle = requestAnimationFrame(tick);
  };
  const halt = () => {
    cancelAnimationFrame(handle);
    handle = 0;
  };

  return {
    open: (creature: Creature, change?: Partial<Omit<Plan, "creature">>) => {
      challenge = null;
      open(makePlan(creature, change));
    },
    openExperiment({ plan: saved, checkpoint, history: past }: Experiment) {
      challenge = null;
      open(saved, checkpoint, past);
    },
    restart,
    start,
    setVisible(visible: boolean) {
      hidden = !visible;
      if (visible) start();
      else halt();
    },
    resize(width: number, height: number) {
      frame.width = width;
      frame.height = height;
      frame.ratio = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(width * frame.ratio);
      canvas.height = Math.round(height * frame.ratio);
      if (!plan) return;
      if (!race) fit();
      draw(context, frame, camera, 0);
    },
    setPaused(value: boolean) {
      paused = value;
      notify();
    },
    setSpeed(value: number) {
      speed = value;
      paceShown = 1;
      notify();
    },
    advance,
    stopTraining,
    /** 유전 알고리즘의 설정은 다음 세대부터 바로 쓰인다. */
    tune(settings: Settings) {
      plan = { ...plan, settings };
      client.tune(settings);
      notify();
    },
    setWeights(weights: Weights) {
      restart({ weights, seed: plan.seed });
    },
    setCovered(value: number) {
      covered = value;
    },
    setOverlays(value: Overlays) {
      overlays = value;
    },
    select(index: number) {
      selected = index;
      following = true;
      trail = [];
      notify();
    },
    /** 고른 녀석을 다음 세대의 부모로 삼거나 되돌린다. 이미 다음 세대를 낳고 있으면 늦었다. */
    favor(index: number) {
      if (asked || training || race) return;
      favorite = favorite === index ? -1 : index;
      notify();
    },
    follow() {
      following = true;
      zoom = 1;
      notify();
    },
    pan(dx: number) {
      if (race) return;
      following = false;
      camera.x = Math.max(-6, camera.x - dx / camera.scale);
      notify();
    },
    zoom(factor: number) {
      zoom = Math.min(2.4, Math.max(0.3, zoom * factor));
    },
    /** 누른 자리에서 가장 가까운 개체. */
    pick(x: number, y: number) {
      if (race || !cohort) return;
      const [wx, wy] = toWorld(camera, frame, x, y);
      let best = -1;
      let near = 0.45;
      bodies.forEach((body, i) => {
        for (let k = 0; k < body.nodes; k++) {
          const d = Math.hypot(body.x[k] - wx, body.y[k] - wy) - (i === focus() ? 0.05 : 0);
          if (d < near) {
            near = d;
            best = i;
          }
        }
      });
      this.select(best);
    },
    details(): Details | null {
      if (!cohort || race || !bodies.length || bodies.length * plan.creature.muscles.length * GENES_PER_MUSCLE !== cohort.genes.length) return null;
      const index = focus();
      const body = bodies[index];
      const size = plan.creature.muscles.length * GENES_PER_MUSCLE;
      const { genes, parents, record: now } = cohort;
      return {
        index,
        distance: body.distance,
        speed: Math.max(0, body.time ? body.distance / body.time : 0),
        energy: body.energy,
        fitness: score(body, plan.weights, plan.environment.gravity).fitness,
        parents: now.generation > 1 && parents.length > index * 2 + 1 ? [parents[index * 2], parents[index * 2 + 1]] : null,
        elite: now.generation > 1 && index < plan.settings.elites,
        muscles: plan.creature.muscles.map((_, m) => {
          const at = index * size + m * GENES_PER_MUSCLE;
          return { amplitude: amplitudeOf(genes[at]), frequency: frequencyOf(genes[at + 1]), phase: genes[at + 2], drive: body.drive[m] };
        }),
      };
    },
    /** 지금의 1등이 그 환경에서 얼마나 가는지 Worker에게 물어본다. */
    async compare(environments: Environment[]): Promise<Score[]> {
      const best = this.bestGenes();
      if (!best) return [];
      return client.trial(environments.map((environment): Trial => ({ creature: plan.creature, genes: best, environment, seconds: plan.seconds, budget: plan.budget })));
    },
    bestGenes: () => history.find(({ generation }) => generation === record.generation)?.champion ?? history[history.length - 1]?.champion ?? null,
    /** 지금 실험에서 대결에 나갈 수 있는 세대들. */
    entrants(): Entrant[] {
      const last = shown[shown.length - 1] ?? history[history.length - 1];
      if (!last) return [];
      const { creature } = plan;
      const list = history
        .filter(({ generation, champion: genes }) => genes.length && generation < last.generation && generation !== record.generation && isMilestone(generation))
        .map(({ generation, champion: genes }): Entrant => ({ key: `g${generation}`, label: `${generation}세대`, creature, genes }));
      const best = history.find(({ generation }) => generation === record.generation);
      if (best?.champion.length) list.push({ key: "best", label: `최고 (${best.generation}세대)`, creature, genes: best.champion });
      if (last !== best && last.champion.length) list.push({ key: "now", label: `지금 ${last.generation}세대`, creature, genes: last.champion });
      // 1등이 그대로 살아남은 세대끼리는 같은 유전자다. 똑같은 둘을 나란히 세우지 않는다.
      return list.filter(({ genes }, i) => !list.some((other, k) => k > i && other.genes.every((value, g) => value === genes[g])));
    },
    startRace(entrants: Entrant[], environment: Environment) {
      stopTraining();
      race = createRace(entrants, environment, ({ creature, genes }) => hueOf(creature.hue, genes, 0, genes.length));
      paused = false;
      owed = 0;
      confetti = [];
      camera.x = 0;
      camera.y = 0;
      notify();
    },
    leaveRace() {
      race = null;
      camera.x = startX();
      confetti = [];
      following = true;
      notify();
    },
    startChallenge(id: ChallengeId, level: number, creature: Creature) {
      const setup = challengeSetup(id, level, creature);
      challenge = { id, level, stage: setup.stage, best: 0, result: null };
      open(makePlan(setup.creature, { environment: setup.stage.environment, budget: setup.stage.budget, seed: Math.floor(Math.random() * 1e9), settings: plan?.settings }));
    },
    retryChallenge() {
      if (challenge) this.startChallenge(challenge.id, challenge.level, plan.creature);
    },
    leaveChallenge() {
      const { creature, settings } = plan;
      challenge = null;
      open(makePlan(creature, { settings, seed: Math.floor(Math.random() * 1e9) }));
    },
    experiment: (name: string): Experiment | null => (cohort ? pack(name, plan, (next ?? cohort).checkpoint, history) : null),
    mutationNow: () => adapt(plan.settings, cohort?.checkpoint.stalled ?? 0),
    capture(width: number, height: number) {
      const out = document.createElement("canvas");
      out.width = width;
      out.height = height;
      const shot: Frame = { width, height, ratio: 1, originX: width / 2, originY: height * 0.7 };
      const scale = race ? camera.scale : Math.min(width / 5.2, (height * 0.5) / 1.4);
      const body = bodies[focus()];
      const x = race ? camera.x : body ? Math.max(1.6, body.centerX + 0.4) : camera.x;
      draw(out.getContext("2d")!, shot, { x, y: race ? 0 : terrain.height(x), scale }, 0);
      return out;
    },
    dispose() {
      halt();
      shown = [];
      client.dispose();
      bodies = [];
      history = [];
      cohort = next = null;
    },
  };
}
export type Session = ReturnType<typeof createSession>;
