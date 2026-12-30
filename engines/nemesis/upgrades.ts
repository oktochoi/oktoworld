/** 능력 자료. 숫자와 글만 두고 실제 동작은 world.ts가 맡는다. */
export type Rarity = "common" | "rare" | "epic" | "legendary" | "mythic";
export const RARITY: Record<Rarity, { name: string; weight: number }> = {
  common: { name: "일반", weight: 1 },
  rare: { name: "희귀", weight: 0.62 },
  epic: { name: "영웅", weight: 0.3 },
  legendary: { name: "전설", weight: 0.12 },
  mythic: { name: "신화", weight: 0 },
};

export interface Stats {
  maxHp: number;
  damage: number;
  /** 1초에 쏘는 횟수. */
  rate: number;
  velocity: number;
  speed: number;
  crit: number;
  critDamage: number;
  /** 받는 피해를 줄이는 비율. */
  armor: number;
  dashCooldown: number;
  skillCooldown: number;
  lifesteal: number;
  regen: number;
}
/**
 * 계산 순서: (기본 + 더하기) × (1 + 늘리기의 합) × (곱하기의 곱), 마지막에 한계로 자른다.
 * 같은 종류의 늘리기는 서로 더하므로 두 번째부터는 효과가 조금씩 작아진다.
 */
export const BASE: Stats = { maxHp: 100, damage: 9, rate: 4.2, velocity: 640, speed: 255, crit: 0.05, critDamage: 1.8, armor: 0, dashCooldown: 2.1, skillCooldown: 12, lifesteal: 0, regen: 0 };
export const LIMITS: Record<keyof Stats, readonly [number, number]> = {
  maxHp: [20, 600],
  damage: [1, 400],
  rate: [0.5, 14],
  velocity: [300, 1300],
  speed: [140, 430],
  crit: [0, 0.8],
  critDamage: [1, 5],
  armor: [0, 0.6],
  dashCooldown: [0.7, 6],
  skillCooldown: [4, 30],
  lifesteal: [0, 0.08],
  regen: [0, 4],
};
type Change = Partial<Record<keyof Stats, { add?: number; inc?: number; mul?: number }>>;

export interface Upgrade {
  id: string;
  name: string;
  rarity: Rarity;
  max: number;
  /** 레벨마다 카드에 적는 말. 실제 숫자와 같아야 한다. */
  text(level: number): string;
  /** 레벨 하나마다 더해지는 능력치. */
  stats?: Change;
}
const pct = (v: number) => `${Math.round(v * 100)}%`;

