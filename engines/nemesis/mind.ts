import type { Random } from "../random.ts";
import { intercept } from "./aim.ts";
import { AIMS, ATTACKS, attackIndex, type AimId } from "./attacks.ts";
import { Bandit } from "./bandit.ts";
import { Behavior, FACING, LAG, STEP, type Sight } from "./behavior.ts";
import { DT, H, W } from "./rules.ts";
import { ACTIONS, USES, draw, scores, softmax, type Action, type Situation } from "./utility.ts";

/**
 * 적의 머리. adaptive가 게임에서 쓰는 것이고 나머지는 견주기 위한 상대다.
 * random은 공격과 조준을 아무렇게나, rules는 정한 차례와 보이는 자리로,
 * linear는 상황 점수와 등속 예측으로, markov는 거기서 조준만 버릇으로 바꾼다.
 */
export type Style = "random" | "rules" | "linear" | "markov" | "adaptive";

/** 다음 스테이지에 쓰기로 정한 것. 화면에 보여 주는 대응 전략이 곧 이 값이다. */
export interface Plan {
  /** 막아 설 쪽. DODGES의 번호. 버릇이 뚜렷하지 않으면 -1. */
  side: number;
  /** 지키려는 거리. */
  keep: number;
  /** 폭발과 지뢰를 놓을 단골 자리. */
  spot: { x: number; y: number } | null;
  /** 대시 뒤를 노린다. */
  punish: boolean;
}
export const OPEN: Plan = { side: -1, keep: 330, spot: null, punish: false };
const TOLD = ["오른쪽으로 피한", "왼쪽으로 피한", "뒤로 물러선", "앞으로 파고든", "제자리에 머문"];
export interface Line {
  text: string;
  /** 표본이 모자라 아직 말할 수 없다. */
  thin?: boolean;
}

/** 오래 남기는 요약. 자리와 시각의 기록은 들어 있지 않다. */
export interface Memory {
  version: 1;
  fights: number;
  calm: number[];
  pressed: number[];
  dodge: number[];
  attacks: [tries: number, wins: number][];
  aims: [tries: number, wins: number][];
}
/** 새 전투를 시작할 때 남기는 몫과, 한 줄에 남길 수 있는 표본의 상한. */
export const RETAIN = 0.7;
export const CEILING = { row: 30, dodge: 20, arm: 25 } as const;

export class Mind {
  readonly behavior = new Behavior();
  readonly attacks: Bandit;
  readonly aims: Bandit;
  readonly style: Style;
  plan: Plan = OPEN;
  last: Action | null = null;
  /** 낮을수록 점수가 높은 행동만 고집한다. */
  temperature = 0.12;
  /** 행동을 고른 횟수. recent는 최근 것만 무겁게 센다. */
  readonly chosen = new Float64Array(ACTIONS.length);
  private readonly recent = new Float64Array(ACTIONS.length);
  private readonly points = new Float64Array(ACTIONS.length);
  private turn = 0;
  constructor(style: Style = "adaptive") {
    this.style = style;
    this.attacks = new Bandit(ATTACKS.length, { keep: 0.992 });
    this.aims = new Bandit(AIMS.length, { keep: 0.985 });
  }

  decide(situation: Omit<Situation, "recent" | "promise" | "last">, usable: (attack: number) => boolean, random: Random): { action: Action; attack: number } {
    const picks = new Map<Action, [attack: number, promise: number]>();
    for (const action of ACTIONS) {
      let best = -1;
      let top = -1;
      for (const id of USES[action]) {
        const i = attackIndex(id);
        if (!usable(i)) continue;
        const score = this.style === "adaptive" ? this.attacks.score(i, random) : this.style === "rules" ? 0.5 : 0.35 + 0.3 * random();
        if (score > top) [best, top] = [i, score];
      }
      picks.set(action, [best, Math.min(1, top)]);
    }
    let action: Action;
    if (this.style === "random") {
      const open = ACTIONS.filter((a) => picks.get(a)![0] >= 0 || (!USES[a].length && (a !== "shield" || situation.shieldReady)));
      action = open[random.int(open.length)];
    } else if (this.style === "rules") {
      const open = ACTIONS.filter((a) => picks.get(a)![0] >= 0);
      action = situation.distance > 0.5 ? "chase" : situation.distance < 0.15 ? "retreat" : open.length ? open[this.turn++ % open.length] : "flank";
    } else {
      const total = this.recent.reduce((a, b) => a + b, 0) || 1;
      scores({ ...situation, last: this.last, recent: (a) => this.recent[ACTIONS.indexOf(a)] / total, promise: (a) => picks.get(a)![1] }, this.points);
      if (this.plan.punish && situation.landed) this.points[ACTIONS.indexOf("counter")] *= 1.6;
      action = ACTIONS[draw(softmax(this.points, this.temperature), random)];
    }
    const at = ACTIONS.indexOf(action);
    for (let i = 0; i < this.recent.length; i++) this.recent[i] *= 0.88;
    this.recent[at]++;
    this.chosen[at]++;
    this.last = action;
    return { action, attack: picks.get(action)![0] };
  }

