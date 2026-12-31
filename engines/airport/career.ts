import { RANKS, payslip, promotable, review, total, type PayLine } from "./economy.ts";
import type { EventId, Flag } from "./events.ts";
import { STORIES } from "./events.ts";
import { ITEMS, type ItemId } from "./items.ts";
import { FACILITIES, LANE_COST, candidates, hireCost, newOps, opsLimit, trainCost, type Facility, type Ops, type OpsReport, type Worker } from "./ops.ts";
import type { Shift } from "./shift.ts";
import { UPGRADES, levelOf, upgradeOf, type Gear, type UpgradeId } from "./upgrades.ts";

/** 근무일 사이에 이어지는 모든 것. 그대로 JSON이 된다. */
export interface Career {
  version: 2;
  seed: number;
  day: number;
  rank: number;
  money: number;
  gear: Gear;
  trust: number;
  satisfaction: number;
  /** 지금 직급에 오른 뒤의 성과. */
  record: { handled: number; correct: number; events: number };
  totals: { handled: number; correct: number; earned: number; streak: number; events: number };
  dex: ItemId[];
  stories: EventId[];
  recent: EventId[];
  flags: Flag[];
  ops: Ops;
  history: { day: number; net: number; handled: number; accuracy: number }[];
}
export const newCareer = (seed: number): Career => ({
  version: 2, seed, day: 1, rank: 0, money: 0, gear: {}, trust: 55, satisfaction: 70,
  record: { handled: 0, correct: 0, events: 0 }, totals: { handled: 0, correct: 0, earned: 0, streak: 0, events: 0 },
  dex: [], stories: [], recent: [], flags: [], ops: newOps(), history: [],
});
export interface Settled {
  career: Career;
  slip: PayLine[];
  net: number;
  found: ItemId[];
  ops: OpsReport | null;
}
/** 근무를 정산하고 다음 날로 넘어간다. */
export function settle(career: Career, shift: Shift): Settled {
  const { work } = shift;
  const ops = career.ops.lanes ? shift.floor.close() : null;
  const slip = payslip(career.rank, work, career.gear, ops ? ops.income - ops.cost : 0);
  const net = total(slip);
  const found = [...shift.found].filter((id) => !career.dex.includes(id));
  const flags = new Set(shift.flags);
  return {
    slip, net, found, ops,
    career: {
      ...career,
      day: career.day + 1,
      money: career.money + net,
      trust: Math.round(shift.trust * 10) / 10,
      satisfaction: Math.round(shift.satisfaction * 10) / 10,
      record: { handled: career.record.handled + work.handled, correct: career.record.correct + work.correct, events: career.record.events + shift.solved.length },
      totals: {
        handled: career.totals.handled + work.handled, correct: career.totals.correct + work.correct, earned: career.totals.earned + Math.max(0, net),
        streak: Math.max(career.totals.streak, work.streak), events: career.totals.events + shift.solved.length,
      },
      dex: [...career.dex, ...found],
      stories: [...new Set([...career.stories, ...shift.seen])],
      recent: [...shift.seen, ...career.recent].slice(0, 5),
      flags: [...flags],
      ops: ops ? { ...career.ops, fame: Math.round(ops.fame * 10) / 10 } : career.ops,
      history: [...career.history, { day: career.day, net, handled: work.handled, accuracy: work.handled ? Math.round((work.correct / work.handled) * 100) / 100 : 0 }].slice(-30),
    },
  };
}
export const checksOf = (c: Career) => review(c.rank, c.record, c.trust, c.satisfaction);
export const canPromote = (c: Career) => promotable(checksOf(c));
export const promote = (c: Career): Career => (canPromote(c) ? { ...c, rank: c.rank + 1, money: c.money + RANKS[c.rank + 1].pay, record: { handled: 0, correct: 0, events: 0 } } : c);

export function priceOf(c: Career, id: UpgradeId) {
  const u = upgradeOf(id);
  const cost = u.costs[levelOf(c.gear, id)];
  return cost === undefined ? null : { cost, locked: c.rank < u.rank, afford: c.money >= cost };
}
export function buy(c: Career, id: UpgradeId): Career {
  const p = priceOf(c, id);
  return p && !p.locked && p.afford ? { ...c, money: c.money - p.cost, gear: { ...c.gear, [id]: levelOf(c.gear, id) + 1 } } : c;
}
const spend = (c: Career, cost: number, ops: (o: Ops) => Ops): Career => (c.money >= cost ? { ...c, money: c.money - cost, ops: ops(c.ops) } : c);
export const addLane = (c: Career): Career =>
  c.ops.lanes < opsLimit(c.rank).lanes ? spend(c, LANE_COST[c.ops.lanes], (o) => ({ ...o, lanes: o.lanes + 1, roster: [...o.roster, [null, null, null]] })) : c;
