import { circularSpeed } from "../../../engines/gravity/diagnostics.ts";
import { AU, G } from "../../../engines/gravity/units.ts";
import { World, type BodyInput, type BodyKind } from "../../../engines/gravity/world.ts";
import { makeBody } from "./bodies.ts";

export type PresetId =
  | "solar"
  | "earth-moon"
  | "binary"
  | "three-body"
  | "belt"
  | "black-hole"
  | "random"
  | "empty";

export interface View {
  x: number;
  y: number;
  /** 화면의 짧은 쪽에 담을 폭. */
  span: number;
}

export interface Preset {
  id: PresetId;
  label: string;
  note: string;
  view: View;
  build(random: () => number): BodyInput[];
}

/** 중심 천체를 원으로 도는 자리. turn은 0~1로 한 바퀴다. */
function orbit(
  host: Pick<BodyInput, "x" | "y" | "vx" | "vy" | "mass">,
  distance: number,
  turn: number,
  body: Partial<BodyInput> & { kind: BodyKind },
): BodyInput {
  const angle = turn * 2 * Math.PI;
  const placed = makeBody({
    ...body,
    x: host.x + Math.cos(angle) * distance,
    y: host.y + Math.sin(angle) * distance,
  });
  const speed = circularSpeed(host.mass, distance, placed.mass);
  placed.vx = (host.vx ?? 0) - Math.sin(angle) * speed;
  placed.vy = (host.vy ?? 0) + Math.cos(angle) * speed;
  return placed;
}

/** 전체가 한쪽으로 흘러가지 않게 운동량의 합을 0으로 맞춘다. */
function still(bodies: BodyInput[]) {
  let mass = 0;
  let px = 0;
  let py = 0;
  for (const body of bodies) {
    mass += body.mass;
    px += body.mass * (body.vx ?? 0);
    py += body.mass * (body.vy ?? 0);
  }
  for (const body of bodies) {
    body.vx = (body.vx ?? 0) - px / mass;
    body.vy = (body.vy ?? 0) - py / mass;
  }
  return bodies;
}

/** 서로 닿지 않는 자리에 소행성을 뿌린다. */
function debris(
  host: BodyInput,
  count: number,
  [inner, outer]: [number, number],
  random: () => number,
  weight = 1,
) {
  const placed: BodyInput[] = [];
  for (let tries = 0; placed.length < count && tries < count * 20; tries++) {
    // 넓이가 고르게 퍼지도록 반지름의 제곱을 뽑는다.
    const distance = Math.sqrt(inner ** 2 + random() * (outer ** 2 - inner ** 2));
    const rock = orbit(host, distance, random(), {
      kind: "asteroid",
      mass: (0.0008 + random() ** 3 * 0.012) * weight,
      seed: random(),
      hue: random() * 2 - 1,
      spin: (random() - 0.5) * 4,
      angle: random() * 6,
    });
    const clear = placed.every(
      ({ x, y, radius }) => (x - rock.x) ** 2 + (y - rock.y) ** 2 > (radius + rock.radius + 0.6) ** 2,
    );
    if (clear) placed.push(rock);
  }
  return placed;
}

const SUN = (name = "태양", mass = 1000) =>
  makeBody({ kind: "star", name, mass, x: 0, y: 0, seed: 0.31 });

