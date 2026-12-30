/**
 * 생명체의 설계도. 관절(node)을 뼈(bone)와 근육(muscle)으로 잇는다.
 * 길이는 미터, 질량은 킬로그램이다. 쉬는 길이(restLength)는 그려 둔 자리의 거리다.
 */
export interface NodeSpec {
  x: number;
  y: number;
  mass: number;
  radius: number;
  /** 마찰 계수. */
  friction: number;
  /** 튀어 오르는 정도 0~1. */
  restitution: number;
}

export interface LinkSpec {
  a: number;
  b: number;
  /** 뻣뻣함(N/m). */
  stiffness: number;
}

export interface Creature {
  name: string;
  /** 몸 색 0~360. */
  hue: number;
  nodes: NodeSpec[];
  bones: LinkSpec[];
  muscles: LinkSpec[];
}

export const LIMITS = {
  nodes: 16,
  links: 36,
  muscles: 16,
  minLength: 0.12,
  maxLength: 2.5,
  /** 원점에서 떨어질 수 있는 거리. */
  reach: 3,
} as const;

export const NODE = { mass: 1, radius: 0.09, friction: 0.9, restitution: 0.1 } as const;
export const BONE_STIFFNESS = 60_000;
export const MUSCLE_STIFFNESS = 900;

export const node = (x: number, y: number, extra: Partial<NodeSpec> = {}): NodeSpec => ({ x, y, ...NODE, ...extra });
export const bone = (a: number, b: number): LinkSpec => ({ a, b, stiffness: BONE_STIFFNESS });
export const muscle = (a: number, b: number, stiffness: number = MUSCLE_STIFFNESS): LinkSpec => ({ a, b, stiffness });

export const linkLength = ({ nodes }: Creature, { a, b }: LinkSpec) => {
  const dx = nodes[b].x - nodes[a].x;
  const dy = nodes[b].y - nodes[a].y;
  return Math.sqrt(dx * dx + dy * dy);
};

export const totalMass = ({ nodes }: Creature) => nodes.reduce((sum, { mass }) => sum + mass, 0);

export type Problem =
  | { code: "few-nodes" | "no-muscle" | "too-many-nodes" | "too-many-links" | "too-many-muscles" | "too-big" }
  | { code: "loose-node"; nodes: number[] }
  | { code: "split"; nodes: number[] }
  | { code: "duplicate" | "too-short" | "too-long"; a: number; b: number }
  | { code: "wobbly" };

/** 진화를 시작할 수 없게 하는 문제와, 할 수는 있지만 알려 줄 문제(wobbly)를 찾는다. */
export function inspect(creature: Creature): Problem[] {
  const { nodes, bones, muscles } = creature;
  const problems: Problem[] = [];
  if (nodes.length < 2) problems.push({ code: "few-nodes" });
  if (nodes.length > LIMITS.nodes) problems.push({ code: "too-many-nodes" });
  if (bones.length + muscles.length > LIMITS.links) problems.push({ code: "too-many-links" });
  if (muscles.length > LIMITS.muscles) problems.push({ code: "too-many-muscles" });
  if (muscles.length === 0) problems.push({ code: "no-muscle" });
  if (nodes.some(({ x, y }) => Math.abs(x) > LIMITS.reach || Math.abs(y) > LIMITS.reach)) problems.push({ code: "too-big" });

  const seen = new Set<string>();
  const next: number[][] = nodes.map(() => []);
  for (const link of [...bones, ...muscles]) {
    const { a, b } = link;
    const key = a < b ? `${a}-${b}` : `${b}-${a}`;
    if (a === b || seen.has(key)) problems.push({ code: "duplicate", a, b });
    seen.add(key);
    next[a].push(b);
    next[b].push(a);
    const length = linkLength(creature, link);
    if (length < LIMITS.minLength) problems.push({ code: "too-short", a, b });
    if (length > LIMITS.maxLength) problems.push({ code: "too-long", a, b });
  }
  const loose = next.flatMap((links, i) => (links.length ? [] : [i]));
  if (nodes.length > 1 && loose.length) problems.push({ code: "loose-node", nodes: loose });
  if (!loose.length && nodes.length > 1) {
    const reached = new Set([0]);
    const queue = [0];
    while (queue.length) {
      for (const to of next[queue.pop()!]) {
        if (reached.has(to)) continue;
        reached.add(to);
        queue.push(to);
      }
    }
    if (reached.size < nodes.length) problems.push({ code: "split", nodes: nodes.flatMap((_, i) => (reached.has(i) ? [] : [i])) });
  }
  // 평면의 뼈대가 모양을 지키려면 막대가 적어도 2n-3개 있어야 한다(맥스웰의 셈).
  if (!problems.length && nodes.length > 3 && seen.size < 2 * nodes.length - 3) problems.push({ code: "wobbly" });
  return problems;
}

export const isPlayable = (problems: Problem[]) => problems.every(({ code }) => code === "wobbly");