export const applicants = (c: Career) => candidates(c.seed, c.day, c.ops.staff).filter((w) => !c.ops.staff.some((s) => s.id === w.id));
export const hire = (c: Career, w: Worker): Career => (c.ops.staff.length < c.ops.lanes * 3 && !c.ops.staff.some((s) => s.id === w.id) ? spend(c, hireCost(w), (o) => ({ ...o, staff: [...o.staff, w] })) : c);
export const fire = (c: Career, id: number): Career => ({ ...c, ops: { ...c.ops, staff: c.ops.staff.filter((s) => s.id !== id), roster: c.ops.roster.map((r) => r.map((w) => (w === id ? null : w))) } });
export function train(c: Career, id: number, what: "speed" | "care"): Career {
  const w = c.ops.staff.find((s) => s.id === id);
  if (!w || w[what] >= 5 || !opsLimit(c.rank).train) return c;
  return spend(c, trainCost(w), (o) => ({ ...o, staff: o.staff.map((s) => (s.id === id ? { ...s, [what]: s[what] + 1 } : s)) }));
}
/** 한 사람은 같은 시간대에 한 검색대에만 선다. */
export const assign = (c: Career, lane: number, slot: number, id: number | null): Career => ({
  ...c, ops: { ...c.ops, roster: c.ops.roster.map((r, i) => r.map((w, s) => (s !== slot ? w : i === lane ? id : w === id ? null : w))) },
});
export function build(c: Career, what: Facility): Career {
  const cost = FACILITIES[what].costs[c.ops.levels[what]];
  return cost !== undefined && opsLimit(c.rank).facility ? spend(c, cost, (o) => ({ ...o, levels: { ...o.levels, [what]: o.levels[what] + 1 } })) : c;
}

// ── 읽기
const num = (v: unknown, low: number, high: number, or: number) => (typeof v === "number" && Number.isFinite(v) ? Math.max(low, Math.min(high, v)) : or);
const list = <T extends string>(v: unknown, known: readonly T[]) => (Array.isArray(v) ? known.filter((k) => v.includes(k)) : []);
const FLAGS: readonly Flag[] = ["deferred", "duckfriend", "museum", "hint", "stamp", "trophycase"];
/** 옛 판을 지금 판으로 올린다. 1판에는 경영과 만족도가 없었다. */
function migrate(raw: Record<string, unknown>): Record<string, unknown> | null {
  if (raw.version === 1) return { ...raw, version: 2, satisfaction: raw.satisfaction ?? 70, ops: newOps() };
  return raw.version === 2 ? raw : null;
}
/** 파일이나 저장소의 글을 믿지 않고 아는 것만 골라 읽는다. 읽을 수 없으면 null이다. */
export function parseCareer(value: unknown): Career | null {
  if (!value || typeof value !== "object") return null;
  const raw = migrate(value as Record<string, unknown>);
  if (!raw || typeof raw.seed !== "number") return null;
  const base = newCareer(num(raw.seed, 0, 2 ** 32, 1) >>> 0);
  const bag = (v: unknown) => (v && typeof v === "object" ? (v as Record<string, unknown>) : {});
  const counts = <T extends object>(v: unknown, zero: T): T => Object.fromEntries(Object.keys(zero).map((k) => [k, num(bag(v)[k], 0, 1e13, 0)])) as T;
  const rank = Math.floor(num(raw.rank, 0, RANKS.length - 1, 0));
  const gear: Gear = {};
  for (const u of UPGRADES) {
    const at = Math.floor(num(bag(raw.gear)[u.id], 0, u.costs.length, 0));
    if (at) gear[u.id] = at;
  }
  const o = bag(raw.ops);
  const staff: Worker[] = (Array.isArray(o.staff) ? o.staff : []).slice(0, 9).flatMap((s: unknown) => {
    const w = bag(s);
    if (typeof w.id !== "number" || typeof w.name !== "string") return [];
    const l = bag(w.looks);
    return [{ id: w.id, name: w.name.slice(0, 8), trait: typeof w.trait === "string" ? w.trait.slice(0, 30) : "", speed: Math.floor(num(w.speed, 1, 5, 1)), care: Math.floor(num(w.care, 1, 5, 1)), looks: { skin: num(l.skin, 0, 1, 0.5), hair: num(l.hair, 0, 1, 0.5), style: Math.floor(num(l.style, 0, 5, 0)), outfit: 0, tall: num(l.tall, 0.9, 1.1, 1), wide: num(l.wide, 0.9, 1.12, 1) } }];
  });
  const lanes = Math.floor(num(o.lanes, 0, 3, 0));
  const roster = Array.from({ length: lanes }, (_, i) => [0, 1, 2].map((s) => {
    const id = (Array.isArray(o.roster) ? (o.roster as unknown[][])[i]?.[s] : null) as number | null;
    return staff.some((w) => w.id === id) ? id : null;
  }));
  return {
    ...base, rank, gear,
    day: Math.floor(num(raw.day, 1, 99999, 1)), money: Math.round(num(raw.money, -1e9, 1e13, 0)),
    trust: num(raw.trust, 0, 100, 55), satisfaction: num(raw.satisfaction, 0, 100, 70),
    record: counts(raw.record, base.record), totals: counts(raw.totals, base.totals),
    dex: list(raw.dex, ITEMS.map((i) => i.id)), stories: list(raw.stories, STORIES.map((s) => s.id)), recent: list(raw.recent, STORIES.map((s) => s.id)), flags: list(raw.flags, FLAGS),
    ops: { lanes, staff, roster, levels: { lounge: Math.floor(num(bag(o.levels).lounge, 0, 3, 0)), shop: Math.floor(num(bag(o.levels).shop, 0, 3, 0)), gate: Math.floor(num(bag(o.levels).gate, 0, 3, 0)) }, fame: num(o.fame, 0, 100, 50) },
    history: (Array.isArray(raw.history) ? raw.history : []).slice(-30).map((h: unknown) => counts(h, { day: 0, net: 0, handled: 0, accuracy: 0 })),
  };
}