  chooseAim(random: Random, stage: number): AimId {
    if (this.style === "random") return AIMS[random.int(AIMS.length)].id;
    if (this.style === "rules") return "direct";
    if (this.style === "linear") return "linear";
    if (this.style === "markov") return "markov";
    // 1스테이지의 핵은 아직 버릇을 모르므로 보이는 자리와 등속만 쓴다. 앞선 전투의 기억이 있으면 처음부터 다 쓴다.
    const knows = stage > 1 || this.behavior.calm.counts.some((v) => v > 4);
    return AIMS[this.aims.choose(random, (i) => i < 2 || knows)].id;
  }

  /**
   * wait초 뒤 speed로 쏠 때 겨눌 자리. 보이는 모습이 LAG걸음 지난 것이므로 그만큼도 앞서 본다.
   * 만날 시각의 해가 없으면 거리 ÷ 속도로 대신한다.
   */
  aim(how: AimId, seen: Sight, fx: number, fy: number, speed: number, wait: number, pressed: boolean): [number, number] {
    const lead = LAG * DT + wait;
    if (how === "direct") return [seen.x, seen.y];
    const fly = (x: number, y: number) => (speed > 0 ? Math.hypot(x - fx, y - fy) / speed : 0);
    let x: number;
    let y: number;
    if (how === "linear") {
      const x0 = seen.x + seen.vx * lead;
      const y0 = seen.y + seen.vy * lead;
      const t = speed > 0 ? intercept(x0 - fx, y0 - fy, seen.vx, seen.vy, speed) : 0;
      const late = t >= 0 ? t : fly(x0, y0);
      x = x0 + seen.vx * late;
      y = y0 + seen.vy * late;
    } else {
      const b = this.behavior;
      const pace = b.speed.n > 5 ? b.speed.value : 230;
      const shift = (t: number): [number, number] => {
        if (how === "markov") return (pressed ? b.pressed : b.calm).drift(...b.state, t, STEP, pace, pace * 2.2);
        const d = Math.hypot(seen.x - fx, seen.y - fy) || 1;
        const ax = (seen.x - fx) / d;
        const ay = (seen.y - fy) / d;
        const reach = pace * Math.min(t, 0.9);
        const [across, along] = [[-1, 0], [1, 0], [0, 1], [0, -1], [0, 0]][b.side];
        return [(across * -ay + along * ax) * reach, (across * ax + along * ay) * reach];
      };
      let t = lead + fly(seen.x, seen.y);
      [x, y] = [seen.x, seen.y];
      for (let k = 0; k < 2; k++) {
        const [dx, dy] = shift(t);
        x = seen.x + dx;
        y = seen.y + dy;
        t = lead + fly(x, y);
      }
    }
    return [Math.min(W - 14, Math.max(14, x)), Math.min(H - 14, Math.max(14, y))];
  }

  /** 끝난 공격의 결과. 준비하다 끊긴 공격은 부르지 않는다. */
  learn(attack: number, aim: AimId | null, reward: number) {
    if (this.style !== "adaptive") return;
    this.attacks.learn(attack, reward);
    if (aim) this.aims.learn(AIMS.findIndex((a) => a.id === aim), reward);
  }

