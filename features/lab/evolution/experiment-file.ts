import { LIMITS, inspect, isPlayable, type Creature, type LinkSpec, type NodeSpec } from "../../../engines/evolution/creature.ts";
import type { Checkpoint, Generation, Plan } from "../../../engines/evolution/evolution.ts";
import { DEFAULTS, type Settings } from "../../../engines/evolution/ga.ts";
import { GENES_PER_MUSCLE } from "../../../engines/evolution/genome.ts";
import { GROUNDS, type Environment } from "../../../engines/evolution/terrain.ts";

export const FILE_VERSION = 1;
export const FILE_BYTES = 3_000_000;
const MAX_HISTORY = 5000;

/** 저장하고 내보내는 실험 하나. 이것만 있으면 똑같이 이어서 진화한다. */
export interface Experiment {
  app: "okto-evolution";
  version: number;
  name: string;
  plan: Plan;
  checkpoint: Checkpoint;
  /** 세대마다 남긴 기록. 1등의 유전자는 표식이 되는 세대만 담는다. */
  history: Generation[];
}
export type ReadResult = { ok: true; experiment: Experiment } | { ok: false; reason: string };

/** 대결에 부를 수 있도록 유전자를 남겨 두는 세대. */
export const isMilestone = (generation: number) => {
  const power = 10 ** Math.floor(Math.log10(generation) + 1e-9);
  return [1, 2, 5].some((k) => generation === k * power);
};

export function pack(name: string, plan: Plan, checkpoint: Checkpoint, history: Generation[]): Experiment {
  let best = 0;
  history.forEach(({ bestDistance }, i) => {
    if (bestDistance > history[best].bestDistance) best = i;
  });
  const kept = history.slice(-MAX_HISTORY);
  return {
    app: "okto-evolution",
    version: FILE_VERSION,
    name: name.slice(0, 40),
    plan,
    checkpoint,
    history: kept.map((item) => (isMilestone(item.generation) || item === history[best] || item === kept[kept.length - 1] ? item : { ...item, champion: [] })),
  };
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);
class Invalid extends Error {}
const fail = (reason: string): never => {
  throw new Invalid(reason);
};
const num = (value: unknown, low: number, high: number, what: string) =>
  typeof value === "number" && value >= low && value <= high ? value : fail(`${what} 값이 올바르지 않아요.`);
const whole = (value: unknown, low: number, high: number, what: string) => (Number.isInteger(num(value, low, high, what)) ? (value as number) : fail(`${what} 값이 올바르지 않아요.`));
const list = (value: unknown, most: number, what: string): unknown[] =>
  Array.isArray(value) && value.length <= most ? value : fail(`${what} 목록이 올바르지 않아요.`);
const pick = <T extends string>(value: unknown, options: readonly T[], what: string): T =>
  options.includes(value as T) ? (value as T) : fail(`${what} 값이 올바르지 않아요.`);
const object = (value: unknown, what: string) => (isRecord(value) ? value : fail(`${what} 내용이 없어요.`));

export function readCreature(value: unknown): Creature {
  const raw = object(value, "생명체");
  const nodes = list(raw.nodes, LIMITS.nodes, "관절").map((item): NodeSpec => {
    const n = object(item, "관절");
    return {
      x: num(n.x, -LIMITS.reach, LIMITS.reach, "관절 위치"),
      y: num(n.y, -LIMITS.reach, LIMITS.reach, "관절 위치"),
      mass: num(n.mass, 0.1, 10, "관절 질량"),
      radius: num(n.radius, 0.03, 0.4, "관절 크기"),
      friction: num(n.friction, 0, 3, "관절 마찰"),
      restitution: num(n.restitution, 0, 1, "관절 탄성"),
    };
  });
  const links = (items: unknown, most: number, what: string) =>
    list(items, most, what).map((item): LinkSpec => {
      const l = object(item, what);
      return {
        a: whole(l.a, 0, nodes.length - 1, what),
        b: whole(l.b, 0, nodes.length - 1, what),
        stiffness: num(l.stiffness, 50, 200_000, `${what} 뻣뻣함`),
      };
    });
  const creature: Creature = {
    name: typeof raw.name === "string" ? raw.name.slice(0, 20) || "이름 없음" : "이름 없음",
    hue: num(raw.hue, 0, 360, "색"),
    nodes,
    bones: links(raw.bones, LIMITS.links, "뼈"),
    muscles: links(raw.muscles, LIMITS.muscles, "근육"),
  };
  if (!isPlayable(inspect(creature))) fail("움직일 수 없는 생명체예요.");
  return creature;
}

