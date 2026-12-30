/**
 * 닮음 지수의 기준표(engines/face/calibration.ts)를 만든다.
 *
 *   node scripts/face-model/calibrate.mjs <people.json> <features.jsonl> <rows.json> [<features> <rows> …]
 *
 * people.json: {인물 번호: 인물 설명}. 기준으로 쓸 사람만 넣는다.
 * features.jsonl: 서비스와 같은 분석 코드로 뽑은 한 줄에 한 장짜리 기록
 *   {"n": 파일명, "k": 얼굴 수, "l": 특징점 478개를 편 배열(px), "e": 임베딩}
 * rows.json: [파일명, 인물 번호, 순번, 사진 조건, …] 목록
 * 데이터: willalexm/synthetic-identity-faces (CC BY 4.0, 모두 합성 인물)
 *
 * 기준은 동아시아인으로 설명된 합성 인물이다. 모델은 인종이 같은 사람끼리를 더
 * 가깝게 보기 때문에, 여러 인종을 섞은 기준을 쓰면 한국인 두 명은 닮지 않아도
 * 높은 점수가 나온다.
 */
import { readFileSync, writeFileSync } from "node:fs";

const engine = new URL("../../engines/face/", import.meta.url);
const { cosineSimilarity } = await import(new URL("math.ts", engine).href);
const { frontalShape, layoutDistance, regionDistances } = await import(
  new URL("geometry.ts", engine).href
);

const [peoplePath, ...sources] = process.argv.slice(2);
const people = JSON.parse(readFileSync(peoplePath, "utf8"));
/** 사람들이 올릴 만한 사진만 쓴다. 옆모습, 적외선, 감시 카메라는 뺀다. */
const EVERYDAY =
  /base|webcam|dim room|city|smile|clear glasses|window|30 deg|hairstyle|frown|harsh/;
const PAIRS = 20_000;

const faces = [];
for (let i = 0; i < sources.length; i += 2) {
  const rows = new Map(
    JSON.parse(readFileSync(sources[i + 1], "utf8")).map((row) => [row[0], row]),
  );
  for (const line of readFileSync(sources[i], "utf8").trim().split("\n")) {
    const { n, k, l, e } = JSON.parse(line);
    const [, person, , condition] = rows.get(n);
    if (!k || !people[person] || !EVERYDAY.test(condition)) continue;
    const points = [];
    for (let j = 0; j < l.length; j += 3) {
      points.push({ x: l[j], y: l[j + 1], z: l[j + 2] });
    }
    faces.push({ name: n, person, embedding: e, shape: frontalShape(points) });
  }
}

// 분석한 순서가 달라도 같은 쌍을 뽑는다.
faces.sort((a, b) => (a.name < b.name ? -1 : 1));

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
const byGender = { same: [], mixed: [] };
const gender = ({ person }) => /\b(woman|man)\b/.exec(people[person])?.[1];
while (different.length < PAIRS) {
  const a = pick();
  const b = pick();
  if (a.person === b.person) continue;
  const pair = compare(a, b);
  different.push(pair);
  byGender[gender(a) === gender(b) ? "same" : "mixed"].push(pair.embedding);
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
 * 동아시아인으로 설명된 합성 인물 ${new Set(faces.map((f) => f.person)).size}명의 사진 ${faces.length.toLocaleString("en")}장에서 뽑은 서로 다른 두 사람 ${PAIRS.toLocaleString("en")}쌍의 분포다.
 * 데이터: willalexm/synthetic-identity-faces (CC BY 4.0)
 */

export const BASIS = { people: ${new Set(faces.map((f) => f.person)).size}, photos: ${faces.length} } as const;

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
const at = (values, p) => [...values].sort((a, b) => a - b)[Math.floor(p * values.length)];
for (const [name, values] of Object.entries(byGender)) {
  console.log(name, values.length, [0.05, 0.25, 0.5, 0.75, 0.95, 0.99].map((p) => at(values, p).toFixed(3)).join(" "));
}
console.log({ people: new Set(faces.map((f) => f.person)).size, faces: faces.length, same: same.length, separation });
