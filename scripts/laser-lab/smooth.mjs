/**
 * MediaPipe가 안에서 좌표를 얼마나 고르는지 잰다. 같은 그림을 세 가지 설정으로 본다.
 *   node scripts/laser-lab/smooth.mjs <사이트 주소> <촬영물 폴더>
 * VIDEO·1명은 내부 평활이 켜지고, VIDEO·2명과 IMAGE는 꺼진다(MediaPipe의 pose_landmarker_graph.cc).
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createRequire } from "node:module";
const [, , base, folder] = process.argv;
const { chromium } = createRequire(join(process.cwd(), "x.js"))(process.env.PLAYWRIGHT ?? "playwright-core");
const browser = await chromium.launch({ channel: "chrome", args: ["--use-angle=metal"] });
const page = await browser.newPage();
await page.route("**/__clip/*", (r) => r.fulfill({ contentType: "video/webm", body: readFileSync(join(folder, "c06.webm")) }));
await page.route("**/__vision.mjs", (r) => r.fulfill({ contentType: "text/javascript", body: readFileSync("node_modules/@mediapipe/tasks-vision/vision_bundle.mjs") }));
await page.goto(`${base}/about`);
const result = await page.evaluate(async () => {
  const { PoseLandmarker } = await import("/__vision.mjs");
  const canvas = Object.assign(document.createElement("canvas"), { width: 640, height: 480 });
  const c = canvas.getContext("2d", { willReadFrequently: true });
  const v = document.createElement("video");
  v.muted = true;
  v.src = "/__clip/c06.webm";
  await new Promise((ok) => (v.onloadeddata = ok));
  v.currentTime = 0.2;
  await new Promise((ok) => (v.onseeked = ok));
  let salt = 1;
  const next = () => (salt = (salt * 48271) % 2147483647) / 2147483647;
  const gauss = () => Math.sqrt(-2 * Math.log(next())) * Math.cos(2 * Math.PI * next());
  const paint = (dx, noise) => {
    const s = Math.max(640 / v.videoWidth, 480 / v.videoHeight);
    const [w, h] = [v.videoWidth * s, v.videoHeight * s];
    c.fillStyle = "#777d84";
    c.fillRect(0, 0, 640, 480);
    c.drawImage(v, (640 - w) / 2 + dx, (480 - h) / 2, w, h);
    const image = c.getImageData(0, 0, 640, 480);
    for (let i = 0; i < image.data.length; i += 4) {
      const n = gauss() * noise;
      for (let k = 0; k < 3; k++) image.data[i + k] += n;
    }
    c.putImageData(image, 0, 0);
  };
  // 4초 가만히(그림도 한 장), 그 뒤 1초에 반 바퀴씩 옆으로 오간다.
  const path = Array.from({ length: 240 }, (_, i) => (i < 120 ? 0 : 70 * Math.sin(((i - 120) / 30) * Math.PI)));
  const out = { path, frames: {} };
  for (const [name, runningMode, numPoses] of [["VIDEO 1명", "VIDEO", 1], ["VIDEO 2명", "VIDEO", 2], ["IMAGE", "IMAGE", 1]]) {
    const model = await PoseLandmarker.createFromOptions({ wasmLoaderPath: "/mediapipe/vision_wasm_internal.js", wasmBinaryPath: "/mediapipe/vision_wasm_internal.wasm" }, { baseOptions: { modelAssetPath: "/models/pose_landmarker_lite.task", delegate: "CPU" }, runningMode, numPoses });
    salt = 1;
    out.frames[name] = path.map((dx, i) => {
      paint(dx, 8);
      const r = runningMode === "IMAGE" ? model.detect(canvas) : model.detectForVideo(canvas, 1000 + Math.round((i * 1000) / 30));
      const p = r.landmarks[0];
      return p && [0, 11, 12, 13, 14, 15, 16].map((j) => [p[j].x * 640, p[j].y * 480]);
    });
    model.close();
  }
  return out;
});
await browser.close();
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
const table = {};
let width = 0;
for (const [name, f] of Object.entries(result.frames)) {
  const unit = mean(f.slice(20, 118).map((p) => Math.hypot(p[1][0] - p[2][0], p[1][1] - p[2][1])));
  width ||= unit;
  const shake = (js) => mean(js.map((j) => mean(f.slice(21, 118).map((p, i) => Math.hypot(p[j][0] - f[20 + i][j][0], p[j][1] - f[20 + i][j][1]))))) / unit * 100;
  // 코와 어깨의 가로 움직임이 그림보다 몇 ms 늦는가
  const lag = mean([0, 1, 2].map((j) => {
    const rest = mean(f.slice(20, 118).map((p) => p[j][0]));
    let best = [Infinity, 0];
    for (let ms = -40; ms <= 200; ms++) {
      let e = 0;
      for (let i = 135; i < 239; i++) e += (f[i][j][0] - rest - 70 * Math.sin(((i - 120) / 30 - ms / 1000) * Math.PI)) ** 2;
      if (e < best[0]) best = [e, ms];
    }
    return best[1];
  }));
  table[name] = { 찾은장: f.filter(Boolean).length, "코·어깨 떨림": +shake([0, 1, 2]).toFixed(3), "팔꿈치 떨림": +shake([3, 4]).toFixed(3), "손목 떨림": +shake([5, 6]).toFixed(3), 지연ms: +lag.toFixed(0) };
}
console.table(table);
writeFileSync(new URL("./results/smooth.json", import.meta.url), JSON.stringify({ table, unit: +width.toFixed(2), path: result.path.map((x) => +x.toFixed(3)), nose: Object.fromEntries(Object.entries(result.frames).map(([k, f]) => [k, f.map((p) => p && +p[0][0].toFixed(3))])) }));
