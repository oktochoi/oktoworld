/** NEMESIS의 공격 열다섯 가지. 모두 준비, 경고, 실행, 회복을 차례로 거친다. */
export interface Attack {
  id: string;
  name: string;
  from: number;
  /** 초 단위. 준비 동안 핵이 차오르고, 경고 동안 위험한 자리가 바닥에 보인다. */
  phases: readonly [ready: number, warn: number, run: number, recover: number];
  cooldown: number;
  /** 같은 단위의 피해. 스테이지 배율은 따로 곱한다. */
  damage: number;
  speed: number;
  /** 겨누는 공격이면 조준법을 하나 골라 쓴다. */
  aimed: boolean;
  about: string;
}
export const ATTACKS = [
  { id: "straight", name: "직선 탄환", from: 1, phases: [0.25, 0.2, 0.5, 0.25], cooldown: 0.4, damage: 9, speed: 340, aimed: true, about: "겨눈 곳으로 잇달아 쏜다" },
  { id: "fan", name: "부채꼴 탄환", from: 1, phases: [0.3, 0.3, 0.3, 0.35], cooldown: 2, damage: 9, speed: 290, aimed: true, about: "겨눈 곳을 가운데 두고 펼쳐 쏜다" },
  { id: "ring", name: "원형 탄막", from: 2, phases: [0.4, 0.35, 0.7, 0.4], cooldown: 4, damage: 9, speed: 215, aimed: false, about: "사방으로 퍼진다. 다음 고리는 틈이 어긋난다" },
  { id: "spiral", name: "나선형 탄막", from: 6, phases: [0.4, 0.35, 2, 0.5], cooldown: 7, damage: 8, speed: 205, aimed: false, about: "팔이 돌며 소용돌이를 그린다" },
  { id: "snipe", name: "예측 사격", from: 3, phases: [0.3, 0.5, 0.25, 0.4], cooldown: 3, damage: 19, speed: 720, aimed: true, about: "갈 자리를 십자로 찍고 빠른 탄환을 쏜다" },
  { id: "missile", name: "유도 미사일", from: 5, phases: [0.35, 0.3, 0.6, 0.4], cooldown: 6, damage: 12, speed: 250, aimed: false, about: "따라온다. 쏘아서 떨어뜨릴 수 있다" },
  { id: "beam", name: "충전 레이저", from: 8, phases: [0.3, 0.75, 0.3, 0.5], cooldown: 5, damage: 22, speed: 4000, aimed: true, about: "가는 선이 보인 뒤 그 자리를 태운다" },
  { id: "sweep", name: "회전 레이저", from: 10, phases: [0.4, 0.9, 2.8, 0.6], cooldown: 10, damage: 15, speed: 0, aimed: false, about: "광선이 천천히 돈다. 같은 쪽으로 돌면 산다" },
  { id: "charge", name: "돌진", from: 4, phases: [0.25, 0.55, 0.45, 0.5], cooldown: 5, damage: 20, speed: 1100, aimed: true, about: "벽이나 기둥에 부딪히면 잠시 멎는다" },
  { id: "mine", name: "지뢰", from: 4, phases: [0.25, 0.2, 0.3, 0.3], cooldown: 7, damage: 18, speed: 0, aimed: false, about: "자주 지나는 자리에 묻는다. 가까이 가면 터진다" },
  { id: "blast", name: "범위 폭발", from: 3, phases: [0.3, 0.95, 0.15, 0.4], cooldown: 5, damage: 18, speed: 0, aimed: true, about: "바닥에 원이 그려진 뒤 터진다" },
  { id: "bolt", name: "연쇄 번개", from: 13, phases: [0.3, 0.7, 0.18, 0.45], cooldown: 6, damage: 17, speed: 2600, aimed: true, about: "꺾인 길이 먼저 보이고 번개가 따라간다" },
  { id: "bounce", name: "반사 탄환", from: 11, phases: [0.3, 0.35, 0.4, 0.4], cooldown: 6, damage: 10, speed: 330, aimed: true, about: "벽에 두 번 튕긴다" },
  { id: "well", name: "중력장", from: 16, phases: [0.35, 0.8, 3, 0.4], cooldown: 12, damage: 12, speed: 0, aimed: true, about: "끌어당긴다. 걸어서 벗어날 수 있는 세기다" },
  { id: "drone", name: "추적 드론", from: 2, phases: [0.4, 0.3, 0.2, 0.4], cooldown: 13, damage: 7, speed: 230, aimed: false, about: "작은 드론을 부른다. 부수면 체력이 나온다" },
] as const satisfies readonly Attack[];
export type AttackId = (typeof ATTACKS)[number]["id"];
export const attackIndex = (id: AttackId) => ATTACKS.findIndex((a) => a.id === id);

/** 겨누는 방법 네 가지. 이 가운데 무엇이 잘 맞는지도 배운다. */
export const AIMS = [
  { id: "direct", name: "보이는 자리" },
  { id: "linear", name: "가던 대로 갈 자리" },
  { id: "markov", name: "버릇대로 갈 자리" },
  { id: "dodge", name: "피할 쪽" },
] as const;
export type AimId = (typeof AIMS)[number]["id"];
