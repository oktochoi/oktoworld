import { bone, muscle, node, type Creature } from "../../../engines/evolution/creature.ts";
import { PRESETS } from "../../../engines/evolution/presets.ts";
import { EARTH, type Environment } from "../../../engines/evolution/terrain.ts";

export type ChallengeId = "distance" | "joints" | "muscles" | "slope" | "energy";
export interface Stage {
  goal: string;
  /** 가야 하는 거리(m). */
  target: number;
  generations: number;
  environment: Environment;
  budget?: number;
  maxNodes?: number;
  maxMuscles?: number;
}

/** 근육 두 개, 관절 네 개. 가장 단순한 두 챌린지를 여는 몸이다. */
export const DUO: Creature = {
  name: "두근이",
  hue: 150,
  nodes: [
    node(-0.3, 0.62, { mass: 1.1, radius: 0.14 }),
    node(0.3, 0.62, { mass: 1.1, radius: 0.14 }),
    node(-0.5, 0, { friction: 1.1 }),
    node(0.5, 0, { friction: 1.1 }),
  ],
  bones: [bone(0, 1), bone(0, 2), bone(1, 3)],
  muscles: [muscle(1, 2, 1200), muscle(0, 3, 1200)],
};

const round = (value: number) => Math.round(value * 10) / 10;
/**
 * 단계는 끝이 없다. 1단계의 목표는 같은 조건에서 다섯 씨앗으로 돌려 본 거리보다 넉넉히 낮게 잡았다.
 * 뒤로 갈수록 기본 생명체로는 닿지 않아 몸이나 유전 알고리즘을 손봐야 한다.
 */
export const CHALLENGES: readonly { id: ChallengeId; label: string; note: string; stage: (level: number) => Stage }[] = [
  {
    id: "distance",
    label: "멀리 가기",
    note: "10세대 안에 목표까지 가요",
    stage: (level) => {
      const target = round(4 + (level - 1) * 1.1);
      return { goal: `10세대 안에 ${target}m를 가요`, target, generations: 10, environment: EARTH };
    },
  },
  {
    id: "joints",
    label: "관절 네 개",
    note: "작은 몸으로 멀리 가요",
    stage: (level) => {
      const target = round(3 + (level - 1) * 1.1);
      return { goal: `관절 4개짜리 몸으로 15세대 안에 ${target}m를 가요`, target, generations: 15, environment: EARTH, maxNodes: 4 };
    },
  },
  {
    id: "muscles",
    label: "근육 두 개",
    note: "힘쓸 곳이 두 군데뿐이에요",
    stage: (level) => {
      const target = round(2.5 + (level - 1) * 0.9);
      return {
        goal: `근육 2개로 울퉁불퉁한 길을 15세대 안에 ${target}m 가요`,
        target,
        generations: 15,
        environment: { ...EARTH, ground: "bumpy", seed: level },
        maxMuscles: 2,
      };
    },
  },
  {
    id: "slope",
    label: "비탈 오르기",
    note: "단계마다 더 가팔라져요",
    stage: (level) => {
      const slope = Math.min(24, 5 + (level - 1) * 2);
      const target = round(3 + Math.max(0, level - 6) * 0.5);
      return { goal: `${slope}도 비탈을 15세대 안에 ${target}m 올라가요`, target, generations: 15, environment: { ...EARTH, ground: "uphill", slope } };
    },
  },
  {
    id: "energy",
    label: "에너지 아끼기",
    note: "다 쓰면 근육이 멈춰요",
    stage: (level) => {
      const budget = Math.max(120, Math.round((500 * 0.88 ** (level - 1)) / 10) * 10);
      const target = round(2 + (level - 1) * 0.15);
      return { goal: `에너지 ${budget}J만 쓰고 15세대 안에 ${target}m를 가요`, target, generations: 15, environment: EARTH, budget };
    },
  },
];
export const findChallenge = (id: ChallengeId) => CHALLENGES.find((item) => item.id === id)!;

export const obeys = ({ nodes, muscles }: Creature, { maxNodes = Infinity, maxMuscles = Infinity }: Stage) =>
  nodes.length <= maxNodes && muscles.length <= maxMuscles;

/** 고른 생명체가 규칙에 맞지 않으면 맞는 몸으로 바꿔 시작한다. */
export function challengeSetup(id: ChallengeId, level: number, creature: Creature) {
  const stage = findChallenge(id).stage(level);
  if (obeys(creature, stage)) return { stage, creature };
  return { stage, creature: stage.maxNodes || stage.maxMuscles ? DUO : PRESETS[0].creature };
}
