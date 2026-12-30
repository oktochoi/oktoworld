import type { Merge } from "../../../engines/gravity/collisions.ts";
import { circularSpeed, orbitAround } from "../../../engines/gravity/diagnostics.ts";
import { AU, YEAR } from "../../../engines/gravity/units.ts";
import type { BodyInput, BodyKind, World } from "../../../engines/gravity/world.ts";
import { makeBody } from "./bodies.ts";
import type { View } from "./presets.ts";

export type ChallengeId = "moon" | "family" | "binary" | "slingshot" | "gates" | "survive";

export interface Gate {
  x: number;
  y: number;
  radius: number;
  passed: boolean;
}

/** 한 단계의 문제. 시작 모습과 할 수 있는 일을 정한다. */
export interface Stage {
  goal: string;
  hint: string;
  bodies: BodyInput[];
  view: View;
  kinds: BodyKind[];
  /** 만들 수 있는 수. */
  shots: number;
  /** 던질 수 있는 가장 빠른 속력. */
  maxSpeed: number;
  /** 이 원 안에서만 던진다. */
  zone?: { x: number; y: number; radius: number };
  gates?: Gate[];
  /** 만들 천체의 값. 비우면 자유롭게 정한다. */
  fixed?: { mass: number; radius: number };
}

export interface Progress {
  /** 0~1. */
  value: number;
  text: string;
  result?: "won" | "lost";
  reason?: string;
}

/** 진행을 지켜보는 동안 기억하는 값. */
export interface Memory {
  since: number;
  turned: number;
  angle: number | null;
  near: number;
  far: number;
  merges: Merge[];
  gates: Gate[];
  launchSpeed: number;
}
export const freshMemory = (stage: Stage): Memory => ({
  since: 0,
  turned: 0,
  angle: null,
  near: Infinity,
  far: 0,
  merges: [],
  gates: (stage.gates ?? []).map((gate) => ({ ...gate })),
  launchSpeed: 0,
});

export interface Challenge {
  id: ChallengeId;
  label: string;
  /** 단계는 끝이 없다. 1부터 시작한다. */
  stage(level: number, random: () => number): Stage;
  /** 물리 한 단계마다 불린다. mine은 이번에 던진 천체의 id다. */
  watch(world: World, mine: number[], memory: Memory, stage: Stage, level: number): Progress;
}

const lost = (reason: string): Progress => ({ value: 0, text: reason, result: "lost", reason });
const won = (text: string): Progress => ({ value: 1, text, result: "won" });
const years = (seconds: number) => `${(seconds / YEAR).toFixed(1)}년`;

/** i가 host 둘레를 돈 각도를 쌓는다. 거꾸로 돌아도 센다. */
function addTurn(world: World, i: number, host: number, memory: Memory) {
  const dx = world.x[i] - world.x[host];
  const dy = world.y[i] - world.y[host];
  const angle = Math.atan2(dy, dx);
  if (memory.angle !== null) {
    let step = angle - memory.angle;
    if (step > Math.PI) step -= 2 * Math.PI;
    if (step < -Math.PI) step += 2 * Math.PI;
    memory.turned += step;
  }
  memory.angle = angle;
  const distance = Math.hypot(dx, dy);
  memory.near = Math.min(memory.near, distance);
  memory.far = Math.max(memory.far, distance);
  return distance;
}

const moonTurns = (level: number) => 1 + Math.min(4, level);
const moonLimit = (level: number) => Math.max(1.25, 4 - level * 0.45);
const familySize = (level: number) => Math.min(8, 2 + level);
const familyYears = (level: number) => 3 + level;
const binaryLimit = (level: number) => Math.max(1.3, 5 - level * 0.6);
const slingGain = (level: number) => Math.min(2.15, 1.35 + level * 0.12);
const surviveYears = (level: number) => 2 + level * 1.5;

