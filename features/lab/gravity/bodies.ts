import { HORIZON_PER_MASS } from "../../../engines/gravity/collisions.ts";
import type { BodyInput, BodyKind } from "../../../engines/gravity/world.ts";

export interface KindInfo {
  kind: BodyKind;
  label: string;
  /** 고를 때 보이는 한 줄. */
  note: string;
  mass: number;
  massRange: [number, number];
  /** 질량 1일 때의 반지름. 밀도를 대신한다. */
  size: number;
  spin: number;
  /** 색 조절이 무엇을 바꾸는지. */
  hueLabel: [string, string];
}

/** 만드는 순서대로 보인다. 숫자 단축키도 이 순서다. */
export const KIND_INFO: readonly KindInfo[] = [
  { kind: "earth", label: "지구형", note: "바다와 구름이 있는 행성", mass: 1, massRange: [0.1, 12], size: 3.9, spin: 0.7, hueLabel: ["사막", "바다"] },
  { kind: "rocky", label: "암석", note: "분화구가 파인 단단한 행성", mass: 0.6, massRange: [0.05, 10], size: 3.6, spin: 0.25, hueLabel: ["붉은 돌", "잿빛 돌"] },
  { kind: "ice", label: "얼음", note: "금이 간 얼음으로 덮인 행성", mass: 0.4, massRange: [0.05, 10], size: 4, spin: 0.4, hueLabel: ["푸른 얼음", "하얀 얼음"] },
  { kind: "gas", label: "가스 거인", note: "줄무늬와 소용돌이. 많이 먹이면 별이 돼요", mass: 16, massRange: [3, 79], size: 4.4, spin: 1.1, hueLabel: ["호박색", "청록색"] },
  { kind: "asteroid", label: "소행성", note: "가볍고 울퉁불퉁한 돌덩이", mass: 0.01, massRange: [0.001, 0.05], size: 5, spin: 1.6, hueLabel: ["붉은 돌", "잿빛 돌"] },
  { kind: "dwarf", label: "적색 왜성", note: "작고 어둡고 오래 사는 별", mass: 200, massRange: [80, 450], size: 1.95, spin: 0.2, hueLabel: ["짙은 빨강", "주황"] },
  { kind: "star", label: "별", note: "둘레를 밝히는 무거운 별", mass: 1000, massRange: [500, 3000], size: 2.2, spin: 0.12, hueLabel: ["주황", "푸른 흰빛"] },
  { kind: "neutron", label: "중성자별", note: "아주 작고 무거운 별의 잔해. 빛줄기가 돌아요", mass: 1400, massRange: [1100, 2199], size: 0.26, spin: 5, hueLabel: ["보라", "하늘"] },
  { kind: "blackhole", label: "블랙홀", note: "다가온 것을 모두 삼켜요", mass: 4000, massRange: [2500, 12000], size: 0, spin: 0.9, hueLabel: ["붉은 원반", "흰 원반"] },
];

const byKind = new Map(KIND_INFO.map((info) => [info.kind, info]));
export const kindInfo = (kind: BodyKind) => byKind.get(kind)!;

export const LUMINOUS: ReadonlySet<BodyKind> = new Set(["star", "dwarf", "neutron"]);

/** 종류와 질량에서 알맞은 반지름을 구한다. 블랙홀만 질량에 비례한다. */
export const defaultRadius = (kind: BodyKind, mass: number) =>
  kind === "blackhole" ? mass * HORIZON_PER_MASS : kindInfo(kind).size * Math.cbrt(mass);

/** 비워 둔 값을 종류의 기본값으로 채운다. */
export function makeBody(
  body: Partial<BodyInput> & Pick<BodyInput, "kind" | "x" | "y">,
): BodyInput {
  const info = kindInfo(body.kind);
  const mass = body.mass ?? info.mass;
  return {
    seed: 0.5,
    hue: 0,
    spin: info.spin,
    ...body,
    mass,
    radius: body.radius ?? defaultRadius(body.kind, mass),
  };
}