export const UPGRADES = [
  { id: "power", name: "출력 증폭", rarity: "common", max: 8, text: () => "공격력 +18%", stats: { damage: { inc: 0.18 } } },
  { id: "haste", name: "고속 장전", rarity: "common", max: 7, text: () => "공격 속도 +15%", stats: { rate: { inc: 0.15 } } },
  { id: "vitality", name: "강화 골격", rarity: "common", max: 6, text: () => "최대 체력 +22", stats: { maxHp: { add: 22 } } },
  { id: "boots", name: "가변 추진기", rarity: "common", max: 5, text: () => "이동 속도 +8%", stats: { speed: { inc: 0.08 } } },
  { id: "crit", name: "약점 분석", rarity: "common", max: 6, text: () => "치명타 확률 +8%p, 치명타 피해 +15%p", stats: { crit: { add: 0.08 }, critDamage: { add: 0.15 } } },
  { id: "armor", name: "복합 장갑", rarity: "common", max: 6, text: () => "받는 피해 −8%p", stats: { armor: { add: 0.08 } } },
  { id: "velocity", name: "가속 레일", rarity: "common", max: 4, text: () => "탄환 속도 +16%, 공격력 +6%", stats: { velocity: { inc: 0.16 }, damage: { inc: 0.06 } } },
  { id: "dash", name: "냉각 회로", rarity: "common", max: 5, text: () => "대시 대기 −12%, 스킬 대기 −8%", stats: { dashCooldown: { mul: 0.88 }, skillCooldown: { mul: 0.92 } } },
  { id: "regen", name: "자가 수리", rarity: "common", max: 4, text: () => "1초에 체력 0.5 회복", stats: { regen: { add: 0.5 } } },
  { id: "multishot", name: "멀티샷", rarity: "rare", max: 4, text: (l) => `탄환 ${l + 1}발, 한 발의 피해 ${pct(0.85 ** l)}` },
  { id: "homing", name: "유도 미사일", rarity: "rare", max: 5, text: (l) => `${(2.6 - l * 0.3).toFixed(1)}초마다 미사일 ${1 + Math.floor(l / 2)}발` },
  { id: "ricochet", name: "도탄", rarity: "rare", max: 3, text: (l) => `탄환이 벽에 ${l}번 튕기고 튕길 때마다 피해 +20%` },
  { id: "piercing", name: "관통탄", rarity: "rare", max: 3, text: (l) => `적 ${l}기를 꿰뚫고 보호막에 피해 +${l * 25}%` },
  { id: "laser", name: "레이저", rarity: "epic", max: 4, text: (l) => `${(4.4 - l * 0.5).toFixed(1)}초마다 공격력 ${(2.4 + l * 0.8).toFixed(1)}배의 광선` },
  { id: "lightning", name: "연쇄 번개", rarity: "epic", max: 4, text: (l) => `명중할 때 ${10 + l * 6}% 확률로 번개, 적 ${1 + l}기까지 이어짐` },
  { id: "orbit", name: "위성", rarity: "rare", max: 5, text: (l) => `둘레를 도는 위성 ${l}개, 닿은 탄환을 지우고 적을 벤다` },
  { id: "explosion", name: "폭발탄", rarity: "rare", max: 4, text: (l) => `${8 - l}번째 탄환마다 반경 ${70 + l * 14} 폭발` },
  { id: "drone", name: "전투 드론", rarity: "epic", max: 4, text: (l) => `함께 쏘는 드론 ${l}기` },
  { id: "blackhole", name: "블랙홀", rarity: "epic", max: 3, text: (l) => `특수탄이 ${(1.4 + l * 0.6).toFixed(1)}초 동안 블랙홀을 열어 탄환을 삼킨다` },
  { id: "frost", name: "냉각탄", rarity: "rare", max: 4, text: (l) => `맞은 적이 최대 ${10 + l * 8}% 느려진다` },
  { id: "shield", name: "보호막", rarity: "rare", max: 5, text: (l) => `피해 ${15 + l * 13}을 막는 보호막, 맞지 않으면 다시 찬다` },
  { id: "lifesteal", name: "흡혈 회로", rarity: "epic", max: 3, text: () => "준 피해의 1.2%를 체력으로", stats: { lifesteal: { add: 0.012 } } },
  { id: "berserker", name: "광전사", rarity: "epic", max: 3, text: (l) => `체력이 낮을수록 공격력이 최대 +${l * 35}%` },
  { id: "doubledash", name: "이중 대시", rarity: "epic", max: 2, text: (l) => `대시를 ${l + 1}번까지 모아 둔다` },
  { id: "timestop", name: "시간 정지", rarity: "legendary", max: 2, text: (l) => `체력 30% 아래에서 ${(1.6 + l * 0.8).toFixed(1)}초 동안 적의 시간이 거의 멈춘다. 스테이지마다 한 번` },
  { id: "reflect", name: "반사 장갑", rarity: "epic", max: 3, text: (l) => `대시 중 스친 탄환을 ${100 + l * 100}% 피해로 되돌린다` },
  { id: "revival", name: "재기동", rarity: "legendary", max: 1, text: () => "쓰러지면 체력 40%로 한 번 다시 일어난다" },
  { id: "pulse", name: "중력 파동 강화", rarity: "rare", max: 4, text: (l) => `파동의 반경 ${150 + l * 26}, 피해 ${2 + l}배` },
  { id: "blade", name: "에너지 검", rarity: "epic", max: 4, text: (l) => `가까운 적을 ${(1.5 - l * 0.2).toFixed(1)}초마다 공격력 ${(1.6 + l * 0.5).toFixed(1)}배로 벤다` },
  { id: "mines", name: "대시 지뢰", rarity: "rare", max: 3, text: (l) => `대시한 자리에 공격력 ${2 + l}배의 지뢰를 남긴다` },
  { id: "thorns", name: "가시 장갑", rarity: "common", max: 3, text: (l) => `맞으면 둘레의 탄환을 지우고 공격력 ${1 + l}배를 되돌린다` },
  { id: "sniper", name: "원거리 조준경", rarity: "rare", max: 3, text: (l) => `멀리서 맞힐수록 피해가 최대 +${l * 22}%` },
  { id: "brawler", name: "근접 회로", rarity: "rare", max: 3, text: (l) => `220 안에서 맞히면 피해 +${l * 20}%` },
  { id: "focus", name: "연속 조준", rarity: "rare", max: 3, text: (l) => `잇달아 맞힐 때마다 피해 +2%, 최대 +${l * 20}%` },
  { id: "overcharge", name: "특수탄 증폭", rarity: "rare", max: 4, text: (l) => `특수탄 피해 +${l * 40}%, 대기 −${l * 10}%` },
  { id: "decoy", name: "미끼 강화", rarity: "rare", max: 3, text: (l) => `미끼가 ${(2.6 + l * 0.8).toFixed(1)}초 버티고 사라질 때 터진다` },
] as const satisfies readonly Upgrade[];
export type UpgradeId = (typeof UPGRADES)[number]["id"];

