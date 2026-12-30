import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { catalog } from "../content/catalog.ts";
import { searchItems } from "../lib/catalog/search.ts";
import {
  selectHome,
  selectNext,
  selectPublished,
  selectRelated,
} from "../lib/catalog/select.ts";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const key = ({ category, slug }) => `${category}/${slug}`;

const entry = (overrides) => ({
  category: "tests",
  slug: "a",
  title: "제목",
  summary: "",
  tags: [],
  technologies: [],
  artwork: "hue",
  status: "published",
  publishedAt: "2026-01-01T00:00:00Z",
  ...overrides,
});

describe("출시 콘텐츠 등록", () => {
  const keys = catalog.map(key);

  it("주소가 겹치지 않고 형식에 맞는다", () => {
    assert.equal(new Set(keys).size, keys.length);
    for (const { slug } of catalog) assert.match(slug, /^[a-z0-9]+(-[a-z0-9]+)*$/);
  });

  it("날짜가 올바르고 샘플이 섞이지 않았다", () => {
    for (const item of catalog) {
      assert.ok(!Number.isNaN(Date.parse(item.publishedAt)), key(item));
      assert.ok(!item.sample, key(item));
    }
  });

  it("관련 콘텐츠가 실제로 있다", () => {
    for (const item of catalog) {
      for (const target of item.related ?? []) {
        assert.ok(keys.includes(target), `${key(item)} → ${target}`);
        assert.notEqual(target, key(item));
      }
    }
  });

  it("본문과 실행 화면이 연결돼 있다", () => {
    const bodies = read("../content/bodies.ts");
    const runtimes = read("../features/runtimes.tsx");
    for (const item of catalog) {
      const file = new URL(`../content/${key(item)}.mdx`, import.meta.url);
      assert.ok(existsSync(file), `본문 없음: ${key(item)}`);
      assert.ok(bodies.includes(`"${key(item)}"`), `본문 미연결: ${key(item)}`);
      if (item.category !== "articles") {
        assert.ok(item.howTo?.length, `하는 방법 없음: ${key(item)}`);
        assert.ok(
          runtimes.includes(`"${key(item)}"`),
          `실행 화면 미연결: ${key(item)}`,
        );
      }
    }
  });
});

describe("공개 조건", () => {
  it("초안, 보관, 예약 항목을 빼고 최신순으로 정렬한다", () => {
    const now = Date.parse("2026-06-01T00:00:00Z");
    const result = selectPublished(
      [
        entry({ slug: "old" }),
        entry({ slug: "draft", status: "draft" }),
        entry({ slug: "archived", status: "archived" }),
        entry({ slug: "future", publishedAt: "2026-07-01T00:00:00Z" }),
        entry({ slug: "new", publishedAt: "2026-05-01T00:00:00Z" }),
      ],
      now,
    );
    assert.deepEqual(result.map(({ slug }) => slug), ["new", "old"]);
  });
});

describe("관련 콘텐츠", () => {
  it("한쪽에만 적은 연결을 양쪽에서 찾는다", () => {
    const test = entry({ slug: "t", related: ["articles/x"] });
    const article = entry({ category: "articles", slug: "x" });
    assert.deepEqual(selectRelated([test, article], test), [article]);
    assert.deepEqual(selectRelated([test, article], article), [test]);
  });
});

describe("연결 창", () => {
  it("출시 콘텐츠마다 글과 체험이 짝을 이루고 이유를 적었다", () => {
    for (const item of catalog) {
      const { pairs, more } = selectNext(catalog, item);
      assert.ok(pairs.length, `짝 없음: ${key(item)}`);
      for (const pair of pairs) {
        assert.notEqual(
          pair.category === "articles",
          item.category === "articles",
          key(item),
        );
        assert.ok(!more.includes(pair), key(item));
      }
      assert.ok(item.bridge, `연결 문장 없음: ${key(item)}`);
      assert.ok(!more.includes(item), key(item));
    }
  });

  it("태그만 겹치는 글은 짝으로 삼지 않는다", () => {
    const test = entry({ slug: "t", tags: ["시간"] });
    const article = entry({ category: "articles", slug: "x", tags: ["시간"] });
    const next = selectNext([test, article], test);
    assert.deepEqual(next.pairs, []);
    assert.deepEqual(next.more, [article]);
  });
});

describe("홈 구성", () => {
  it("한 콘텐츠를 두 섹션에 넣지 않는다", () => {
    const entries = Array.from({ length: 30 }, (_, index) =>
      entry({
        slug: `s${index}`,
        category: ["games", "tests", "tools", "articles"][index % 4],
        featuredOrder: index % 5 === 0 ? index : undefined,
      }),
    );
    const home = selectHome(entries);
    const shown = [
      home.featured,
      ...home.recommended,
      ...home.fresh,
      ...home.byCategory.flatMap((section) => section.entries),
      ...home.articles,
    ].map(key);
    assert.equal(new Set(shown).size, shown.length);
    assert.equal(home.all.length, 0);
    assert.equal(home.recommended.length, 4);
    assert.equal(home.fresh.length, 4);
  });

  it("콘텐츠가 적으면 나머지를 한 목록에 모은다", () => {
    const article = entry({ category: "articles", slug: "x" });
    const test = entry({ slug: "t" });
    const home = selectHome([article, test]);
    assert.equal(home.featured, test);
    assert.deepEqual(home.all, [article]);
    assert.equal(home.recommended.length + home.articles.length, 0);
  });

  it("비어 있어도 오류가 나지 않는다", () => {
    assert.equal(selectHome([]).featured, null);
  });
});

describe("검색", () => {
  const item = (overrides) => ({
    category: "tests",
    categoryLabel: "테스트",
    href: "/",
    title: "",
    summary: "",
    tags: [],
    ...overrides,
  });
  const items = [
    item({ title: "시계 이야기", tags: ["반응속도"], category: "articles" }),
    item({ title: "반응속도 테스트" }),
  ];

  it("띄어쓰기와 대소문자를 구분하지 않고 제목 일치를 앞에 둔다", () => {
    const titles = searchItems(items, "반응속도").map(({ title }) => title);
    assert.deepEqual(titles, ["반응속도 테스트", "시계 이야기"]);
    assert.equal(searchItems([item({ tags: ["JavaScript"] })], "javascript").length, 1);
    assert.equal(searchItems([item({ title: "시간 측정" })], "시간측정").length, 1);
  });

  it("단어를 모두 포함하고 카테고리에 맞는 항목만 남긴다", () => {
    assert.equal(searchItems(items, "반응속도 없는말").length, 0);
    assert.equal(searchItems(items, "반응속도", "articles").length, 1);
    assert.equal(searchItems(items, "  ").length, 2);
  });
});