export const CHALLENGES: readonly Challenge[] = [
  {
    id: "moon",
    label: "위성 띄우기",
    stage: (level) => ({
      goal: `행성을 ${moonTurns(level)}바퀴 도는 위성을 만드세요. 가장 멀 때가 가까울 때의 ${moonLimit(level).toFixed(1)}배를 넘으면 안 돼요.`,
      hint: "행성을 향하지 말고 옆으로 던져 보세요. 점선이 닫힌 고리가 되면 성공이에요.",
      bodies: [makeBody({ kind: "earth", name: "행성", mass: 40, radius: 9, x: 0, y: 0, hue: 0.3, seed: 0.62 })],
      view: { x: 0, y: 0, span: 190 },
      kinds: ["rocky", "ice"],
      shots: 1,
      maxSpeed: 60,
      fixed: { mass: 0.3, radius: 2.4 },
    }),
    watch(world, mine, memory, _stage, level) {
      if (memory.merges.length) return lost("행성에 떨어졌어요.");
      const i = world.indexOf(mine[0]);
      const distance = addTurn(world, i, 0, memory);
      if (distance > 420) return lost("너무 빨라서 멀리 달아났어요.");
      if (memory.far / memory.near > moonLimit(level)) {
        // 한 바퀴를 다 돌기 전에도 궤도의 모양은 이미 정해져 있다.
        return lost(`궤도가 너무 찌그러졌어요. 가장 멀 때가 가까울 때의 ${(memory.far / memory.near).toFixed(1)}배예요.`);
      }
      const turns = Math.abs(memory.turned) / (2 * Math.PI);
      const need = moonTurns(level);
      return turns >= need ? won("위성이 자리를 잡았어요!") : { value: turns / need, text: `${turns.toFixed(1)} / ${need}바퀴` };
    },
  },
  {
    id: "family",
    label: "행성 가족",
    stage: (level) => ({
      goal: `별 둘레에 행성 ${familySize(level)}개를 놓고, 마지막 행성 뒤로 ${familyYears(level)}년 동안 모두 지키세요.`,
      hint: "안쪽 행성일수록 빨리 돌아야 해요. 서로 너무 가까이 놓지 마세요.",
      bodies: [makeBody({ kind: "star", name: "별", x: 0, y: 0, seed: 0.3, hue: 0.1 })],
      view: { x: 0, y: 0, span: 460 },
      kinds: ["earth", "rocky", "ice", "gas"],
      shots: familySize(level),
      maxSpeed: 160,
    }),
    watch(world, mine, memory, stage, level) {
      if (memory.merges.length) return lost("행성을 하나 잃었어요.");
      for (const id of mine) {
        const i = world.indexOf(id);
        const orbit = orbitAround(world, i, 0);
        if (orbit.semiMajor === null && orbit.distance > 260) return lost("행성 하나가 별을 떠났어요.");
      }
      const need = familyYears(level) * YEAR;
      if (mine.length < stage.shots) {
        memory.since = world.time;
        return { value: 0, text: `행성 ${mine.length} / ${stage.shots}` };
      }
      const held = world.time - memory.since;
      return held >= need ? won("행성 가족이 살아남았어요!") : { value: held / need, text: `${years(held)} / ${familyYears(level)}년` };
    },
  },
  {
    id: "binary",
    label: "쌍성 만들기",
    stage: (level) => ({
      goal: `별 두 개를 던져 서로 두 바퀴 돌게 하세요. 가장 멀 때가 가까울 때의 ${binaryLimit(level).toFixed(1)}배를 넘으면 안 돼요.`,
      hint: "첫 별은 가만히 놓고, 둘째 별을 옆으로 던져 보세요. 둘이 함께 흘러가도 괜찮아요.",
      bodies: [],
      view: { x: 0, y: 0, span: 420 },
      kinds: ["star", "dwarf"],
      shots: 2,
      maxSpeed: 140,
    }),
    watch(world, mine, memory, _stage, level) {
      if (memory.merges.length) return lost("두 별이 부딪혔어요.");
      if (mine.length < 2) return { value: 0, text: `별 ${mine.length} / 2` };
      const a = world.indexOf(mine[0]);
      const b = world.indexOf(mine[1]);
      const distance = addTurn(world, b, a, memory);
      if (distance > 900) return lost("두 별이 헤어졌어요.");
      if (memory.far / memory.near > binaryLimit(level)) return lost("궤도가 너무 찌그러졌어요.");
      const turns = Math.abs(memory.turned) / (2 * Math.PI);
      return turns >= 2 ? won("새 쌍성이 태어났어요!") : { value: turns / 2, text: `${turns.toFixed(1)} / 2바퀴` };
    },
  },
  {
    id: "slingshot",
    label: "중력 새총",
    stage: (level) => ({
      goal: `달려오는 거인을 스쳐 지나가며 던진 속력의 ${slingGain(level).toFixed(2)}배로 빨라지세요.`,
      hint: "거인의 뒤쪽을 감아 돌면 거인의 움직임을 나눠 받아요. 부딪히지 않을 만큼 가까이 지나가세요.",
      bodies: [
        makeBody({ kind: "dwarf", name: "달려오는 거인", mass: 420, radius: 12, x: 250, y: 0, vx: -42, vy: 0, seed: 0.4, hue: 0.6 }),
      ],
      view: { x: 30, y: 0, span: 420 },
      kinds: ["rocky"],
      shots: 1,
      maxSpeed: 60,
      zone: { x: -150, y: 0, radius: 60 },
      fixed: { mass: 0.01, radius: 2.2 },
    }),
    watch(world, mine, memory, _stage, level) {
      if (memory.merges.length) return lost("거인에게 삼켜졌어요.");
      const i = world.indexOf(mine[0]);
      const speed = Math.hypot(world.vx[i], world.vy[i]);
      const distance = Math.hypot(world.x[i] - world.x[0], world.y[i] - world.y[0]);
      memory.near = Math.min(memory.near, distance);
      // 너무 천천히 던지면 배수를 쉽게 얻으므로 기준 속력의 바닥을 둔다.
      const base = Math.max(30, memory.launchSpeed);
      const gain = speed / base;
      const need = slingGain(level);
      if (distance > 330 && memory.near < 200) {
        return gain >= need
          ? won(`${gain.toFixed(2)}배로 튕겨 나갔어요!`)
          : lost(`${gain.toFixed(2)}배에 그쳤어요.`);
      }
      if (world.time > YEAR * 4) return lost("거인을 지나치지 못했어요.");
      return { value: Math.min(1, gain / need), text: `지금 ${gain.toFixed(2)}배` };
    },
  },
  {
    id: "gates",
    label: "고리 통과",
    stage: (level, random) => {
      // 실제로 던져 본 길 위에 고리를 놓으므로 반드시 지나갈 수 있는 문제만 나온다.
      const star = makeBody({ kind: "star", name: "별", mass: 900, x: 0, y: 0, seed: random(), hue: random() * 2 - 1 });
      const start = { x: -170, y: -40 };
      const count = 1 + Math.min(4, level);
      const aim = -0.95 + random() * 0.6;
      const speed = 46 + random() * 22;
      const path = flight(star, start, aim, speed);
      const radius = Math.max(8, 19 - level * 1.4);
      const gates = Array.from({ length: count }, (_, k) => {
        const at = path[Math.floor(path.length * ((k + 1) / (count + 0.15)) * 0.86)];
        return { ...at, radius, passed: false };
      });
      return {
        goal: `한 번 던져서 고리 ${count}개를 모두 지나가세요.`,
        hint: "점선이 별을 감아 도는 모습을 보면서 세기와 방향을 조금씩 바꿔 보세요.",
        bodies: [star],
        view: { x: 0, y: 0, span: 430 },
        kinds: ["rocky", "ice"],
        shots: 1,
        maxSpeed: 90,
        zone: { ...start, radius: 26 },
        gates,
        fixed: { mass: 0.01, radius: 2.4 },
      };
    },
    watch(world, mine, memory) {
      const passed = () => memory.gates.filter((gate) => gate.passed).length;
      const total = memory.gates.length;
      if (memory.merges.length) return lost(`별에 떨어졌어요. 고리 ${passed()} / ${total}`);
      const i = world.indexOf(mine[0]);
      for (const gate of memory.gates) {
        if (Math.hypot(world.x[i] - gate.x, world.y[i] - gate.y) < gate.radius) gate.passed = true;
      }
      if (passed() === total) return won("고리를 모두 지났어요!");
      if (Math.hypot(world.x[i], world.y[i]) > 700 || world.time > YEAR * 5) {
        return lost(`고리 ${passed()} / ${total}에서 멈췄어요.`);
      }
      return { value: passed() / total, text: `고리 ${passed()} / ${total}` };
    },
  },
  {
    id: "survive",
    label: "두 별 사이에서",
    stage: (level, random) => {
      const [m1, m2] = [900, 380 + Math.min(420, level * 60)];
      const gap = Math.min(150, 84 + level * 7);
      const speed = circularSpeed(m1, gap, m2);
      const total = m1 + m2;
      return {
        goal: `쌍성 둘레에 행성을 던져 ${surviveYears(level).toFixed(1)}년 동안 살아남으세요.`,
        hint: "두 별에서 충분히 멀리 떨어져 크게 돌거나, 한쪽 별에 바짝 붙어 도는 길이 있어요.",
        bodies: [
          makeBody({ kind: "star", name: "큰 별", mass: m1, x: (-gap * m2) / total, y: 0, vy: (-speed * m2) / total, seed: random(), hue: 0.6 }),
          makeBody({ kind: "dwarf", name: "작은 별", mass: m2, radius: 13, x: (gap * m1) / total, y: 0, vy: (speed * m1) / total, seed: random() }),
        ],
        view: { x: 0, y: 0, span: 520 },
        kinds: ["earth", "rocky", "ice"],
        shots: 1,
        maxSpeed: 150,
        fixed: { mass: 0.05, radius: 4 },
      };
    },
    watch(world, mine, memory, _stage, level) {
      if (memory.merges.length) return lost(`${years(world.time - memory.since)} 만에 별에 삼켜졌어요.`);
      if (!memory.since) memory.since = world.time;
      const i = world.indexOf(mine[0]);
      const held = world.time - memory.since;
      if (Math.hypot(world.x[i], world.y[i]) > AU * 7) return lost(`${years(held)} 만에 튕겨 나갔어요.`);
      const need = surviveYears(level) * YEAR;
      return held >= need ? won("끝까지 살아남았어요!") : { value: held / need, text: `${years(held)} / ${surviveYears(level).toFixed(1)}년` };
    },
  },
];

export const findChallenge = (id: ChallengeId) => CHALLENGES.find((challenge) => challenge.id === id)!;

/** 움직이지 않는 별 하나만 있을 때의 길. 고리를 놓을 자리를 정한다. */
function flight(star: BodyInput, start: { x: number; y: number }, aim: number, speed: number) {
  let { x, y } = start;
  let vx = Math.cos(aim) * speed;
  let vy = Math.sin(aim) * speed;
  const dt = 1 / 240;
  const points: { x: number; y: number }[] = [];
  const pull = () => {
    const d = Math.hypot(x, y);
    const v = circularSpeed(star.mass, d);
    return (v * v) / (d * d);
  };
  for (let i = 0; i < 240 * 9; i++) {
    let a = pull();
    vx -= (a * x * dt) / 2;
    vy -= (a * y * dt) / 2;
    x += vx * dt;
    y += vy * dt;
    a = pull();
    vx -= (a * x * dt) / 2;
    vy -= (a * y * dt) / 2;
    const d = Math.hypot(x, y);
    if (d < star.radius * 1.5 || d > 215) break;
    points.push({ x, y });
  }
  return points;
}