export interface Evolution {
  id: string;
  name: string;
  needs: readonly [UpgradeId, UpgradeId];
  /** 두 능력이 각각 이 레벨에 닿아야 한다. */
  levels: readonly [number, number];
  text: string;
}
export const EVOLUTIONS = [
  { id: "missilestorm", name: "미사일 폭풍", needs: ["multishot", "homing"], levels: [2, 2], text: "미사일이 여섯 발씩 부채꼴로 솟아 끝까지 따라간다" },
  { id: "prism", name: "프리즘 레이저", needs: ["laser", "ricochet"], levels: [2, 2], text: "광선이 벽에서 네 번 꺾이며 경기장을 가른다" },
  { id: "satellites", name: "폭발 위성", needs: ["orbit", "explosion"], levels: [3, 2], text: "위성이 적에게 닿을 때마다 폭발한다" },
  { id: "thunder", name: "천둥 대시", needs: ["doubledash", "lightning"], levels: [1, 2], text: "대시한 길을 따라 번개가 떨어진다" },
  { id: "strike", name: "궤도 폭격", needs: ["drone", "laser"], levels: [2, 2], text: "드론들이 한 점을 겨눠 하늘에서 빛기둥을 내린다" },
  { id: "supernova", name: "초신성", needs: ["blackhole", "explosion"], levels: [2, 2], text: "블랙홀이 닫히며 삼킨 탄환만큼 크게 터진다" },
  { id: "bloodengine", name: "블러드 엔진", needs: ["berserker", "lifesteal"], levels: [2, 2], text: "체력이 절반 아래면 명중할 때마다 붉은 칼날이 날아간다" },
  { id: "fortress", name: "거울 요새", needs: ["shield", "reflect"], levels: [3, 2], text: "보호막이 막은 탄환을 모두 되돌려 보낸다" },
] as const satisfies readonly Evolution[];
export type EvolutionId = (typeof EVOLUTIONS)[number]["id"];

export type Build = Partial<Record<UpgradeId, number>>;
export const level = (build: Build, id: UpgradeId) => build[id] ?? 0;
export const byId = (id: string): Upgrade | undefined => UPGRADES.find((u) => u.id === id);

export function compute(build: Build): Stats {
  const out = { ...BASE };
  for (const key of Object.keys(BASE) as (keyof Stats)[]) {
    let add = 0;
    let inc = 0;
    let mul = 1;
    for (const u of UPGRADES as readonly Upgrade[]) {
      const change = u.stats?.[key];
      const n = build[u.id as UpgradeId] ?? 0;
      if (!change || !n) continue;
      add += (change.add ?? 0) * n;
      inc += (change.inc ?? 0) * n;
      mul *= (change.mul ?? 1) ** n;
    }
    const [low, high] = LIMITS[key];
    out[key] = Math.min(high, Math.max(low, (BASE[key] + add) * (1 + inc) * mul));
  }
  return out;
}

export type Offer = { type: "upgrade"; id: UpgradeId; level: number } | { type: "evolution"; id: EvolutionId };
/** 조건을 갖춘 진화. */
export const ready = (build: Build, evolved: readonly EvolutionId[]) => EVOLUTIONS.filter((e) => !evolved.includes(e.id) && e.needs.every((id, i) => level(build, id) >= e.levels[i]));

/** 서로 다른 카드 세 장. 진화할 수 있으면 그 카드가 한 자리를 차지한다. */
export function offers(build: Build, evolved: readonly EvolutionId[], stage: number, random: () => number, count = 3): Offer[] {
  const out: Offer[] = [];
  const evolution = ready(build, evolved);
  if (evolution.length) out.push({ type: "evolution", id: evolution[Math.floor(random() * evolution.length)].id });
  // 갖고 있는 능력이 이어지도록 조금 더 자주 나오고, 희귀한 것은 스테이지가 오를수록 늘어난다.
  const pool = (UPGRADES as readonly Upgrade[]).filter((u) => level(build, u.id as UpgradeId) < u.max).map((u) => {
    const lift = u.rarity === "common" ? 1 : 1 + Math.min(1.6, stage * 0.08);
    const partner = EVOLUTIONS.some((e) => (e.needs as readonly string[]).includes(u.id) && e.needs.some((n) => n !== u.id && level(build, n) > 0));
    return { id: u.id as UpgradeId, w: RARITY[u.rarity].weight * lift * (level(build, u.id as UpgradeId) ? 1.5 : 1) * (partner ? 1.35 : 1) };
  });
  while (out.length < count && pool.length) {
    let pick = random() * pool.reduce((sum, p) => sum + p.w, 0);
    let i = pool.findIndex((p) => (pick -= p.w) <= 0);
    if (i < 0) i = pool.length - 1;
    const [{ id }] = pool.splice(i, 1);
    out.push({ type: "upgrade", id, level: level(build, id) + 1 });
  }
  return out;
}
