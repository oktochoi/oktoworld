/** 장비. 살 때마다 화면의 모습과 할 수 있는 일이 함께 달라진다. */
export type Group = "scanner" | "belt" | "desk" | "staff" | "extra";
export const GROUP_NAME: Record<Group, string> = { scanner: "스캐너", belt: "벨트", desk: "근무 자리", staff: "직원", extra: "특수 장비" };
export type UpgradeId = "clarity" | "zoom" | "layers" | "outline" | "namer" | "speed" | "ready" | "coffee" | "tools" | "board" | "guide" | "candy" | "helper" | "dog" | "lamp" | "sorter";
export interface Upgrade {
  id: UpgradeId;
  name: string;
  group: Group;
  /** 단계마다의 값과 얻는 것. */
  costs: readonly number[];
  gains: readonly string[];
  /** 살 수 있는 직급의 차례. */
  rank: number;
}
export const UPGRADES: readonly Upgrade[] = [
  { id: "clarity", name: "선명한 화면", group: "scanner", rank: 0, costs: [90_000, 320_000, 1_200_000], gains: ["거친 점이 줄고 윤곽이 또렷해져요", "얇은 물건의 속까지 보여요", "잡음이 사라지고 가장자리가 살아나요"] },
  { id: "zoom", name: "확대 렌즈", group: "scanner", rank: 0, costs: [110_000, 420_000], gains: ["2.6배까지 확대", "4배까지 확대"] },
  { id: "outline", name: "윤곽선 강조", group: "scanner", rank: 1, costs: [180_000], gains: ["겹친 물건의 테두리를 따로 그려요"] },
  { id: "layers", name: "재질 골라 보기", group: "scanner", rank: 2, costs: [260_000], gains: ["한 가지 재질만 남기고 흐리게 해요"] },
  { id: "namer", name: "이름 분석기", group: "scanner", rank: 3, costs: [420_000, 1_500_000], gains: ["화면의 물건을 짚으면 이름이 떠요. 하루 8번", "횟수 제한이 없어져요"] },
  { id: "speed", name: "빠른 벨트", group: "belt", rank: 0, costs: [80_000, 280_000, 900_000], gains: ["가방이 30% 빨리 들어와요", "60% 빨리 들어와요", "두 배로 빨리 들어와요"] },
  { id: "ready", name: "대기 롤러", group: "belt", rank: 2, costs: [350_000], gains: ["다음 가방이 입구에서 미리 기다려요"] },
  { id: "board", name: "대기 안내판", group: "desk", rank: 0, costs: [70_000], gains: ["기다리는 사람의 남은 참을성이 보여요"] },
  { id: "tools", name: "검사 도구함", group: "desk", rank: 1, costs: [150_000, 520_000], gains: ["가방 여닫는 시간이 40% 줄어요", "70% 줄어요"] },
  { id: "coffee", name: "진한 커피", group: "desk", rank: 1, costs: [130_000, 480_000], gains: ["하루 2번, 8초 동안 줄의 시간이 느려져요", "하루 4번 마실 수 있어요"] },
  { id: "candy", name: "사탕 바구니", group: "staff", rank: 1, costs: [160_000], gains: ["줄 선 사람이 사탕을 집고 덜 지쳐요"] },
  { id: "guide", name: "줄 안내원", group: "staff", rank: 3, costs: [450_000, 1_400_000], gains: ["안내원이 참을성을 25% 늘려요", "45% 늘려요"] },
  { id: "helper", name: "보조 직원", group: "staff", rank: 4, costs: [900_000, 2_800_000], gains: ["45초마다 쉬운 가방 하나를 대신 봐요", "25초마다 대신 봐요"] },
  { id: "lamp", name: "외계 신호등", group: "extra", rank: 2, costs: [300_000], gains: ["외계 물건이나 살아 있는 것이 들면 불이 켜져요"] },
  { id: "dog", name: "검색견 킁킁이", group: "extra", rank: 3, costs: [600_000, 2_000_000], gains: ["하루 3번, 규칙에 걸리는 물건 쪽을 가리켜요", "하루 6번 부를 수 있어요"] },
  { id: "sorter", name: "특별 물품 분류기", group: "extra", rank: 5, costs: [1_600_000], gains: ["특별 물품이 화면에서 은은하게 빛나요"] },
];
export const upgradeOf = (id: UpgradeId) => UPGRADES.find((u) => u.id === id)!;
export type Gear = Partial<Record<UpgradeId, number>>;
export const levelOf = (gear: Gear, id: UpgradeId) => gear[id] ?? 0;
/** 장비를 산 값의 2%를 하루 유지비로 낸다. */
export const upkeep = (gear: Gear) => Math.round(UPGRADES.reduce((sum, u) => sum + u.costs.slice(0, levelOf(gear, u.id)).reduce((a, b) => a + b, 0), 0) * 0.02 / 100) * 100;
/** 장비 단계가 바꾸는 값을 한곳에 모은다. */
export const perks = (gear: Gear) => {
  const at = (id: UpgradeId) => levelOf(gear, id);
  return {
    zoom: [1.7, 2.6, 4][at("zoom")],
    travel: 1.5 / [1, 1.3, 1.6, 2][at("speed")],
    open: 2.4 * [1, 0.6, 0.3][at("tools")],
    patience: 1 + (at("candy") ? 0.12 : 0) + [0, 0.25, 0.45][at("guide")],
    helper: [0, 45, 25][at("helper")],
    coffee: [0, 2, 4][at("coffee")],
    dog: [0, 3, 6][at("dog")],
    names: [0, 8, Infinity][at("namer")],
    ready: at("ready") > 0,
    lamp: at("lamp") > 0,
  };
};
export type Perks = ReturnType<typeof perks>;