  /** 지금까지 본 것으로 다음 스테이지의 대응을 정한다. */
  adapt() {
    const b = this.behavior;
    if (this.style !== "adaptive") return;
    const hot = b.heat.hottest();
    const side = b.dodges >= 8 && b.share(b.side) >= 0.4 && b.side !== 4 ? b.side : -1;
    this.plan = {
      side,
      keep: b.distance.n < 30 ? 330 : b.distance.value > 400 ? 240 : b.distance.value < 230 ? 400 : 330,
      spot: b.heat.total > 10 && hot.share >= 0.08 ? { x: hot.x * W, y: hot.y * H } : null,
      punish: b.rests.n >= 5 && b.rests.value >= 0.4,
    };
  }
  /** 스테이지가 끝나고 보여 줄 글. 모두 잰 값이고, 모자라면 모자라다고 한다. */
  report(weapon: string | null): { facts: Line[]; plans: Line[] } {
    const b = this.behavior;
    const pct = (v: number) => `${Math.round(v * 100)}%`;
    const facts: Line[] = [
      b.dodges < 8 ? { text: `회피 방향 학습 중 (${b.dodges}/8번 관찰)`, thin: true } : { text: `공격받을 때 ${TOLD[b.side]} 비율 ${pct(b.share(b.side))}` },
      b.distance.n < 20 ? { text: "교전 거리 학습 중", thin: true } : { text: `평균 교전 거리 ${Math.round(b.distance.value)}px` },
      b.rests.n < 4 ? { text: `대시 버릇 학습 중 (${Math.round(b.rests.n)}/4번 관찰)`, thin: true } : { text: `대시 뒤 멈춘 비율 ${pct(b.rests.value)}` },
      b.guesses < 60 ? { text: "움직임 예측 학습 중", thin: true } : { text: `0.2초 뒤 움직임을 맞힌 비율 ${pct(b.right / b.guesses)}` },
    ];
    if (weapon) facts.push({ text: `가장 많은 피해를 준 무기 ${weapon}` });
    const plans: Line[] = [];
    if (this.style !== "adaptive") return { facts, plans };
    if (this.plan.side >= 0) plans.push({ text: `${FACING[this.plan.side]} 퇴로에 탄환 추가` });
    if (this.plan.keep !== OPEN.keep) plans.push({ text: this.plan.keep < OPEN.keep ? "거리를 좁혀 추격" : "거리를 벌려 사격" });
    if (this.plan.spot) plans.push({ text: "자주 머문 자리에 폭발과 지뢰 배치" });
    if (this.plan.punish) plans.push({ text: "대시가 끝난 자리를 반격" });
    const used = this.aims.arms.map((arm, i) => ({ i, tries: arm.tries, mean: this.aims.mean(i) })).filter((a) => a.tries >= 4).sort((p, q) => q.mean - p.mean)[0];
    if (used) plans.push({ text: `조준은 '${AIMS[used.i].name}' 우선` });
    if (!plans.length) plans.push({ text: "뚜렷한 버릇이 없어 여러 공격을 시험", thin: true });
    return { facts, plans };
  }

  remember(fights: number): Memory {
    const b = this.behavior;
    const round = (v: number) => Math.round(v * 100) / 100;
    return {
      version: 1,
      fights,
      calm: Array.from(b.calm.counts, round),
      pressed: Array.from(b.pressed.counts, round),
      dodge: Array.from(b.dodge, round),
      attacks: this.attacks.arms.map((a) => [round(a.tries), round(a.wins)]),
      aims: this.aims.arms.map((a) => [round(a.tries), round(a.wins)]),
    };
  }
  /** 앞선 전투의 요약을 옅게 깔고 시작한다. */
  recall(memory: Memory) {
    const b = this.behavior;
    b.calm.counts.set(memory.calm);
    b.pressed.counts.set(memory.pressed);
    b.calm.fade(RETAIN, CEILING.row);
    b.pressed.fade(RETAIN, CEILING.row);
    const sum = memory.dodge.reduce((x, y) => x + y, 0);
    const scale = Math.min(RETAIN, sum ? CEILING.dodge / sum : 0);
    memory.dodge.forEach((v, i) => (b.dodge[i] = v * scale));
    b.dodges = Math.floor(sum * scale);
    for (const [bandit, saved] of [[this.attacks, memory.attacks], [this.aims, memory.aims]] as const) {
      saved.forEach(([tries, wins], i) => {
        bandit.arms[i].tries = tries;
        bandit.arms[i].wins = wins;
      });
      bandit.fade(RETAIN, CEILING.arm);
    }
    this.adapt();
  }
}
/** 저장된 글을 믿지 않고 모양과 범위를 확인한다. */
export function parseMemory(value: unknown): Memory | null {
  const m = value as Memory | null;
  const list = (v: unknown, n: number) => Array.isArray(v) && v.length === n && v.every((x) => typeof x === "number" && x >= 0 && x < 1e5);
  const arms = (v: unknown, n: number) => Array.isArray(v) && v.length === n && v.every((x) => list(x, 2) && x[1] <= x[0] + 0.02);
  if (!m || m.version !== 1 || !(m.fights >= 0 && m.fights < 1e7)) return null;
  if (!list(m.calm, 100) || !list(m.pressed, 100) || !list(m.dodge, 5) || !arms(m.attacks, ATTACKS.length) || !arms(m.aims, AIMS.length)) return null;
  return { version: 1, fights: Math.floor(m.fights), calm: m.calm, pressed: m.pressed, dodge: m.dodge, attacks: m.attacks, aims: m.aims };
}
