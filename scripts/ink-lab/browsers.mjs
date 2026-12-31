/**
 * 같은 풀이가 Node, Chrome, WebKit에서 끝자리까지 같은지 견준다. playwright-core가 있는 다른 폴더를 넘긴다.
 *   node scripts/ink-lab/browsers.mjs /다른/폴더
 * native는 engines/ink/exact.ts 대신 브라우저의 Math를 그대로 쓴 결과다.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire, stripTypeScriptTypes } from "node:module";
import { fileURLToPath } from "node:url";
const { chromium, webkit } = createRequire(process.argv[2] + "/x.js")("playwright-core");
const root = fileURLToPath(new URL("../..", import.meta.url));
const NATIVE = { "/engines/ink/exact.ts": "export const { sin, cos, tan, atan2, hypot } = Math;", "/engines/ink/exact-on.ts": "export const kept = {};" };

/** 저장 풀이와 안 그린 판, 만들어 낸 판을 끝까지 돌려 모든 물체의 자리를 한 숫자로 모은다. */
async function run(base) {
  const [{ LEVELS, DREAMS }, { play, make }, { decode }] = await Promise.all(["levels", "generate", "replay"].map((f) => import(`${base}/engines/ink/${f}.ts`)));
  const solutions = globalThis.SOLUTIONS ?? (await (await fetch("/engines/ink/solutions.json")).json());
  const story = [...LEVELS, ...DREAMS].flatMap((l) => [play(l, []), ...solutions[l.id].map((c) => play(l, decode(c, l)))]);
  const made = Array.from({ length: 100 }, (_, i) => make((i + 1) * 7919, 1 + (i % 20))).map((m) => play(m.level, m.solution));
  return [...story, ...made].map((s) => ({ print: s.print(), won: s.status === "won", tick: s.end, at: s.octos.map((o) => [o.thing.body.getPosition().x, o.thing.body.getPosition().y]) }));
}
async function visit(browser, native) {
  const page = await browser.newPage();
  await page.route("http://ink.test/**", (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/") return route.fulfill({ contentType: "text/html", body: '<script type="importmap">{"imports":{"planck":"/node_modules/planck/dist/planck.mjs"}}</script>' });
    const text = (native && NATIVE[path]) || readFileSync(root + path, "utf8");
    return route.fulfill({ contentType: path.endsWith("json") ? "application/json" : "text/javascript", body: path.endsWith(".ts") ? stripTypeScriptTypes(text) : text });
  });
  await page.goto("http://ink.test/");
  const out = await page.evaluate(`(${run})("")`);
  await page.close();
  return out;
}
globalThis.SOLUTIONS = JSON.parse(readFileSync(root + "/engines/ink/solutions.json", "utf8"));
const node = await run(root);
const [chrome, safari] = [await chromium.launch({ channel: "chrome" }), await webkit.launch()];
const agree = (a, b) => ({ runs: a.length, same: a.filter((s, i) => s.print === b[i].print).length, outcome: a.filter((s, i) => s.won === b[i].won && s.tick === b[i].tick).length, apart: Math.max(...a.flatMap((s, i) => s.at.map((p, k) => Math.hypot(p[0] - b[i].at[k][0], p[1] - b[i].at[k][1])))) });
const out = { machine: `Node ${process.version}, Chrome ${chrome.version()}, WebKit ${safari.version()}` };
const [c, s] = [await visit(chrome, false), await visit(safari, false)];
out.exact = { nodeChrome: agree(node, c), nodeWebKit: agree(node, s) };
out.native = { chromeWebKit: agree(await visit(chrome, true), await visit(safari, true)) };
await Promise.all([chrome.close(), safari.close()]);
writeFileSync(new URL("./results/browsers.json", import.meta.url), JSON.stringify(out, null, 1) + "\n");
console.log(JSON.stringify(out, null, 1));
