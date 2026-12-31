/**
 * 모든 체험이 같은 길을 지나는지 진짜 브라우저로 본다.
 * 진입, 준비, 시작, 조작, 멈춤, 이어 하기, 다시 시작, 결과, 나가기, 홈으로 가기, 되돌아오기.
 * 제품에는 검사용 손잡이가 없으므로 화면에 보이는 단추와 자판만 쓴다.
 *
 * OUT=<결과.json>과 SHOTS=<폴더>를 주면 값과 결과 화면을 남긴다.
 * PLAYWRIGHT=<playwright-core 폴더> BASE=http://localhost:3111 node scripts/flow/browser.mjs [너비x높이] [게임,게임…]
 */
import { writeFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT ?? "playwright-core");
const BASE = process.env.BASE ?? "http://localhost:3000";
const [width, height] = (process.argv[2] ?? "1366x768").split("x").map(Number);
const only = process.argv[3]?.split(",");
const touch = width < 1000;

/** start: 차례로 누를 단추. keys: 놀이 중에 누를 자판. end: 가만히 두거나 틀려서 끝까지 갈 수 있는 시간(초). */
const GAMES = {
  "games/sequence-memory": { start: [/^시작/], end: 20, lose: "stars" },
  "games/dont-blink": { start: [/카메라 없이/], keys: ["Space"], end: 40 },
  "games/dont-move": { start: [/카메라 없이/, /^시작하기$/], hold: "Space", end: 40 },
  "games/maze": { start: [/1단계 시작/], keys: ["ArrowRight", "ArrowDown"], end: 45 },
  "games/echo": { start: [/^시작$/], keys: ["ArrowRight", "ArrowLeft"], end: 40, idle: true },
  "games/night-shift": { start: [/근무 시작/], keys: ["ArrowRight"] },
  "games/nemesis": { start: [/전투 시작/], keys: ["KeyD"], end: 45, idle: true },
  "games/laser-escape": { start: [/카메라 없이|키보드/], keys: ["ArrowRight"], end: 45, idle: true },
  "games/airport-security": { start: [/첫 출근하기/, /^근무 시작$/] },
  "games/dont-scream": { start: [/^마이크 없이$/, /마이크 없이 시작/], keys: ["KeyW"] },
  "games/time-thief": { start: [/미술관에 들어가기/], keys: ["KeyD"] },
  "games/ink-hero": { start: [/시작|그리기/] },
  "lab/gravity": { start: [/미션 시작/] },
  "lab/evolution": { start: [/진화 시작/] },
  "tests/reaction-time": { start: [/눌러서|시작/] },
};

const browser = await chromium.launch({ channel: "chrome", args: ["--use-angle=metal", "--enable-gpu", "--mute-audio"] });
const rows = [];
const run = async (path, plan) => {
  const context = await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch });
  const page = await context.newPage();
  const row = { path, size: `${width}x${height}`, errors: [] };
  page.on("console", (m) => m.type() === "error" && row.errors.push(m.text().slice(0, 160)));
  page.on("pageerror", (e) => row.errors.push(e.message));
  const stage = page.locator(".game-shell");
  const button = (name) => stage.getByRole("button", { name }).first();
  const filled = () => stage.evaluate((node) => { const r = node.firstElementChild.getBoundingClientRect(); return node.hasAttribute("data-immersed") && r.width >= innerWidth - 1 && r.height >= innerHeight - 1; });
  const settle = (ms) => page.waitForTimeout(ms);
  try {
    const response = await page.goto(`${BASE}/${path}`);
    if (response.status() === 404) return;
    const began = Date.now();
    await button(plan.start[0]).waitFor({ timeout: 15000 });
    row.ready = Date.now() - began;
    row.clicks = plan.start.length;
    for (const name of plan.start) await button(name).click();
    await settle(2600);
    row.immersed = await filled();
    const press = async (ms) => {
      for (let t = 0, i = 0; plan.keys && t < ms; t += 260, i++) {
        const key = plan.keys[i % plan.keys.length];
        await page.keyboard.down(key);
        await settle(200);
        await page.keyboard.up(key);
        await settle(60);
      }
    };
    await press(1200);
    const pause = button(/^(일시정지|잠시 멈추기|멈추기|잠깐 멈추기|멈춤)$/);
    if (await pause.count()) {
      // 마우스를 잡아 둔 게임은 단추 대신 Esc로 멈춘다.
      if (await page.evaluate(() => !!document.pointerLockElement)) await page.keyboard.press("Escape");
      else await pause.click();
      await settle(300);
      const resume = button(/이어서|계속|재생|움직이기|돌아가기/);
      row.pause = await resume.isVisible();
      if (row.pause) {
        await resume.click();
        await settle(600);
        row.resume = !(await button(/이어서 하기|계속하기|돌아가기/).isVisible());
      }
    } else row.pause = "단추 없음";
    if (plan.end) {
      const over = button(/다시 하기|다시 도전|한 번 더|다시 싸우기|다시 시작|같은 미로|다시 해 보기|복수/);
      const until = Date.now() + plan.end * 1000;
      while (Date.now() < until && !(await over.isVisible())) {
        if (plan.lose === "stars") await stage.getByRole("button", { name: /별/ }).first().click({ timeout: 300 }).catch(() => {});
        else if (plan.hold) await page.keyboard.down(plan.hold);
        else if (!plan.idle) await press(300);
        const skip = button(/^건너뛰기$/);
        if (await skip.isVisible()) await skip.click().catch(() => {});
        await settle(400);
      }
      row.result = await over.isVisible();
      if (row.result) {
        await settle(700);
        if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/end-${path.split("/")[1]}-${width}.png` });
        row.retryLabel = (await over.innerText()).trim();
        const box = await over.boundingBox();
        row.retrySeen = box.y >= 0 && box.y + box.height <= height;
        await over.click();
        await settle(1200);
        row.retry = !(await over.isVisible());
      }
    }
    const leave = button("게임 화면 나가기");
    row.leave = await leave.isVisible();
    if (await page.evaluate(() => !!document.pointerLockElement)) {
      await page.keyboard.press("Escape");
      await settle(400);
    }
    if (row.leave) await leave.click();
    await settle(500);
    row.left = !(await stage.evaluate((node) => node.hasAttribute("data-immersed")));
    await page.locator("header a[href='/']").first().click();
    await page.waitForURL(`${BASE}/`);
    await page.goBack();
    await stage.waitFor();
    await settle(500);
    // 돌아왔을 때 보이는 단추가 실제로 놀이를 잇거나 새로 시작하는지 본다.
    const again = button(/이어서|자리로|계속하기|일째 출근|눌러서|이어서 해요/);
    const enter = (await again.isVisible()) ? [again] : plan.start.map((name) => button(name));
    row.backLabel = (await enter[0].innerText({ timeout: 3000 })).replace(/\s+/g, " ").slice(0, 24);
    for (const one of enter) await one.click({ timeout: 3000 });
    await settle(1500);
    row.back = await filled();
  } catch (error) {
    row.failed = error.message.split("\n")[0];
  }
  await context.close();
  rows.push(row);
  console.log(JSON.stringify(row));
};
const queue = Object.entries(GAMES).filter(([path]) => !only || only.includes(path.split("/")[1]));
await Promise.all(Array.from({ length: 5 }, async () => { for (let next; (next = queue.shift()); ) await run(...next); }));
await browser.close();
if (process.env.OUT) writeFileSync(process.env.OUT, JSON.stringify(rows, null, 1));
