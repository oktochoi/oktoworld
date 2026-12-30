import type { Random } from "../random.ts";

export type Policy = "random" | "greedy" | "ucb" | "thompson";
export interface Arm {
  /** 지금까지의 시도와 보상. 오래된 것은 줄어든다. */
  tries: number;
  wins: number;
}

/** Marsaglia와 Tsang의 방법으로 뽑는 감마 난수. 모양이 1보다 작으면 하나 올려 뽑고 되돌린다. */
export function gamma(shape: number, random: Random): number {
  if (shape < 1) return gamma(shape + 1, random) * Math.max(1e-12, random()) ** (1 / shape);
  const d = shape - 1 / 3;
  const c = 1 / Math.sqrt(9 * d);
  for (;;) {
    const x = random.gauss();
    const v = (1 + c * x) ** 3;
    if (v <= 0) continue;
    if (Math.log(Math.max(1e-12, random())) < 0.5 * x * x + d - d * v + d * Math.log(v)) return d * v;
  }
}
export function beta(a: number, b: number, random: Random) {
  const x = gamma(a, random);
  return x / (x + gamma(b, random));
}

/**
 * 여러 전략 가운데 하나를 고르고 결과를 배운다. 보상은 0에서 1 사이다.
 * NEMESIS는 톰프슨 표집을 쓴다. 나머지는 글의 비교 실험에 쓴다.
 */
export class Bandit {
  readonly arms: Arm[];
  readonly policy: Policy;
  /** 결과를 하나 배울 때마다 모든 기록에 곱한다. 상대가 버릇을 바꾸면 옛 성적을 잊는다. */
  readonly keep: number;
  readonly epsilon: number;
  constructor(count: number, { policy = "thompson", keep = 0.985, epsilon = 0.1 }: { policy?: Policy; keep?: number; epsilon?: number } = {}) {
    this.arms = Array.from({ length: count }, () => ({ tries: 0, wins: 0 }));
    this.policy = policy;
    this.keep = keep;
    this.epsilon = epsilon;
  }
  mean(i: number) {
    const { tries, wins } = this.arms[i];
    return (wins + 1) / (tries + 2);
  }
  /** 고를 때 견주는 점수. 톰프슨 표집은 베타 분포에서 하나씩 뽑는다. */
  score(i: number, random: Random) {
    const { tries, wins } = this.arms[i];
    if (this.policy === "random") return random();
    if (this.policy === "thompson") return beta(1 + wins, 1 + tries - wins, random);
    if (this.policy === "greedy") return tries ? wins / tries : 1;
    if (tries < 1e-9) return Infinity;
    const all = this.arms.reduce((sum, arm) => sum + arm.tries, 0);
    return wins / tries + Math.sqrt((2 * Math.log(Math.max(1, all))) / tries);
  }
  choose(random: Random, allowed?: (i: number) => boolean) {
    const open = this.arms.map((_, i) => i).filter((i) => !allowed || allowed(i));
    if (!open.length) return -1;
    if (this.policy === "greedy" && random() < this.epsilon) return open[random.int(open.length)];
    let best = open[0];
    let top = -Infinity;
    for (const i of open) {
      const s = this.score(i, random);
      if (s > top) {
        top = s;
        best = i;
      }
    }
    return best;
  }
  learn(i: number, reward: number) {
    for (const arm of this.arms) {
      arm.tries *= this.keep;
      arm.wins *= this.keep;
    }
    this.arms[i].tries++;
    this.arms[i].wins += Math.min(1, Math.max(0, reward));
  }
  fade(share: number, most: number) {
    for (const arm of this.arms) {
      const scale = Math.min(share, arm.tries ? most / arm.tries : 0);
      arm.tries *= scale;
      arm.wins *= scale;
    }
  }
}