export const PRESETS: readonly Preset[] = [
  {
    id: "solar",
    label: "태양계",
    note: "지구의 궤도와 1년은 실제 관계를 지켰어요. 바깥 행성은 가까이 당겨 놓았고, 행성은 잘 보이게 실제보다 훨씬 크게 그렸어요.",
    view: { x: 0, y: 0, span: 420 },
    build: () => {
      const sun = SUN();
      const list: [string, number, number, Partial<BodyInput> & { kind: BodyKind }][] = [
        ["수성", 46, 0.12, { kind: "rocky", mass: 0.02, radius: 2.2, hue: 0.8, seed: 0.12, spin: 0.08 }],
        ["금성", 70, 0.55, { kind: "rocky", mass: 0.08, radius: 3.7, hue: -0.35, seed: 0.77, spin: -0.06 }],
        ["지구", AU, 0.86, { kind: "earth", mass: 0.1, radius: 4, hue: 0.25, seed: 0.42 }],
        ["화성", 130, 0.3, { kind: "rocky", mass: 0.03, radius: 2.8, hue: -1, seed: 0.55, spin: 0.68 }],
        ["목성", 195, 0.67, { kind: "gas", mass: 0.95, radius: 12.5, hue: -0.55, seed: 0.23, spin: 1.5 }],
        ["토성", 278, 0.04, { kind: "gas", mass: 0.28, radius: 10.5, hue: -0.2, seed: 0.64, spin: 1.4, ring: true }],
        ["천왕성", 362, 0.42, { kind: "gas", mass: 0.1, radius: 7, hue: 0.75, seed: 0.9, spin: -0.9 }],
        ["해왕성", 436, 0.79, { kind: "gas", mass: 0.1, radius: 6.8, hue: 1, seed: 0.35, spin: 1 }],
      ];
      return still([sun, ...list.map(([name, r, turn, body]) => orbit(sun, r, turn, { name, ...body }))]);
    },
  },
  {
    id: "earth-moon",
    label: "지구와 달",
    note: "두 천체의 크기 비율은 실제와 같아요. 거리는 실제로 지구 서른 개가 들어갈 만큼 멀지만 여기서는 다섯 개쯤으로 줄였어요.",
    view: { x: 0, y: 0, span: 118 },
    build: () => {
      const earth = makeBody({ kind: "earth", name: "지구", mass: 40, radius: 9, x: 0, y: 0, hue: 0.25, seed: 0.42, spin: 0.35 });
      return still([
        earth,
        orbit(earth, 46, 0.08, { kind: "rocky", name: "달", mass: 0.5, radius: 2.45, hue: 1, seed: 0.18, spin: 0.35 }),
      ]);
    },
  },
  {
    id: "binary",
    label: "쌍성",
    note: "두 별이 공통의 질량중심을 돌아요. 행성은 두 별에서 충분히 떨어져야 살아남아요.",
    view: { x: 0, y: 0, span: 470 },
    build: () => {
      const [m1, m2, gap] = [1000, 420, 84];
      const speed = circularSpeed(m1, gap, m2);
      const total = m1 + m2;
      const bright = makeBody({ kind: "star", name: "큰 별", mass: m1, x: (-gap * m2) / total, y: 0, vy: (-speed * m2) / total, hue: 0.55, seed: 0.2 });
      const dim = makeBody({ kind: "dwarf", name: "작은 별", mass: m2, x: (gap * m1) / total, y: 0, vy: (speed * m1) / total, hue: -0.1, seed: 0.7 });
      const center = { x: 0, y: 0, vx: 0, vy: 0, mass: total };
      return still([
        bright,
        dim,
        orbit(center, 262, 0.2, { kind: "earth", name: "두 해의 행성", mass: 0.6, radius: 5, hue: -0.8, seed: 0.66 }),
        orbit(center, 372, 0.62, { kind: "gas", name: "바깥 거인", mass: 5, radius: 11, hue: 0.5, seed: 0.51, ring: true }),
      ]);
    },
  },
  {
    id: "three-body",
    label: "삼체",
    note: "세 별이 8자를 그리며 서로를 쫓아요. 아슬아슬하게 맞아떨어진 궤도라서 무거운 것을 하나만 던져도 무너져요.",
    view: { x: 0, y: 0, span: 290 },
    build: () => {
      // 무어가 찾고 셍시네와 몽고메리가 증명한 8자 해. G = m = 1일 때의 값을 게임 단위로 늘린다.
      const [length, mass] = [92, 700];
      const speed = Math.sqrt((G * mass) / length);
      const [px, py] = [0.97000436 * length, -0.24308753 * length];
      const [vx, vy] = [-0.93240737 * speed, -0.86473146 * speed];
      const star = (name: string, x: number, y: number, u: number, v: number, hue: number, seed: number) =>
        makeBody({ kind: "star", name, mass, radius: 11, x, y, vx: u, vy: v, hue, seed });
      return [
        star("첫째 별", px, py, -vx / 2, -vy / 2, -0.9, 0.15),
        star("둘째 별", -px, -py, -vx / 2, -vy / 2, 0.1, 0.48),
        star("셋째 별", 0, 0, vx, vy, 1, 0.83),
      ];
    },
  },
  {
    id: "belt",
    label: "소행성대",
    note: "소행성 320개가 저마다 별과 행성, 그리고 서로를 끌어당겨요.",
    view: { x: 0, y: 0, span: 470 },
    build: (random) => {
      const sun = SUN("별");
      return still([
        sun,
        orbit(sun, 88, 0.1, { kind: "ice", name: "안쪽 행성", mass: 0.5, radius: 4.2, hue: 0.1, seed: 0.4 }),
        orbit(sun, 292, 0.58, { kind: "gas", name: "문지기", mass: 9, radius: 13, hue: -0.8, seed: 0.77 }),
        ...debris(sun, 320, [136, 206], random),
      ]);
    },
  },
  {
    id: "black-hole",
    label: "블랙홀",
    note: "블랙홀도 멀리서는 같은 질량의 별과 똑같이 끌어당겨요. 빛이 휘는 모습은 근사로 그렸고, 천체의 움직임은 뉴턴의 중력으로 계산해요.",
    view: { x: 0, y: 0, span: 330 },
    build: (random) => {
      const hole = makeBody({ kind: "blackhole", name: "블랙홀", mass: 5000, x: 0, y: 0, seed: 0.5 });
      return still([
        hole,
        orbit(hole, 158, 0.13, { kind: "dwarf", name: "붙잡힌 별", mass: 110, radius: 9.5, hue: 0.4, seed: 0.3 }),
        orbit(hole, 236, 0.66, { kind: "rocky", name: "타버린 행성", mass: 0.6, radius: 4.4, hue: -0.8, seed: 0.21 }),
        orbit(hole, 292, 0.4, { kind: "ice", name: "얼어붙은 행성", mass: 0.8, radius: 5, hue: -0.6, seed: 0.62 }),
        ...debris(hole, 90, [84, 122], random, 0.15),
      ]);
    },
  },
  {
    id: "random",
    label: "무작위 우주",
    note: "고를 때마다 새로운 행성계가 태어나요.",
    view: { x: 0, y: 0, span: 480 },
    build: randomSystem,
  },
  {
    id: "empty",
    label: "빈 우주",
    note: "아무것도 없어요. 별을 하나 놓는 것부터 시작해 보세요.",
    view: { x: 0, y: 0, span: 320 },
    build: () => [],
  },
];

