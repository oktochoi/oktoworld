import { LIMITS, bone, linkLength, muscle, node, type Creature, type LinkSpec, type NodeSpec, type Problem } from "../../../engines/evolution/creature.ts";

/** 편집기의 계산. 언제나 새 설계도를 돌려주므로 실행 취소는 옛 설계도를 다시 꺼내는 일이다. */
export type LinkKind = "bone" | "muscle";
export interface LinkRef {
  kind: LinkKind;
  index: number;
}

export interface Timeline {
  past: Creature[];
  now: Creature;
  future: Creature[];
}
const DEPTH = 100;
export const begin = (now: Creature): Timeline => ({ past: [], now, future: [] });
export const commit = ({ past, now }: Timeline, next: Creature): Timeline => (next === now ? { past, now, future: [] } : { past: [...past, now].slice(-DEPTH), now: next, future: [] });
export const undo = (line: Timeline): Timeline =>
  line.past.length ? { past: line.past.slice(0, -1), now: line.past[line.past.length - 1], future: [line.now, ...line.future] } : line;
export const redo = (line: Timeline): Timeline => (line.future.length ? { past: [...line.past, line.now], now: line.future[0], future: line.future.slice(1) } : line);

export const EMPTY: Creature = { name: "내 생명체", hue: 160, nodes: [], bones: [], muscles: [] };
export const GRID = 0.1;
const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
/** 바닥이 y = 0이고 그 아래로는 놓을 수 없다. */
export const place = (x: number, y: number, snap: boolean): [number, number] => {
  const at = (value: number) => (snap ? Math.round(value / GRID) * GRID : value);
  const tidy = (value: number) => Math.round(value * 1000) / 1000;
  return [tidy(clamp(at(x), -2.5, 2.5)), tidy(clamp(at(y), 0, 2.8))];
};

export function addNode(creature: Creature, x: number, y: number): Creature {
  if (creature.nodes.length >= LIMITS.nodes) return creature;
  return { ...creature, nodes: [...creature.nodes, node(x, y)] };
}

export const linkBetween = (creature: Creature, a: number, b: number): LinkRef | null => {
  const same = (link: LinkSpec) => (link.a === a && link.b === b) || (link.a === b && link.b === a);
  const inBones = creature.bones.findIndex(same);
  if (inBones >= 0) return { kind: "bone", index: inBones };
  const inMuscles = creature.muscles.findIndex(same);
  return inMuscles >= 0 ? { kind: "muscle", index: inMuscles } : null;
};

/** 이미 이어져 있으면 뼈와 근육을 맞바꾼다. */
export function connect(creature: Creature, a: number, b: number, kind: LinkKind): Creature {
  if (a === b) return creature;
  const old = linkBetween(creature, a, b);
  if (old?.kind === kind) return creature;
  const base = old ? removeLink(creature, old) : creature;
  if (!old && base.bones.length + base.muscles.length >= LIMITS.links) return creature;
  if (kind === "muscle" && base.muscles.length >= LIMITS.muscles) return creature;
  return kind === "bone" ? { ...base, bones: [...base.bones, bone(a, b)] } : { ...base, muscles: [...base.muscles, muscle(a, b)] };
}

export function removeLink(creature: Creature, { kind, index }: LinkRef): Creature {
  const drop = (links: LinkSpec[]) => links.filter((_, i) => i !== index);
  return kind === "bone" ? { ...creature, bones: drop(creature.bones) } : { ...creature, muscles: drop(creature.muscles) };
}

export function removeNodes(creature: Creature, gone: number[]): Creature {
  if (!gone.length) return creature;
  const to = new Map<number, number>();
  creature.nodes.forEach((_, i) => {
    if (!gone.includes(i)) to.set(i, to.size);
  });
  const keep = (links: LinkSpec[]) => links.flatMap((link) => (to.has(link.a) && to.has(link.b) ? [{ ...link, a: to.get(link.a)!, b: to.get(link.b)! }] : []));
  return { ...creature, nodes: creature.nodes.filter((_, i) => to.has(i)), bones: keep(creature.bones), muscles: keep(creature.muscles) };
}

/** 고른 관절들을 함께 옮긴다. 하나라도 밖으로 나가면 모양이 찌그러지지 않게 모두 멈춘다. */
export function moveNodes(creature: Creature, which: number[], dx: number, dy: number, snap: boolean): Creature {
  if (!which.length) return creature;
  const lead = creature.nodes[which[0]];
  const [x, y] = place(lead.x + dx, lead.y + dy, snap);
  const all = which.map((i) => creature.nodes[i]);
  const mx = clamp(x - lead.x, -2.5 - Math.min(...all.map((n) => n.x)), 2.5 - Math.max(...all.map((n) => n.x)));
  const my = clamp(y - lead.y, -Math.min(...all.map((n) => n.y)), 2.8 - Math.max(...all.map((n) => n.y)));
  if (!mx && !my) return creature;
  const tidy = (value: number) => Math.round(value * 1000) / 1000;
  return { ...creature, nodes: creature.nodes.map((item, i) => (which.includes(i) ? { ...item, x: tidy(item.x + mx), y: tidy(item.y + my) } : item)) };
}

