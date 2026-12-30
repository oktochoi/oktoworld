import type { Kind } from "./attacks.ts";

export type BossId = "scanner" | "hunter" | "prism" | "echo" | "overseer";
export interface BossSpec {
  id: BossId;
  name: string;
  line: string;
  hp: number;
  /** 차례로 쏘는 묶음. 분노하면 rage의 묶음을 쓴다. */
  calm: readonly (readonly Kind[])[];
  rage: readonly (readonly Kind[])[];
  /** 앞 공격이 터지고 다음 공격이 나타날 때까지(초). 음수면 겹친다. */
  beat: number;
  color: string;
  /** 가짜 경고를 섞는 비율. */
  fakes?: number;
  /** 핵을 열기 전에 풀어야 하는 보호막. */
  ward?: boolean;
}
export const BOSSES: readonly BossSpec[] = [
  { id: "scanner", name: "SCANNER", line: "훑어보는 눈", hp: 3, color: "#36D8FF", beat: 0.25, calm: [["sweep", "barrier", "sweep"], ["barrier", "sweep", "lock"]], rage: [["sweep", "lock", "barrier", "sweep"]] },
  { id: "hunter", name: "HUNTER", line: "쫓아오는 눈", hp: 4, color: "#FF2548", beat: 0, calm: [["lock", "lock", "diagonal"], ["diagonal", "lock", "lock"]], rage: [["lock", "lock", "diagonal", "lock"]] },
  { id: "prism", name: "PRISM", line: "갈라지는 빛", hp: 4, color: "#B271FF", beat: 0.1, calm: [["rotate", "cross", "zone"], ["zone", "rotate"], ["cross", "zone", "gate"]], rage: [["rotate", "zone", "cross", "gate"]] },
  { id: "echo", name: "ECHO", line: "기억하는 거울", hp: 5, color: "#7CFFB2", beat: -0.1, fakes: 0.35, calm: [["echo", "echo", "sweep"], ["sweep", "echo", "echo"]], rage: [["echo", "sweep", "echo", "echo"]] },
  { id: "overseer", name: "OVERSEER", line: "모든 것을 보는 자", hp: 7, color: "#FFB020", beat: -0.15, ward: true, calm: [["sweep", "lock", "cross"], ["rotate", "echo", "barrier"], ["gate", "diagonal", "lock"]], rage: [["lock", "echo", "sweep", "barrier"], ["zone", "rotate", "lock", "cross"]] },
];
export const bossOf = (id: BossId) => BOSSES.find((b) => b.id === id)!;

export interface Room {
  name: string;
  kinds: readonly Kind[];
  count: number;
  boss?: BossId;
}
/** 요원 임무. 열 구역 뒤로는 더 깊은 구역이 끝없이 이어진다. */
export const ROOMS: readonly Room[] = [
  { name: "로비 복도", kinds: ["sweep", "barrier"], count: 7 },
  { name: "검색대", kinds: ["sweep", "gate", "barrier"], count: 8 },
  { name: "서버실", kinds: ["lock", "diagonal", "sweep"], count: 9 },
  { name: "환기 통로", kinds: ["over", "barrier", "cross"], count: 9 },
  { name: "감시 센터", kinds: ["lock", "sweep"], count: 5, boss: "scanner" },
  { name: "거울의 방", kinds: ["echo", "zone", "cross"], count: 10 },
  { name: "자물쇠 회랑", kinds: ["hands", "gate", "lock"], count: 10 },
  { name: "회전 금고", kinds: ["rotate", "zone", "diagonal"], count: 10 },
  { name: "사냥개 우리", kinds: ["lock", "echo", "sweep"], count: 6, boss: "hunter" },
  { name: "중앙 통제실", kinds: ["rotate", "lock", "cross", "gate"], count: 8, boss: "overseer" },
];
export function roomAt(index: number): Room {
  if (index < ROOMS.length) return ROOMS[index];
  const deep = index - ROOMS.length;
  const bosses: BossId[] = ["prism", "echo", "hunter", "scanner", "overseer"];
  return { name: `심층 ${deep + 1}구역`, kinds: ["sweep", "over", "barrier", "diagonal", "cross", "rotate", "lock", "echo", "gate", "zone", "hands"], count: 10 + Math.min(10, deep), boss: deep % 2 ? bosses[((deep - 1) / 2) % 5] : undefined };
}
