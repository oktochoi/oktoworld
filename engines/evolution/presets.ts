import { bone, muscle, node, type Creature } from "./creature.ts";
import { createRandom } from "../random.ts";

/** 처음부터 고를 수 있는 생명체. 걷는 법은 하나도 적혀 있지 않고 몸만 있다. */
const worm: Creature = {
  name: "지렁이",
  hue: 12,
  nodes: [0, 1, 2, 3, 4, 5].map((i) => node(i * 0.42 - 1.05, 0, { radius: 0.13, mass: 0.7 })),
  bones: [],
  muscles: [0, 1, 2, 3, 4].map((i) => muscle(i, i + 1, 700)),
};

const caterpillar: Creature = {
  name: "애벌레",
  hue: 96,
  nodes: [
    ...[0, 1, 2, 3, 4].map((i) => node(i * 0.44 - 0.88, 0, { radius: 0.09, mass: 0.6 })),
    ...[0, 1, 2, 3].map((i) => node(i * 0.44 - 0.66, 0.36, { radius: 0.12, mass: 0.6 })),
  ],
  bones: [0, 1, 2, 3].flatMap((i) => [bone(i, i + 5), bone(i + 1, i + 5)]),
  muscles: [...[0, 1, 2, 3].map((i) => muscle(i, i + 1)), ...[5, 6, 7].map((i) => muscle(i, i + 1))],
};

const quadruped: Creature = {
  name: "네발이",
  hue: 28,
  nodes: [
    node(-0.6, 0.75, { mass: 1.2, radius: 0.12 }),
    node(0.6, 0.75, { mass: 1.2, radius: 0.12 }),
    node(0, 1, { mass: 0.8, radius: 0.12 }),
    node(0, 0.62, { mass: 1, radius: 0.1 }),
    node(-0.82, 0, { friction: 1.1 }),
    node(-0.42, 0, { friction: 1.1 }),
    node(0.42, 0, { friction: 1.1 }),
    node(0.82, 0, { friction: 1.1 }),
  ],
  bones: [bone(0, 2), bone(1, 2), bone(0, 3), bone(1, 3), bone(2, 3), bone(0, 4), bone(0, 5), bone(1, 6), bone(1, 7)],
  muscles: [muscle(3, 4), muscle(3, 5), muscle(3, 6), muscle(3, 7)],
};

const spider: Creature = {
  name: "거미",
  hue: 268,
  nodes: [
    node(-0.22, 0.5, { mass: 1, radius: 0.13 }),
    node(0.22, 0.5, { mass: 1, radius: 0.13 }),
    node(0, 0.78, { mass: 0.8, radius: 0.15 }),
    node(-0.75, 0.8, { mass: 0.3, radius: 0.07 }),
    node(-1.05, 0, { mass: 0.4, friction: 1.1, radius: 0.07 }),
    node(-0.45, 0, { mass: 0.4, friction: 1.1, radius: 0.07 }),
    node(0.75, 0.8, { mass: 0.3, radius: 0.07 }),
    node(1.05, 0, { mass: 0.4, friction: 1.1, radius: 0.07 }),
    node(0.45, 0, { mass: 0.4, friction: 1.1, radius: 0.07 }),
  ],
  bones: [bone(0, 1), bone(0, 2), bone(1, 2), bone(0, 3), bone(3, 4), bone(0, 5), bone(1, 6), bone(6, 7), bone(1, 8)],
  muscles: [muscle(2, 3), muscle(0, 4), muscle(2, 5), muscle(2, 6), muscle(1, 7), muscle(2, 8)],
};

const hopper: Creature = {
  name: "콩콩이",
  hue: 330,
  nodes: [
    node(-0.02, 1.05, { mass: 1.4, radius: 0.19 }),
    node(-0.3, 0.55, { mass: 0.5, radius: 0.1 }),
    node(-0.1, 0, { mass: 0.5, friction: 1.2 }),
    node(0.38, 0, { mass: 0.4, friction: 1.2 }),
  ],
  bones: [bone(0, 1), bone(1, 2), bone(2, 3)],
  muscles: [muscle(0, 2, 1400), muscle(1, 3, 1400), muscle(0, 3, 1200)],
};

