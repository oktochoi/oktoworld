/**
 * 촬영물에서 관절을 뽑아 글의 실험에 쓴다. 게임이 쓰는 것과 같은 Worker와 모델을 브라우저에서 돌린다.
 *   node scripts/laser-lab/capture.mjs <사이트 주소> <촬영물 폴더> [결과 파일]
 * 촬영물은 scripts/motion-lab/clips.json에 적힌 CC BY-SA 4.0 영상이며 저장소에 넣지 않는다.
 * playwright-core와 Chrome이 필요하다. 몸을 옮긴 실험은 그림을 통째로 밀어 참값을 안다.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createRequire } from "node:module";
const [, , base, folder, out = "scripts/laser-lab/results/joints.json"] = process.argv;
const { chromium } = createRequire(join(process.cwd(), "x.js"))(process.env.PLAYWRIGHT ?? "playwright-core");
const browser = await chromium.launch({ channel: "chrome", args: ["--use-angle=metal"] });
const page = await browser.newPage();
await page.route("**/__clip/*", (route) => route.fulfill({ contentType: "video/webm", body: readFileSync(join(folder, route.request().url().split("/").at(-1))) }));
await page.addInitScript(() => {
  const Real = window.Worker;
  window.Worker = class extends Real {
    constructor(url, options) {
      super(url, options);
      window.__made = [url, options];
    }
  };
  navigator.mediaDevices.getUserMedia = async () => document.createElement("canvas").captureStream(1);
});
await page.goto(`${base}/games/laser-escape`);
await page.getByRole("button", { name: "카메라로 시작" }).click();
await page.waitForFunction(() => window.__made);
await page.getByRole("button", { name: /취소|돌아가기/ }).click();

const result = await page.evaluate(async () => {
  const start = (delegate) =>
    new Promise((resolve) => {
      const worker = new Worker(...window.__made);
      const began = performance.now();
      let next = null;
      let at = 0;
      worker.onmessage = ({ data }) => {
        if (data.type === "ready") {
          resolve({
            init: performance.now() - began,
            stop: () => worker.terminate(),
            see: (frame) =>
              new Promise((done) => {
                next = done;
                worker.postMessage({ type: "detect", frame, at: (at += 33) }, [frame]);
              }),
          });
        } else if (data.type === "pose") next?.(data);
      };
      worker.postMessage({ type: "init", delegate });
    });
  const canvas = document.createElement("canvas");
  canvas.width = 640;
  canvas.height = 480;
  const c = canvas.getContext("2d", { willReadFrequently: true });
  const load = async (id) => {
    const v = document.createElement("video");
    v.muted = true;
    v.src = `/__clip/${id}.webm`;
    await new Promise((ok) => (v.onloadeddata = ok));
    return v;
  };
  const seek = (v, t) =>
    new Promise((ok) => {
      if (Math.abs(v.currentTime - t) < 1e-4) return ok();
      v.onseeked = ok;
      v.currentTime = t;
    });
  let salt = 1;
  const gauss = () => {
    // 되풀이해도 같은 잡음이 나오는 작은 난수
    salt = (salt * 48271) % 2147483647;
    const a = salt / 2147483647;
    salt = (salt * 48271) % 2147483647;
    return Math.sqrt(-2 * Math.log(a)) * Math.cos((2 * Math.PI * salt) / 2147483647);
  };
  const paint = (v, { dx = 0, dy = 0, zoom = 1, noise = 0, cover } = {}) => {
    c.fillStyle = "#777d84";
    c.fillRect(0, 0, 640, 480);
    const s = Math.max(640 / v.videoWidth, 480 / v.videoHeight) * zoom;
    const [w, h] = [v.videoWidth * s, v.videoHeight * s];
    c.drawImage(v, (640 - w) / 2 + dx, (480 - h) / 2 + dy, w, h);
    if (cover) {
      c.fillStyle = "#3a3f46";
      c.fillRect(...cover);
    }
    if (noise) {
      const image = c.getImageData(0, 0, 640, 480);
      const d = image.data;
      for (let i = 0; i < d.length; i += 4) {
        const n = gauss() * noise;
        d[i] += n;
        d[i + 1] += n;
        d[i + 2] += n;
      }
      c.putImageData(image, 0, 0);
    }
  };
  const shrink = (short = 256) => createImageBitmap(canvas, { resizeWidth: Math.round((short * 4) / 3), resizeHeight: short });
  // 게임이 쓰는 관절 15개만 남긴다. engines/laser/body.ts의 MODEL과 같다.
  const MODEL = [0, 7, 8, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28];
  const cut = (p) => p && MODEL.map((i) => [+p[i].x.toFixed(5), +p[i].y.toFixed(5), +p[i].visibility.toFixed(3), +p[i].presence.toFixed(3)]);
  const videos = {};
  for (const id of ["c04", "c06", "c07", "c08"]) videos[id] = await load(id);
  const all = { size: [640, 480], fps: 30 };

  // 1. 촬영물 그대로
  all.clips = {};
  for (const [id, v] of Object.entries(videos)) {
    const model = await start("CPU");
    const frames = [];
    for (let t = 0.01; t < v.duration - 0.05; t += 1 / 30) {
      await seek(v, t);
      paint(v);
      frames.push(cut((await model.see(await shrink())).pose));
    }
    model.stop();
    all.clips[id] = frames;
  }
  // 2. 그림을 통째로 밀어 참값을 아는 움직임. 단위는 그림의 화소.
  const path = [];
  for (let i = 0; i < 30 * 14; i++) {
    const t = i / 30;
    const dodge = (from, a) => {
      const k = Math.min(1, Math.max(0, (t - from) / 0.3));
      return a * k * k * (3 - 2 * k);
    };
    path.push(t < 4 ? 0 : t < 8 ? 70 * Math.sin((t - 4) * Math.PI) : dodge(8.6, 90) - dodge(9.8, 180) + dodge(11, 180) - dodge(12.2, 90));
  }
  all.path = path.map((x) => +x.toFixed(3));
  all.moved = {};
  for (const noise of [0, 8, 20]) {
    const model = await start("CPU");
    const v = videos.c06;
    const frames = [];
    for (let i = 0; i < path.length; i++) {
      // 가만히 있는 0.6초를 앞뒤로 오간다.
      const k = i % 34;
      await seek(v, 0.02 + (k < 17 ? k : 34 - k) / 30);
      paint(v, { dx: path[i], noise });
      frames.push(cut((await model.see(await shrink())).pose));
    }
    model.stop();
    all.moved[noise] = frames;
  }
  // 3. 가림, 거리, 입력 크기
  all.cover = {};
  const hold = videos.c06;
  for (const [name, cover] of Object.entries({ 그대로: null, "한쪽 팔꿈치부터 손": [385, 330, 150, 150], "입과 코": [225, 130, 90, 70], "얼굴 전체": [205, 40, 130, 170], "몸의 반쪽": [330, 0, 310, 480], "어깨 아래": [0, 245, 640, 235] })) {
    const model = await start("CPU");
    let last = null;
    await seek(hold, 0.2);
    for (let i = 0; i < 25; i++) {
      paint(hold, { cover });
      last = (await model.see(await shrink())).pose;
    }
    model.stop();
    all.cover[name] = cut(last);
  }
  all.zoom = {};
  for (const zoom of [1.4, 1, 0.7, 0.5, 0.35, 0.25]) {
    const model = await start("CPU");
    const frames = [];
    for (let i = 0; i < 90; i++) {
      const k = i % 34;
      await seek(hold, 0.02 + (k < 17 ? k : 34 - k) / 30);
      paint(hold, { zoom, noise: 8 });
      frames.push(cut((await model.see(await shrink())).pose));
    }
    model.stop();
    all.zoom[zoom] = frames;
  }
  all.speed = [];
  for (const delegate of ["CPU", "GPU"])
    for (const short of [128, 192, 256, 384, 480]) {
      const model = await start(delegate);
      const ms = [];
      let first = 0;
      await seek(hold, 0.2);
      for (let i = 0; i < 160; i++) {
        paint(hold, { dx: Math.sin(i / 9) * 30 });
        const r = await model.see(await shrink(short));
        if (i === 0) first = r.ms;
        if (i >= 10) ms.push(r.ms);
      }
      model.stop();
      ms.sort((a, b) => a - b);
      all.speed.push({ delegate, short, init: +model.init.toFixed(0), first: +first.toFixed(1), mean: +(ms.reduce((a, b) => a + b) / ms.length).toFixed(2), p95: +ms[Math.floor(ms.length * 0.95)].toFixed(2) });
    }
  return all;
});
await browser.close();
writeFileSync(out, JSON.stringify(result));
console.log(JSON.stringify(result.speed, null, 0));
for (const [name, p] of Object.entries(result.cover)) console.log(name, p && [0, 3, 4, 5, 6, 7, 8].map((i) => `${i}:${p[i].join("/")}`).join(" "));