function readEnvironment(value: unknown): Environment {
  const e = object(value, "환경");
  return {
    ground: pick(e.ground, GROUNDS, "바닥"),
    gravity: num(e.gravity, 0.5, 30, "중력"),
    slope: num(e.slope, 0, 40, "기울기"),
    friction: num(e.friction, 0, 3, "바닥 마찰"),
    seed: whole(e.seed, 0, 4294967295, "지형 씨앗"),
  };
}

export function readSettings(value: unknown): Settings {
  const s = object(value, "진화 설정");
  return {
    population: whole(s.population, 4, 400, "개체 수"),
    elites: whole(s.elites, 0, 20, "엘리트 수"),
    selection: pick(s.selection, ["tournament", "roulette", "rank"], "선택 방법"),
    tournament: whole(s.tournament ?? DEFAULTS.tournament, 1, 20, "토너먼트 크기"),
    crossover: pick(s.crossover, ["uniform", "arithmetic", "one-point"], "교배 방법"),
    mix: num(s.mix, 0, 1, "교배 확률"),
    mutation: pick(s.mutation, ["gaussian", "reset", "adaptive"], "돌연변이 방법"),
    rate: num(s.rate, 0, 1, "돌연변이 비율"),
    strength: num(s.strength, 0, 1, "돌연변이 강도"),
  };
}

const unit = (value: unknown) => num(value, 0, 1, "유전자");

/** 다른 사람이 준 파일도 열 수 있으므로 모르는 값은 하나도 그대로 믿지 않는다. */
export function readExperiment(value: unknown): ReadResult {
  try {
    const raw = object(value, "실험");
    if (raw.app !== "okto-evolution") fail("EVOLUTION에서 저장한 파일이 아니에요.");
    if (raw.version !== FILE_VERSION) fail("이 버전의 파일은 열 수 없어요.");
    const p = object(raw.plan, "계획");
    const creature = readCreature(p.creature);
    const w = object(p.weights, "가중치");
    const plan: Plan = {
      creature,
      environment: readEnvironment(p.environment),
      settings: readSettings(p.settings),
      weights: {
        distance: num(w.distance, 0, 10, "가중치"),
        energy: num(w.energy, 0, 10, "가중치"),
        stability: num(w.stability, 0, 10, "가중치"),
      },
      seconds: num(p.seconds, 2, 60, "한 세대의 시간"),
      seed: whole(p.seed, 0, 4294967295, "씨앗"),
      ...(p.budget === undefined ? {} : { budget: num(p.budget, 0, 1e6, "에너지") }),
    };
    const size = creature.muscles.length * GENES_PER_MUSCLE;
    const c = object(raw.checkpoint, "이어 할 자리");
    const genes = list(c.genes, 400 * size, "유전자").map(unit);
    if (genes.length === 0 || genes.length % size || genes.length / size < 2) fail("유전자의 수가 몸과 맞지 않아요.");
    const checkpoint: Checkpoint = {
      generation: whole(c.generation, 1, 1e7, "세대"),
      genes,
      random: whole(c.random, 0, 4294967295, "난수 상태"),
      // JSON에는 -Infinity가 없어 null로 저장된다.
      record: c.record === null ? -Infinity : num(c.record, -1e6, 1e6, "기록"),
      stalled: whole(c.stalled, 0, 1e7, "멈춘 세대"),
    };
    const history = list(raw.history, MAX_HISTORY, "기록").map((item): Generation => {
      const g = object(item, "세대 기록");
      const n = (key: string) => num(g[key], -1e6, 1e6, "세대 기록");
      const champion = list(g.champion, size, "1등의 유전자").map(unit);
      if (champion.length && champion.length !== size) fail("1등의 유전자가 몸과 맞지 않아요.");
      return {
        generation: whole(g.generation, 1, 1e7, "세대"),
        best: n("best"),
        mean: n("mean"),
        median: n("median"),
        bestDistance: n("bestDistance"),
        meanDistance: n("meanDistance"),
        medianDistance: n("medianDistance"),
        diversity: n("diversity"),
        rate: n("rate"),
        broken: n("broken"),
        champion,
      };
    });
    const name = typeof raw.name === "string" && raw.name.trim() ? raw.name.slice(0, 40) : creature.name;
    return { ok: true, experiment: { app: "okto-evolution", version: FILE_VERSION, name, plan, checkpoint, history } };
  } catch (reason) {
    return { ok: false, reason: reason instanceof Invalid ? reason.message : "파일을 읽지 못했어요." };
  }
}

export function parseExperiment(text: string): ReadResult {
  if (text.length > FILE_BYTES) return { ok: false, reason: "파일이 너무 커요." };
  try {
    return readExperiment(JSON.parse(text));
  } catch {
    return { ok: false, reason: "JSON 파일이 아니에요." };
  }
}
