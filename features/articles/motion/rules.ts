import { accumulate, freezeThreshold } from "@/engines/vision/motion-profile";
import { mad, mean, median, standardDeviation } from "@/engines/vision/robust";

/** 움직였다고 볼 기준을 정하는 방법들. scripts/motion-lab과 같은 식이다. */
export const RULES = [
  { id: "fixed", label: "고정 2%", threshold: () => 0.02 },
  {
    id: "sigma",
    label: "평균+3σ",
    threshold: (still: number[]) => mean(still) + 3 * standardDeviation(still),
  },
  {
    id: "mad",
    label: "중앙값+6·MAD",
    threshold: (still: number[]) => median(still) + 6 * 1.4826 * mad(still),
  },
  { id: "game", label: "게임의 기준", threshold: freezeThreshold },
] as const;
export type RuleId = (typeof RULES)[number]["id"];

export const FILTERS = [
  { id: "none", label: "한 장마다" },
  { id: "average", label: "이동 평균" },
  { id: "ema", label: "지수 이동 평균" },
  { id: "suspicion", label: "의심 쌓기" },
] as const;
export type FilterId = (typeof FILTERS)[number]["id"];

/** level은 기준의 몇 배인지. 장면마다 부르면 지금 움직이는 중인지 답한다. */
export function createFilter(id: FilterId) {
  const recent: number[] = [];
  let value = 0;
  return (level: number, dt: number) => {
    if (id === "none") return level > 1;
    if (id === "average") {
      recent.push(level);
      if (recent.length > 5) recent.shift();
      return mean(recent) > 1;
    }
    if (id === "ema") {
      value += 0.25 * (level - value);
      return value > 1;
    }
    value = accumulate(value, level, dt);
    return value >= 1;
  };
}

export function score(guesses: readonly boolean[], truth: readonly boolean[]) {
  let tp = 0;
  let fp = 0;
  let fn = 0;
  guesses.forEach((guess, i) => {
    if (guess && truth[i]) tp++;
    else if (guess) fp++;
    else if (truth[i]) fn++;
  });
  return { tp, fp, fn, precision: tp / (tp + fp || 1), recall: tp / (tp + fn || 1) };
}
