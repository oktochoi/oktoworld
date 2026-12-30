import { EARTH, type Environment } from "../../../engines/evolution/terrain.ts";

/** 고를 수 있는 환경 열 가지. */
export const ENVIRONMENTS = [
  { id: "flat", label: "평지", environment: EARTH },
  { id: "uphill", label: "오르막", environment: { ...EARTH, ground: "uphill" } },
  { id: "downhill", label: "내리막", environment: { ...EARTH, ground: "downhill" } },
  { id: "ice", label: "얼음판", environment: { ...EARTH, ground: "ice" } },
  { id: "bumpy", label: "울퉁불퉁", environment: { ...EARTH, ground: "bumpy" } },
  { id: "obstacles", label: "장애물", environment: { ...EARTH, ground: "obstacles" } },
  { id: "low", label: "낮은 중력", environment: { ...EARTH, gravity: 5 } },
  { id: "high", label: "높은 중력", environment: { ...EARTH, gravity: 16 } },
  { id: "moon", label: "달", environment: { ...EARTH, gravity: 1.62 } },
  { id: "random", label: "무작위 지형", environment: { ...EARTH, ground: "random" } },
] as const satisfies readonly { id: string; label: string; environment: Environment }[];
export type EnvironmentId = (typeof ENVIRONMENTS)[number]["id"];

/** 값이 조금 바뀌어도 어느 환경에서 나온 것인지 찾는다. */
export function environmentLabel({ ground, gravity }: Environment) {
  if (ground !== "flat") return ENVIRONMENTS.find(({ id }) => id === ground)!.label;
  return gravity < 3 ? "달" : gravity < 8 ? "낮은 중력" : gravity > 12 ? "높은 중력" : "평지";
}
export function environmentId({ ground, gravity }: Environment): EnvironmentId {
  if (ground !== "flat") return ground;
  return gravity < 3 ? "moon" : gravity < 8 ? "low" : gravity > 12 ? "high" : "flat";
}
