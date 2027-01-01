import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import { CHANNELS, SHORT_NAMES, shareLink, shortLinks } from "../lib/short-links.ts";

const catalog = readFileSync(new URL("../content/catalog.ts", import.meta.url), "utf8");
const published = [...catalog.matchAll(/category: "(\w+)",\s*slug: "([\w-]+)"/g)].map(([, c, s]) => `${c}/${s}`);

test("짧은 이름은 실제 콘텐츠로 가고, 글을 뺀 모든 체험에 하나씩 있다", () => {
  assert.deepEqual(Object.values(SHORT_NAMES).sort(), published.filter((k) => !k.startsWith("articles/")).sort());
});

test("짧은 주소가 이미 있는 주소를 가리지 않는다", () => {
  const first = new Set(shortLinks().map((l) => l.source.split("/")[1]));
  const taken = ["games", "tests", "tools", "ai", "lab", "articles"];
  for (const name of first) {
    assert.ok(!taken.includes(name), name);
    for (const place of ["app", "public"]) assert.ok(!existsSync(new URL(`../${place}/${name}`, import.meta.url)), name);
  }
});

test("채널마다 출처가 붙고, 직접 적은 출처는 덮지 않는다", () => {
  const links = shortLinks();
  for (const [short, source] of Object.entries(CHANNELS)) {
    const game = links.find((l) => l.source === `/${short}/blink`);
    assert.equal(game.destination, `/games/dont-blink?utm_source=${source}&utm_medium=social`);
    assert.equal(game.permanent, false);
  }
  const blink = links.filter((l) => l.source === "/blink");
  assert.equal(blink[0].has[0].key, "utm_source");
  assert.ok(!blink[0].destination.includes("utm"));
  assert.ok(blink[1].destination.includes("utm_source=short_link"));
});

test("공유 표시는 도전장의 값과 # 뒤를 지키며 붙는다", () => {
  const utm = "utm_source=share&utm_medium=social";
  assert.equal(shareLink("https://a.b/games/echo"), `https://a.b/games/echo?${utm}`);
  assert.equal(shareLink("https://a.b/x?draw=a%2Bb&v=1"), `https://a.b/x?draw=a%2Bb&v=1&${utm}`);
  assert.equal(shareLink("https://a.b/lab/gravity#u=zz"), `https://a.b/lab/gravity?${utm}#u=zz`);
});
