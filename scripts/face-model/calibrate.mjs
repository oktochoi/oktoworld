/**
 * 닮음 지수의 기준표(engines/face/calibration.ts)를 만든다.
 *
 *   node scripts/face-model/calibrate.mjs <features.jsonl> <rows.json>
 *
 * features.jsonl: 서비스와 같은 분석 코드로 뽑은 한 줄에 한 장짜리 기록
 *   {"n": 파일명, "k": 얼굴 수, "l": 특징점 478개를 편 배열(px), "e": 임베딩}
 * rows.json: [파일명, 인물 번호, 순번, 사진 조건, …] 목록
 * 데이터: willalexm/synthetic-identity-faces (CC BY 4.0, 모두 합성 인물)
 */
import { readFileSync, writeFileSync } from "node:fs";

const engine = new URL("../../engines/face/", import.meta.url);
const { cosineSimilarity } = await import(new URL("math.ts", engine).href);
const { frontalShape, layoutDistance, regionDistances } = await import(
  new URL("geometry.ts", engine).href
);

const [featuresPath, rowsPath] = process.argv.slice(2);
/** 사람들이 올릴 만한 사진만 쓴다. 옆모습, 적외선, 감시 카메라는 뺀다. */
const EVERYDAY =
  /base|webcam|dim room|city|smile|clear glasses|window|30 deg|hairstyle|frown|harsh/;
const PAIRS = 20_000;

const rows = new Map(
  JSON.parse(readFileSync(rowsPath, "utf8")).map((row) => [row[0], row]),
);
const faces = readFileSync(featuresPath, "utf8")
  .trim()
  .split("\n")
  .map((line) => JSON.parse(line))
  .filter(({ n, k }) => k && EVERYDAY.test(rows.get(n)[3]))
  .map(({ n, l, e }) => {
    const points = [];
    for (let i = 0; i < l.length; i += 3) {
      points.push({ x: l[i], y: l[i + 1], z: l[i + 2] });
    }
    return { person: rows.get(n)[1], embedding: e, shape: frontalShape(points) };
  });

const compare = (a, b) => ({
  embedding: cosineSimilarity(a.embedding, b.embedding),
  ...regionDistances(a.shape, b.shape),
  layout: layoutDistance(a.shape, b.shape),
});

// 다시 돌려도 같은 표가 나오게 난수의 시작값을 고정한다.
let seed = 7;
const random = () => {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
};
const pick = () => faces[Math.floor(random() * faces.length)];

const different = [];
while (different.length < PAIRS) {
  const a = pick();
  const b = pick();
  if (a.person !== b.person) different.push(compare(a, b));
}
const same = [];
for (let i = 0; i < faces.length; i++) {
  for (let j = i + 1; j < faces.length; j++) {
    if (faces[i].person === faces[j].person) same.push(compare(faces[i], faces[j]));
  }
}

const quantiles = (values) => {
  const sorted = [...values].sort((a, b) => a - b);
  return Array.from({ length: 101 }, (_, i) =>
    Number(sorted[Math.round((i / 100) * (sorted.length - 1))].toFixed(4)),
  );
};
/** 같은 사람 쌍이 다른 사람 쌍보다 가깝게 나올 확률(AUC). 0.5면 구분하지 못한다. */
const auc = (near, far) => {
  const all = [...near.map((v) => [v, 1]), ...far.map((v) => [v, 0])].sort(
    (a, b) => a[0] - b[0],
  );
  let ranks = 0;
  all.forEach(([, isNear], index) => {
    if (isNear) ranks += index + 1;
  });
  return 1 - (ranks - (near.length * (near.length + 1)) / 2) / (near.length * far.length);
};
const histogram = (values) => {
  const bins = Array(29).fill(0);
  for (const v of values) bins[Math.floor((v + 0.4) / 0.05)]++;
  return bins.map((count) => Number(((count / values.length) * 100).toFixed(2)));
};

const keys = Object.keys(different[0]);
const table = Object.fromEntries(
  keys.map((key) => [key, quantiles(different.map((pair) => pair[key]))]),
);
const separation = Object.fromEntries(
  keys.map((key) => {
    const sign = key === "embedding" ? -1 : 1;
    const read = (pairs) => pairs.map((pair) => pair[key] * sign);
    return [key, Number(auc(read(same), read(different)).toFixed(3))];
  }),
);

writeFileSync(
  new URL("calibration.ts", engine),
  `/**
 * scripts/face-model/calibrate.mjs가 만든 기준표. 손으로 고치지 않는다.
 * 합성 인물 ${new Set(faces.map((f) => f.person)).size}명의 사진 ${faces.length.toLocaleString("en")}장에서 뽑은 서로 다른 두 사람 ${PAIRS.toLocaleString("en")}쌍의 분포다.
 * 데이터: willalexm/synthetic-identity-faces (CC BY 4.0)
 */

/** 작은 값부터 0%, 1%, …, 100% 자리의 값. embedding은 코사인, 나머지는 모양 거리다. */
export const DIFFERENT_PEOPLE = ${JSON.stringify(table)} as const;

/** 같은 사람 ${same.length.toLocaleString("en")}쌍과 다른 사람을 얼마나 잘 구분하는지(AUC). 0.5면 구분하지 못한다. */
export const SEPARATION = ${JSON.stringify(separation)} as const;
`,
);
writeFileSync(
  new URL("../../features/articles/face-distribution.ts", import.meta.url),
  `/**
 * scripts/face-model/calibrate.mjs가 만든 코사인 유사도 분포(%).
 * -0.4부터 0.05 간격이다. 데이터: willalexm/synthetic-identity-faces (CC BY 4.0)
 */
export const BIN_START = -0.4;
export const BIN_WIDTH = 0.05;
export const DIFFERENT = ${JSON.stringify(histogram(different.map((p) => p.embedding)))};
export const SAME = ${JSON.stringify(histogram(same.map((p) => p.embedding)))};
`,
);
console.log({ faces: faces.length, same: same.length, separation });
