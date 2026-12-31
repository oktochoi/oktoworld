import type { Order } from "./pilot.ts";

/** 층마다의 풀이를 말로 적은 것. 이것을 한 걸음씩의 입력으로 바꿔 solutions.ts에 남긴다. */
export const ROUTES: Record<string, readonly Order[]> = {
  "01": [{ go: "g" }, { go: "X" }],
  "02": [{ go: "g" }, { slip: "X" }],
  "03": [{ go: "a" }, { wait: 120 }, { back: 200 }, { go: "b" }, { until: "ab" }, { go: "g" }, { go: "X" }],
  "04": [{ go: [3.5, 4.5] }, { go: [8.6, 6.5] }, { wait: 32 }, { go: [4.5, 8.9] }, { back: 300 }, { go: [2.5, 3.5] }, { wait: 250 }, { slip: "g", alarm: 0.9 }, { go: "X" }],
  "05": [{ go: "s" }, { act: true }, { back: 240 }, { go: [1.5, 8.5] }, { until: "s" }, { go: "g" }, { go: "X" }],
  "06": [{ go: [3.5, 1.5] }, { gap: "A" }, { go: [7.5, 1.5] }, { gap: "B" }, { go: [12.3, 1.5] }, { gap: "C" }, { go: [14.6, 2.5] }, { go: [14.6, 6.5] }, { gap: "C" }, { go: [11.3, 6.5] }, { gap: "E" }, { go: [6.5, 5.5] }, { gap: "F" }, { go: [1.5, 7.5] }, { go: "p" }, { wait: 170 }, { back: 200 }, { go: [9.3, 9.5] }, { until: "p" }, { go: "g" }, { go: "X" }],
  "07": [{ slip: "X", via: "g" }],
  "08": [{ go: "a" }, { wait: 110 }, { back: 300 }, { go: "b" }, { wait: 110 }, { back: 300 }, { go: [7.5, 8.4] }, { until: "ab" }, { go: [7.5, 10.4] }, { slip: "X", via: "g" }],
  "09": [{ go: "a" }, { wait: 200 }, { back: 290 }, { go: "P" }, { when: (s) => s.s[5] > 11.2 }, { to: [12.5, 3.5] }, { go: [12.6, 8.5] }, { when: (s) => s.dev(3, 2) > 11.4 }, { to: [11.4, 8.5] }, { when: (s) => s.s[5] < 6.8 }, { to: [5.4, 8.5] }, { go: "g" }, { go: "X" }],
  "10": [{ go: [5.5, 2.6] }, { act: true }, { act: true }, { act: true }, { go: [4.5, 5.5] }, { to: [4.9, 6.95] }, { act: true }, { act: true }, { act: true }, { until: "v" }, { go: "k" }, { slip: [10.5, 8.5] }, { to: [10.5, 8.7] }, { go: "g" }, { go: "X" }],
  "11": [{ go: [6.5, 2.5] }, { gap: "A" }, { go: "a" }, { wait: 90 }, { back: 300 }, { go: [9.3, 2.5] }, { gap: "B" }, { go: "b" }, { wait: 90 }, { back: 300 }, { go: "e" }, { until: "abe" }, { go: [7.5, 9.6] }, { slip: "X", via: "g" }],
  "13": [{ go: [3.5, 6.6] }, { to: [3.5, 4.35] }, { go: [5.5, 10.4] }, { act: true }, { act: true }, { act: true }, { go: [6.4, 11.5] }, { act: true }, { act: true }, { act: true }, { go: "a" }, { wait: 170 }, { back: 200 }, { go: [6.4, 3.5] }, { until: "qav" }, { go: "g" }, { go: "X" }],
  "12": [{ slip: [1.9, 1.9] }, { act: true }, { go: [14.6, 1.9] }, { when: (s) => s.guard(0, 3) === 4 }, { go: [13.5, 4.3] }, { when: (s) => s.dev(3, 4) > 0 && s.guard(0, 3) === 2 }, { go: [14.9, 1.9] }, { act: true }, { go: [8.5, 10.7] }, { go: "a" }, { wait: 140 }, { back: 300 }, { go: "b" }, { wait: 140 }, { back: 300 }, { go: [11.5, 11.5] }, { when: (s) => s.holds("ab") && s.guard(0, 3) === 5 }, { go: [8.5, 10.3] }, { act: true }, { go: "X" }],
};
