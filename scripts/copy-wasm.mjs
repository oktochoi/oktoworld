/**
 * AI 콘텐츠가 쓰는 실행 파일(WASM)을 node_modules에서 public으로 복사한다.
 * 카메라나 사진을 다루는 콘텐츠가 다른 회사의 CDN에 접속하지 않게 하려는 것이다.
 * 하나에 14MB쯤이라 저장소에 넣지 않고 dev와 build 직전에 만든다.
 */
import { copyFileSync, existsSync, mkdirSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";

const FILES = [
  ["@mediapipe/tasks-vision/wasm/vision_wasm_internal.js", "mediapipe"],
  ["@mediapipe/tasks-vision/wasm/vision_wasm_internal.wasm", "mediapipe"],
  ["onnxruntime-web/dist/ort-wasm-simd-threaded.wasm", "onnx"],
];

const path = (relative) =>
  fileURLToPath(new URL(`../${relative}`, import.meta.url));

for (const [file, folder] of FILES) {
  const source = path(`node_modules/${file}`);
  const target = path(`public/${folder}/${file.split("/").at(-1)}`);
  mkdirSync(path(`public/${folder}`), { recursive: true });
  if (existsSync(target) && statSync(target).size === statSync(source).size) {
    continue;
  }
  copyFileSync(source, target);
}
