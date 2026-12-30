import assert from "node:assert/strict";
import { describe, it } from "node:test";

const at = (name) => import(`../engines/face/${name}.ts`);
const { cosineSimilarity, euclideanDistance, norm, normalize } = await at("math");
const { REFERENCE, alignmentFor, applySimilarity, fitSimilarity, invert, toModelInput, warpFace } =
  await at("align");
const { estimatePose, frontalShape, regionDistances, shapeDistance } = await at("geometry");
const { keypoints } = await at("landmarks");
const { canCompareShape, compareFaces, indexFromCosine, percentile } = await at("score");
const { checkQuality, isBlocking } = await at("quality");
const { searchGallery } = await at("gallery");

const close = (actual, expected, tolerance = 1e-6) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} ≠ ${expected}`);

/** 정면을 보는 얼굴 모양의 점 478개. 자리를 아는 점만 정하고 나머지는 타원에 흩는다. */
function face({ scale = 100, x = 200, y = 200, mouth = 0.35 } = {}) {
  const points = Array.from({ length: 478 }, (_, i) => {
    const angle = (i * 2.399963) % (Math.PI * 2);
    const radius = Math.sqrt(i / 478);
    return { x: Math.cos(angle) * radius * 0.7, y: Math.sin(angle) * radius, z: 0 };
  });
  const put = (index, px, py, pz = 0) => (points[index] = { x: px, y: py, z: pz });
  put(234, -0.7, -0.1, 0.4);
  put(454, 0.7, -0.1, 0.4);
  put(10, 0, -1);
  put(152, 0, 1);
  put(33, -0.45, -0.25);
  put(133, -0.18, -0.25);
  put(362, 0.18, -0.25);
  put(263, 0.45, -0.25);
  put(1, 0, 0.1, -0.2);
  put(61, -mouth / 2, 0.45);
  put(291, mouth / 2, 0.45);
  return points.map((p) => ({ x: p.x * scale + x, y: p.y * scale + y, z: p.z * scale }));
}
const turn = (points, degrees) => {
  const r = (degrees * Math.PI) / 180;
  return points.map((p) => ({
    x: 200 + (p.x - 200) * Math.cos(r) + p.z * Math.sin(r),
    y: p.y,
    z: -(p.x - 200) * Math.sin(r) + p.z * Math.cos(r),
  }));
};
const flat = (value, size = 400) => ({
  data: new Uint8ClampedArray(size * size * 4).fill(value),
  width: size,
  height: size,
});

describe("벡터", () => {
  it("코사인은 크기를 무시하고 방향만 본다", () => {
    close(cosineSimilarity([1, 2, 3], [10, 20, 30]), 1);
    close(cosineSimilarity([1, 0], [0, 5]), 0);
    close(cosineSimilarity([1, 1], [-1, -1]), -1);
  });
  it("길이를 1로 맞추면 거리의 제곱은 2 - 2cos이다", () => {
    const a = normalize([3, -1, 2, 5]);
    const b = normalize([1, 4, -2, 0.5]);
    close(norm(a), 1);
    close(euclideanDistance(a, b) ** 2, 2 - 2 * cosineSimilarity(a, b));
  });
  it("방향이 없거나 길이가 다른 벡터는 거절한다", () => {
    assert.throws(() => normalize([0, 0]), RangeError);
    assert.throws(() => cosineSimilarity([0, 0], [1, 0]), RangeError);
    assert.throws(() => cosineSimilarity([1], [1, 0]), RangeError);
  });
});

describe("정렬", () => {
  it("알고 있는 회전·크기·이동을 되찾는다", () => {
    const truth = { a: 1.2, b: 0.5, tx: 7, ty: -3 };
    const from = [{ x: 0, y: 0 }, { x: 5, y: 1 }, { x: 2, y: 8 }];
    const found = fitSimilarity(from, from.map((p) => applySimilarity(truth, p)));
    for (const key of Object.keys(truth)) close(found[key], truth[key]);
    const back = applySimilarity(invert(truth), applySimilarity(truth, { x: 9, y: 4 }));
    close(back.x, 9);
    close(back.y, 4);
  });
  it("기울어진 얼굴의 눈을 수평으로 놓는다", () => {
    const tilt = { a: Math.cos(0.5), b: Math.sin(0.5), tx: 30, ty: 10 };
    const points = face().map((p) => ({ ...applySimilarity(tilt, p), z: p.z }));
    const transform = alignmentFor(points);
    const [left, right] = keypoints(points).map((p) => applySimilarity(transform, p));
    // 모델의 기준 자리가 좌우로 조금 어긋나 있어 0.5px까지는 같다고 본다.
    close(left.y, right.y, 0.5);
    close((left.x + right.x) / 2 / 128, (REFERENCE[0][0] + REFERENCE[1][0]) / 2, 0.02);
  });
  it("픽셀을 제자리에서 읽고 사진 밖은 검게 둔다", () => {
    const image = flat(200, 40);
    const inside = warpFace(image, { a: 1, b: 0, tx: 0, ty: 0 }, 40);
    assert.equal(inside.data[(20 * 40 + 20) * 4], 200);
    const outside = warpFace(image, { a: 1, b: 0, tx: 100, ty: 0 }, 40);
    assert.equal(outside.data[0], 0);
  });
  it("모델 입력은 파랑이 먼저고 좌우를 뒤집을 수 있다", () => {
    const image = { data: new Uint8ClampedArray([1, 2, 3, 255, 4, 5, 6, 255]), width: 2, height: 1 };
    assert.deepEqual([...toModelInput(image)], [3, 6, 2, 5, 1, 4]);
    assert.deepEqual([...toModelInput(image, true)], [6, 3, 5, 2, 4, 1]);
  });
});

describe("모양", () => {
  it("위치와 크기가 달라도 같은 얼굴이면 거리가 0이다", () => {
    const a = frontalShape(face());
    const b = frontalShape(face({ scale: 37, x: 900, y: 40 }));
    close(shapeDistance(a, b), 0);
  });
  it("고개를 돌린 각도를 읽고, 돌려도 모양을 되찾는다", () => {
    close(Math.abs(estimatePose(turn(face(), 30)).yaw), 30, 0.5);
    close(estimatePose(face()).roll, 0, 0.5);
    close(shapeDistance(frontalShape(face()), frontalShape(turn(face(), 30))), 0, 1e-6);
  });
  it("입만 달라지면 입의 거리만 커진다", () => {
    const d = regionDistances(frontalShape(face()), frontalShape(face({ mouth: 0.6 })));
    assert.ok(d.mouth > 0.01);
    assert.ok(d.contour < d.mouth / 5);
  });
});

describe("닮음 지수", () => {
  it("표에서 자리를 찾고 사이를 잇는다", () => {
    const table = [0, 10, 20, 30, 40];
    assert.equal(percentile(table, -5), 0);
    assert.equal(percentile(table, 25), 62.5);
    assert.equal(percentile(table, 99), 100);
  });
  it("코사인이 커지면 줄지 않고 1~99를 벗어나지 않는다", () => {
    let last = 0;
    for (let cosine = -1; cosine <= 1; cosine += 0.01) {
      const index = indexFromCosine(cosine);
      assert.ok(index >= last && index >= 1 && index <= 99);
      last = index;
    }
    assert.equal(last, 99);
  });
  it("고개가 많이 돌아가면 부위별 값을 만들지 않는다", () => {
    const features = (points) => ({
      embedding: [1, 0],
      shape: frontalShape(points),
      pose: estimatePose(points),
    });
    const front = features(face());
    assert.equal(compareFaces(front, front).parts.eyes, 99);
    assert.ok(!canCompareShape(features(turn(face(), 40)).pose));
    assert.equal(compareFaces(front, features(turn(face(), 40))).parts, null);
  });
});

describe("사진 상태", () => {
  const issues = (image, points) => checkQuality(image, points).issues;
  it("작은 얼굴과 어두운 얼굴을 막는다", () => {
    assert.ok(issues(flat(120), face({ scale: 12 })).includes("too-small"));
    assert.ok(issues(flat(3), face()).includes("too-dark"));
    assert.ok(issues(flat(15), face()).includes("dark"));
    assert.ok(isBlocking("too-dark") && !isBlocking("dark"));
  });
  it("옆모습, 잘린 얼굴, 흐린 얼굴을 알아챈다", () => {
    assert.ok(issues(flat(120), turn(face(), 70)).includes("too-turned"));
    assert.ok(issues(flat(120), turn(face(), 35)).includes("turned"));
    assert.ok(issues(flat(120), face({ x: 20 })).includes("cut-off"));
    assert.ok(issues(flat(120), face()).includes("blurry"));
  });
});

describe("여러 얼굴과 비교", () => {
  const person = (id, groups, expiresAt) => ({
    id, name: id, groups, permission: { source: "s", license: "l", consentedAt: "2026-01-01", expiresAt },
  });
  const gallery = {
    model: "m",
    dimensions: 2,
    people: [person("a", ["배우"]), person("b", ["가수"]), person("c", ["가수"], "2026-02-01")],
    vectors: new Float32Array([1, 0, 0, 1, 0.6, 0.8]),
  };
  const now = Date.parse("2026-06-01");
  it("가까운 순서로 고르고 기한이 지난 사람은 뺀다", () => {
    const ids = searchGallery(gallery, [0.6, 0.8], { model: "m", now }).map((m) => m.person.id);
    assert.deepEqual(ids, ["b", "a"]);
    assert.equal(searchGallery(gallery, [1, 0], { model: "m", group: "가수", now })[0].person.id, "b");
  });
  it("다른 모델의 벡터는 거절한다", () => {
    assert.throws(() => searchGallery(gallery, [1, 0], { model: "x" }), RangeError);
  });
});