export const findPreset = (id: PresetId) => PRESETS.find((preset) => preset.id === id)!;

const NAMES = ["가온", "나래", "다솜", "라온", "마루", "바람", "새별", "아라", "초롱", "한울", "해솔", "이든"];

/** 별을 하나 뽑고, 이웃 궤도가 서로 흔들지 않을 만큼 띄워 행성을 놓는다. */
function randomSystem(random: () => number): BodyInput[] {
  const range = (from: number, to: number) => from + random() * (to - from);
  const names = [...NAMES].sort(() => random() - 0.5);
  const roll = random();
  const kind: BodyKind = roll < 0.6 ? "star" : roll < 0.8 ? "dwarf" : roll < 0.92 ? "neutron" : "blackhole";
  const mass = { star: range(700, 2000), dwarf: range(200, 440), neutron: range(1200, 2000), blackhole: range(2800, 5000) }[kind];
  const host = makeBody({ kind, mass, name: names.pop(), x: 0, y: 0, hue: range(-1, 1), seed: random() });

  const bodies: BodyInput[] = [host];
  let distance = Math.max(58, host.radius * (kind === "blackhole" ? 9 : 2.6)) + range(0, 16);
  const planets = 4 + Math.floor(random() * 4);
  for (let i = 0; i < planets; i++) {
    const outer = i / planets;
    const pick = random();
    const type: BodyKind =
      outer > 0.45 ? (pick < 0.6 ? "gas" : "ice") : pick < 0.45 ? "rocky" : pick < 0.85 ? "earth" : "ice";
    const heavy = mass * (type === "gas" ? range(0.0004, 0.0011) : range(0.00004, 0.0003));
    const planet = orbit(host, distance, random(), {
      kind: type,
      name: names.pop(),
      mass: heavy,
      radius: type === "gas" ? range(8, 13) : range(3, 5.4),
      hue: range(-1, 1),
      seed: random(),
      ring: type === "gas" && random() < 0.5,
    });
    bodies.push(planet);
    // 이웃과의 거리를 상호 힐 반지름의 여섯 배 넘게 둔다. 이보다 좁으면 오래 못 간다.
    const next = distance * range(1.3, 1.45);
    const hill = ((next + distance) / 2) * Math.cbrt((heavy + mass * 0.0011) / (3 * mass));
    distance = Math.max(next, distance + hill * 6);
  }
  if (random() < 0.5) {
    const edge = distance * 1.05;
    bodies.push(...debris(host, 90, [edge, edge * 1.14], random));
  }
  return still(bodies);
}

export function buildWorld(bodies: BodyInput[]) {
  const world = new World(Math.max(64, bodies.length));
  for (const body of bodies) world.add(body);
  return world;
}