const biped: Creature = {
  name: "두발이",
  hue: 205,
  nodes: [
    node(0, 1.65, { mass: 1.4, radius: 0.18 }),
    node(-0.18, 1.1, { mass: 1, radius: 0.1 }),
    node(0.18, 1.1, { mass: 1, radius: 0.1 }),
    node(-0.32, 0.55, { mass: 0.5, radius: 0.08 }),
    node(-0.42, 0, { mass: 0.7, radius: 0.11, friction: 1.1 }),
    node(0.4, 0.55, { mass: 0.5, radius: 0.08 }),
    node(0.36, 0, { mass: 0.7, radius: 0.11, friction: 1.1 }),
  ],
  bones: [bone(0, 1), bone(0, 2), bone(1, 2), bone(1, 3), bone(3, 4), bone(2, 5), bone(5, 6)],
  muscles: [muscle(2, 3, 1200), muscle(1, 4, 1200), muscle(1, 5, 1200), muscle(2, 6, 1200), muscle(0, 3), muscle(0, 5)],
};

const RIM = [
  [1, 0], [0.7071, 0.7071], [0, 1], [-0.7071, 0.7071],
  [-1, 0], [-0.7071, -0.7071], [0, -1], [0.7071, -0.7071],
];
const wheel: Creature = {
  name: "굴렁이",
  hue: 48,
  nodes: [node(0, 0.6, { mass: 1.2, radius: 0.17 }), ...RIM.map(([x, y]) => node(x * 0.6, 0.6 + y * 0.6, { mass: 0.45, radius: 0.09 }))],
  bones: RIM.map((_, i) => bone(i + 1, ((i + 1) % 8) + 1)),
  muscles: RIM.map((_, i) => muscle(0, i + 1, 800)),
};

/** 관절을 흩뿌리고 가까운 것부터 이어 언제나 한 몸이 되게 한다. */
export function randomCreature(seed: number): Creature {
  const random = createRandom(seed);
  for (;;) {
    const count = 5 + random.int(4);
    const nodes = [node(0, 0.5, { mass: 0.8 + random() * 0.8, radius: 0.13 })];
    while (nodes.length < count) {
      const x = (random() - 0.5) * 1.8;
      const y = random() * 1.2;
      if (nodes.every((o) => (o.x - x) ** 2 + (o.y - y) ** 2 > 0.09)) nodes.push(node(x, y, { mass: 0.4 + random() * 0.7, radius: 0.08 + random() * 0.05 }));
    }
    const near = nodes.flatMap((p, a) => nodes.slice(a + 1).map((q, i) => ({ a, b: a + 1 + i, d: (p.x - q.x) ** 2 + (p.y - q.y) ** 2 }))).sort((p, q) => p.d - q.d);
    const group = nodes.map((_, i) => i);
    const links: { a: number; b: number }[] = [];
    // 먼저 가장 짧은 나무로 모두를 잇고, 모양이 버틸 만큼 짧은 연결을 더한다.
    for (const { a, b } of near) {
      if (group[a] === group[b]) continue;
      const old = group[b];
      group.forEach((g, i) => g === old && (group[i] = group[a]));
      links.push({ a, b });
    }
    for (const { a, b } of near) {
      if (links.length >= 2 * count - 3) break;
      if (!links.some((l) => l.a === a && l.b === b)) links.push({ a, b });
    }
    const creature: Creature = { name: "아무개", hue: random.int(360), nodes, bones: [], muscles: [] };
    links.forEach(({ a, b }, i) => {
      if (i % 5 < 2 || random() < 0.2) creature.muscles.push(muscle(a, b));
      else creature.bones.push(bone(a, b));
    });
    if (creature.muscles.length >= 2 && creature.muscles.length <= 10) return creature;
  }
}

export type PresetId = "worm" | "caterpillar" | "quadruped" | "spider" | "hopper" | "biped" | "wheel" | "random";
export const PRESETS: readonly { id: PresetId; note: string; creature: Creature }[] = [
  { id: "quadruped", note: "다리 넷으로 버텨서 잘 넘어지지 않아요", creature: quadruped },
  { id: "caterpillar", note: "배와 등을 번갈아 줄이며 기어가요", creature: caterpillar },
  { id: "worm", note: "뼈가 하나도 없이 근육만 있어요", creature: worm },
  { id: "spider", note: "무릎이 꺾이는 다리를 휘저어요", creature: spider },
  { id: "hopper", note: "발 하나로 균형을 잡아야 해요", creature: hopper },
  { id: "biped", note: "자주 넘어져요. 두 발로 걷기는 어려워요", creature: biped },
  { id: "wheel", note: "바퀴살을 늘였다 줄이며 굴러요", creature: wheel },
];
