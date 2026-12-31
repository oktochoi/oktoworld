import { createRandom, type Random } from "../random.ts";
import { needsOpen } from "./baggage.ts";
import { buy, canPromote, newCareer, priceOf, promote, settle, type Career, type Settled } from "./career.ts";
import { judge, type Verdict } from "./rules.ts";
import { Shift } from "./shift.ts";
import { UPGRADES } from "./upgrades.ts";

/** 균형을 보는 가상의 요원. 사람의 기록이 아니다. */
export interface Skill {
  /** 스캐너를 읽는 평균 초와 틀릴 확률. */
  look: number;
  slip: number;
  /** 열어 보는 방식. smart는 필요할 때만 연다. */
  open: "smart" | "always" | "never";
  /** 연 뒤에 살피는 초. */
  search: number;
}
export const SKILLS: Record<string, Skill> = {
  "처음 온 사람": { look: 5.5, slip: 0.2, open: "smart", search: 6 },
  "익숙한 사람": { look: 3.4, slip: 0.08, open: "smart", search: 4 },
  "늘 열어 보기": { look: 1.5, slip: 0.02, open: "always", search: 5 },
  "안 열어 보기": { look: 3.4, slip: 0.08, open: "never", search: 0 },
};
export function work(career: Career, skill: Skill, random: Random, dt = 0.1): Shift {
  const shift = new Shift({ ...career });
  let left = 0;
  let seen: unknown = null;
  while (shift.status !== "done") {
    shift.events.length = 0;
    if (shift.card) shift.choose(shift.card.choices[random.int(shift.card.choices.length)]);
    if ((shift.jam || shift.slime) && random() < dt * 3) shift.tap();
    if (shift.now && shift.canDecide()) {
      if (seen !== shift.now) {
        seen = shift.now;
        left = skill.look * (0.6 + 0.8 * random()) * (0.75 + shift.now.bag.things.length * 0.04);
      }
      if ((left -= dt) <= 0) {
        const { bag, p } = shift.now;
        const blind = needsOpen(bag, p.to, shift.rules);
        if (shift.stage === "scan" && (skill.open === "always" || (skill.open === "smart" && blind))) {
          shift.open();
          left = skill.search * (0.7 + 0.6 * random());
        } else {
          const truth = judge(bag.things, p.to, shift.rules).verdict;
          const guess: Verdict = shift.stage === "scan" && blind ? "pass" : truth;
          shift.decide(random() < skill.slip ? (["pass", "reject", "special"] as const)[random.int(3)] : guess);
        }
      }
    }
    shift.update(dt);
  }
  return shift;
}
/** 번 돈으로 살 수 있는 가장 싼 장비부터 사며 승진할 때까지 일한다. */
export function live(seed: number, skill: Skill, days: number): { career: Career; days: Settled[]; ranks: number[] } {
  const random = createRandom(seed * 31 + 7);
  let career = newCareer(seed);
  const out: Settled[] = [];
  const ranks: number[] = [1];
  for (let d = 0; d < days; d++) {
    const done = settle(career, work(career, skill, random));
    career = done.career;
    out.push(done);
    while (canPromote(career)) {
      career = promote(career);
      ranks[career.rank] = career.day;
    }
    for (;;) {
      const next = UPGRADES.map((u) => ({ u, p: priceOf(career, u.id) })).filter((x) => x.p && !x.p.locked && x.p.afford).sort((a, b) => a.p!.cost - b.p!.cost)[0];
      if (!next) break;
      career = buy(career, next.u.id);
    }
  }
  return { career, days: out, ranks };
}
