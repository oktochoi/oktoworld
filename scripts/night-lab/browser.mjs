/**
 * 브라우저에서만 잴 수 있는 것. 소리는 OfflineAudioContext로 실제로 만들어 재고, 셰이더는 진짜 GPU로 그린다.
 * PLAYWRIGHT=<playwright-core 폴더> node --no-warnings scripts/night-lab/browser.mjs [이름…]
 */
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import ts from "typescript";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT ?? "playwright-core");
const ROOT = new URL("../../", import.meta.url).pathname;
const HOST = "http://lab.local/";

const browser = await chromium.launch({ channel: "chrome", args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"] });
const page = await browser.newPage();
page.on("pageerror", (e) => console.error("page", e.message));
// 저장소의 TypeScript를 그 자리에서 바꾸어 준다.
await page.route(`${HOST}**`, (route) => {
  const path = new URL(route.request().url()).pathname;
  if (path === "/") return route.fulfill({ contentType: "text/html", body: "<canvas id=c></canvas>" });
  if (path.endsWith(".webp")) return route.fulfill({ contentType: "image/webp", body: readFileSync(join(ROOT, "public", path)) });
  const file = join(ROOT, path.endsWith(".ts") ? path : `${path}.ts`);
  const text = readFileSync(file, "utf8").replaceAll('from "@/', 'from "/');
  return route.fulfill({ contentType: "text/javascript", body: ts.transpileModule(text, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText });
});
await page.goto(HOST);

const experiments = {
  /** StereoPanner가 양쪽에 보내는 크기. */
  pan: () =>
    page.evaluate(async () => {
      const rows = [];
      for (const pan of [-1, -0.5, 0, 0.5, 1]) {
        const c = new OfflineAudioContext(2, 4800, 48000);
        const s = c.createConstantSource();
        const p = c.createStereoPanner();
        p.pan.value = pan;
        s.connect(p).connect(c.destination);
        s.start();
        const b = await c.startRendering();
        const [left, right] = [b.getChannelData(0)[4000], b.getChannelData(1)[4000]];
        const x = ((pan + 1) * Math.PI) / 4;
        rows.push({ pan, left, right, formula: [Math.cos(x), Math.sin(x)], power: left ** 2 + right ** 2 });
      }
      return rows;
    }),
  /** HRTF가 만드는 두 귀의 차이를 방향마다 잰다. */
  hrtf: () =>
    page.evaluate(async () => {
      const RATE = 48000;
      const render = async (azimuth, far = 1, band = null) => {
        const c = new OfflineAudioContext(2, RATE, RATE);
        const noise = c.createBuffer(1, RATE, RATE);
        const d = noise.getChannelData(0);
        let seed = 1;
        for (let i = 0; i < d.length; i++) {
          seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff;
          d[i] = (seed / 0x7fffffff) * 2 - 1;
        }
        const s = c.createBufferSource();
        s.buffer = noise;
        const a = (azimuth * Math.PI) / 180;
        const p = new PannerNode(c, { panningModel: "HRTF", distanceModel: "inverse", refDistance: 1, positionX: Math.sin(a) * far, positionZ: -Math.cos(a) * far });
        let node = s.connect(p);
        if (band) for (let i = 0; i < 2; i++) node = node.connect(new BiquadFilterNode(c, { type: "bandpass", frequency: band, Q: 2 }));
        node.connect(c.destination);
        s.start();
        const b = await c.startRendering();
        return [b.getChannelData(0).slice(8000), b.getChannelData(1).slice(8000)];
      };
      const rms = (x) => Math.sqrt(x.reduce((sum, v) => sum + v * v, 0) / x.length);
      const db = (a, b) => 20 * Math.log10(rms(a) / rms(b));
      /** 한쪽을 밀어 가며 가장 잘 겹치는 자리를 찾고 포물선으로 표본 사이까지 읽는다. */
      const lag = ([l, r]) => {
        const score = [];
        for (let k = -60; k <= 60; k++) {
          let sum = 0;
          for (let i = 100; i < 30000; i++) sum += l[i + k] * r[i];
          score.push(sum);
        }
        const i = score.indexOf(Math.max(...score));
        const [a, b, c] = [score[i - 1], score[i], score[i + 1]];
        return ((i - 60 + (a - c) / (2 * (a - 2 * b + c))) / RATE) * 1e6;
      };
      const out = [];
      for (const azimuth of [0, 15, 30, 45, 60, 75, 90, 120, 180]) {
        const low = await render(azimuth, 1, 500);
        const high = await render(azimuth, 1, 6000);
        const side = Math.asin(Math.sin((azimuth * Math.PI) / 180));
        out.push({ azimuth, itd: Math.round(lag(low)), woodworth: Math.round((0.0875 / 343) * (side + Math.sin(side)) * 1e6), ild500: +db(low[1], low[0]).toFixed(1), ild6000: +db(high[1], high[0]).toFixed(1) });
      }
      // 앞과 뒤는 시간 차가 같다. 다른 것은 높이마다의 크기다.
      const frontBack = [];
      for (const band of [500, 1000, 2000, 4000, 8000]) {
        const [f] = await render(30, 1, band);
        const [b] = await render(150, 1, band);
        const fr = (await render(30, 1, band))[1];
        const br = (await render(150, 1, band))[1];
        frontBack.push({ band, near: +db(br, fr).toFixed(1), far: +db(b, f).toFixed(1) });
      }
      const near = await render(30, 1);
      const distance = [];
      for (const far of [1, 2, 4, 8]) distance.push({ far, db: +db((await render(30, far))[1], near[1]).toFixed(2), formula: +(-20 * Math.log10(far)).toFixed(2) });
      return { out, frontBack, distance };
    }),
  /** 게임의 소리를 하나씩 끝까지 만들어 가장 큰 순간과 커지는 데 걸리는 시간을 잰다. */
  sounds: () =>
    page.evaluate(async () => {
      const RATE = 44100;
      const Real = window.AudioContext;
      const { createSynth } = await import("/engines/audio/synth.ts");
      const { createSound } = await import("/features/games/night-shift/sound.ts");
      const { CAMERAS } = await import("/engines/night/anomalies.ts");
      const once = async (act, seconds) => {
        let offline;
        window.AudioContext = function () {
          offline = new OfflineAudioContext(2, RATE * seconds, RATE);
          offline.resume = async () => {};
          return offline;
        };
        const synth = createSynth();
        synth.unlock();
        act(createSound(synth), synth);
        const b = await offline.startRendering();
        const [l, r] = [b.getChannelData(0), b.getChannelData(1)];
        const win = Math.round(RATE * 0.05);
        const loud = [];
        for (let i = 0; i + win < l.length; i += win / 5) {
          let sum = 0;
          for (let k = i | 0; k < (i | 0) + win; k++) sum += (l[k] ** 2 + r[k] ** 2) / 2;
          loud.push(Math.sqrt(sum / win));
        }
        const peak = Math.max(...loud);
        const first = loud.findIndex((v) => v > peak * 0.1);
        const top = loud.findIndex((v) => v > peak * 0.9);
        const e = (x) => x.reduce((s, v) => s + v * v, 0);
        const sample = Math.max(l.reduce((m, v) => Math.max(m, Math.abs(v)), 0), r.reduce((m, v) => Math.max(m, Math.abs(v)), 0));
        return { loudest: +(20 * Math.log10(peak)).toFixed(1), peak: +(20 * Math.log10(sample)).toFixed(1), riseMs: Math.round(((top - first) * win) / 5 / RATE * 1000), balance: +(10 * Math.log10(e(r) / e(l))).toFixed(1) };
      };
      // 소음은 돌릴 때마다 조금 다르므로 아홉 번의 가운데 값을 쓴다.
      const level = async (act, seconds = 4) => {
        const runs = [];
        for (let i = 0; i < 9; i++) runs.push(await once(act, seconds));
        return Object.fromEntries(Object.keys(runs[0]).map((k) => [k, runs.map((r) => r[k]).sort((a, b) => a - b)[4]]));
      };
      const out = {};
      for (const id of ["drag", "door", "hum-off", "steps", "static", "drip", "knock", "whisper", "glass", "paper"]) out[id] = await level((s) => s.happen(id, "entrance", "entrance"));
      for (const id of ["switch", "found", "wrong", "missed", "alarm", "lock", "cut"]) out[`ui:${id}`] = await level((s) => s[id]());
      out["ui:end"] = await level((s) => s.end(false));
      out.hum = await level((s) => { s.start(); s.room("hallway", 0.3); }, 6);
      out.where = {};
      for (const camera of Object.keys(CAMERAS).filter((c) => c !== "unknown")) out.where[camera] = { pan: CAMERAS[camera].pan, near: await level((s) => s.happen("door", camera, camera)), away: await level((s) => s.happen("door", camera, camera === "lobby" ? "hallway" : "lobby")) };
      window.AudioContext = Real;
      return out;
    }),
  /** 단계를 하나씩 더하며 1280×720 한 장면을 그리는 시간. */
  shader: () =>
    page.evaluate(async () => {
      const { fragment, vertex, STAGES } = await import("/features/articles/night/cctv-shader.ts");
      const game = await import("/features/games/night-shift/shader.ts");
      const image = new Image();
      image.src = "/games/night-shift/hallway/base.webp";
      await image.decode();
      const run = (fs, vs, w, h) => {
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const gl = canvas.getContext("webgl", { alpha: false, antialias: false });
        const program = gl.createProgram();
        for (const [kind, text] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
          const s = gl.createShader(kind);
          gl.shaderSource(s, text);
          gl.compileShader(s);
          if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
          gl.attachShader(program, s);
        }
        gl.linkProgram(program);
        gl.useProgram(program);
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
        const at = gl.getAttribLocation(program, "at");
        gl.enableVertexAttribArray(at);
        gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
        gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
        for (const n of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, n, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image);
        const u = (n) => gl.getUniformLocation(program, n);
        gl.uniform2f(u("size"), w, h);
        for (const [n, v] of [["k", 0.12], ["amount", 1], ["grain", 1], ["lens", 0.12], ["zoom", 1], ["burst", 0.5]]) gl.uniform1f(u(n), v);
        gl.uniform2f(u("cover"), 1, 1);
        gl.viewport(0, 0, w, h);
        const px = new Uint8Array(4);
        const list = [];
        // 한 번은 너무 짧아 잴 수 없으므로 400번을 묶고, 화소를 읽어 GPU가 끝낼 때까지 기다린다.
        for (let i = 0; i < 16; i++) {
          const t = performance.now();
          for (let k = 0; k < 400; k++) {
            gl.uniform1f(u("time"), i + k * 0.1);
            gl.drawArrays(gl.TRIANGLES, 0, 3);
          }
          gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
          if (i > 5) list.push((performance.now() - t) / 400);
        }
        const info = gl.getExtension("WEBGL_debug_renderer_info");
        const gpu = info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : "";
        gl.getExtension("WEBGL_lose_context")?.loseContext();
        list.sort((a, b) => a - b);
        return { ms: +list[Math.floor(list.length / 2)].toFixed(4), gpu };
      };
      const rows = [{ name: "처리 없음", ms: run(fragment([]), vertex, 1280, 720).ms }];
      for (const s of STAGES) rows.push({ name: s, ms: run(fragment([s]), vertex, 1280, 720).ms });
      rows.push({ name: "all", ms: run(fragment(STAGES), vertex, 1280, 720).ms });
      const g = run(game.FRAGMENT, game.VERTEX, 1280, 720);
      const sizes = [[640, 360], [1280, 720], [1920, 1080], [2560, 1440]].map(([w, h]) => ({ size: `${w}x${h}`, ms: run(game.FRAGMENT, game.VERTEX, w, h).ms }));
      return { gpu: g.gpu, rows, game: g.ms, sizes };
    }),
};
const wanted = process.argv.slice(2);
for (const [name, run] of Object.entries(experiments)) {
  if (wanted.length && !wanted.includes(name)) continue;
  const result = await run();
  writeFileSync(new URL(`./results/${name}.json`, import.meta.url), `${JSON.stringify(result, null, 1)}\n`);
  console.log(name, JSON.stringify(result));
}
await browser.close();