export const changeNodes = (creature: Creature, which: number[], change: Partial<NodeSpec>): Creature => ({
  ...creature,
  nodes: creature.nodes.map((item, i) => (which.includes(i) ? { ...item, ...change } : item)),
});
export const changeMuscle = (creature: Creature, index: number, stiffness: number): Creature => ({
  ...creature,
  muscles: creature.muscles.map((item, i) => (i === index ? { ...item, stiffness } : item)),
});

/**
 * 가운데 세로줄(x = 0)을 거울 삼아 복제한다. 고른 것이 있으면 그것만, 없으면 전부다.
 * 거울 위의 관절은 양쪽이 함께 쓰고, 이미 그 자리에 있는 관절은 새로 만들지 않는다.
 */
export function mirror(creature: Creature, which: number[] = []): Creature | null {
  const source = which.length ? which : creature.nodes.map((_, i) => i);
  const nodes = [...creature.nodes];
  const twin = new Map<number, number>();
  for (const i of source) {
    const from = creature.nodes[i];
    // 가운데에 거의 닿은 관절은 제 짝이 곧 자기 자신이다.
    const near = Math.abs(from.x) < 0.06 ? i : nodes.findIndex((other) => Math.abs(other.x + from.x) < 0.04 && Math.abs(other.y - from.y) < 0.04);
    if (near >= 0) twin.set(i, near);
    else {
      twin.set(i, nodes.length);
      nodes.push({ ...from, x: -from.x });
    }
  }
  if (nodes.length > LIMITS.nodes) return null;
  let next: Creature = { ...creature, nodes };
  for (const kind of ["bones", "muscles"] as const) {
    for (const link of creature[kind]) {
      // 한쪽 끝만 골랐다면 다른 끝은 그대로 이어 준다.
      if (!twin.has(link.a) && !twin.has(link.b)) continue;
      const a = twin.get(link.a) ?? link.a;
      const b = twin.get(link.b) ?? link.b;
      if (a === b || linkBetween(next, a, b)) continue;
      next = { ...next, [kind]: [...next[kind], { ...link, a, b }] };
    }
  }
  if (next.bones.length + next.muscles.length > LIMITS.links || next.muscles.length > LIMITS.muscles) return null;
  return next;
}

/** 좌표에서 가장 가까운 관절. reach보다 멀면 없다. */
export function nodeAt({ nodes }: Creature, x: number, y: number, reach: number) {
  let best = -1;
  let near = Infinity;
  nodes.forEach((item, i) => {
    const d = Math.hypot(item.x - x, item.y - y);
    if (d < Math.max(reach, item.radius) && d < near) {
      near = d;
      best = i;
    }
  });
  return best;
}
export function linkAt(creature: Creature, x: number, y: number, reach: number): LinkRef | null {
  let best: LinkRef | null = null;
  let near = reach;
  for (const kind of ["bone", "muscle"] as const) {
    creature[kind === "bone" ? "bones" : "muscles"].forEach(({ a, b }, index) => {
      const p = creature.nodes[a];
      const q = creature.nodes[b];
      const dx = q.x - p.x;
      const dy = q.y - p.y;
      const t = clamp(((x - p.x) * dx + (y - p.y) * dy) / (dx * dx + dy * dy || 1), 0, 1);
      const d = Math.hypot(p.x + dx * t - x, p.y + dy * t - y);
      if (d < near) {
        near = d;
        best = { kind, index };
      }
    });
  }
  return best;
}

export function problemText(problem: Problem, creature: Creature): string {
  switch (problem.code) {
    case "few-nodes":
      return "관절이 두 개는 있어야 해요.";
    case "no-muscle":
      return "근육이 없으면 움직이지 못해요.";
    case "too-many-nodes":
      return `관절은 ${LIMITS.nodes}개까지예요.`;
    case "too-many-links":
      return `연결은 ${LIMITS.links}개까지예요.`;
    case "too-many-muscles":
      return `근육은 ${LIMITS.muscles}개까지예요.`;
    case "too-big":
      return "몸이 너무 커요.";
    case "loose-node":
      return `이어지지 않은 관절이 ${problem.nodes.length}개 있어요.`;
    case "split":
      return "몸이 둘로 나뉘어 있어요. 이어 주세요.";
    case "duplicate":
      return "같은 관절 사이를 두 번 이었어요.";
    case "too-short":
      return `연결이 너무 짧아요(${Math.round(linkLength(creature, { a: problem.a, b: problem.b, stiffness: 0 }) * 100)}cm). ${LIMITS.minLength * 100}cm는 넘어야 해요.`;
    case "too-long":
      return `연결이 너무 길어요. ${LIMITS.maxLength}m까지예요.`;
    case "wobbly":
      return "연결이 적어 서 있지 못하고 무너질 수 있어요. 그래도 시작할 수는 있어요.";
  }
}
/** 빨갛게 표시할 관절. */
export const troubled = (problems: Problem[]) =>
  new Set(problems.flatMap((problem) => ("nodes" in problem ? problem.nodes : "a" in problem ? [problem.a, problem.b] : [])));
