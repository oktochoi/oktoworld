/**
 * 얼굴 인식 실행 파일(WASM)을 node_modules에서 public으로 복사한다.
 * 카메라를 쓰는 콘텐츠가 다른 회사의 CDN에 접속하지 않게 하려는 것이다.
 * 14MB라서 저장소에 넣지 않고 dev와 build 직전에 만든다.
 */
import { copyFileSync, existsSync, mkdirSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";

const from = new URL(
  "../node_modules/@mediapipe/tasks-vision/wasm/",
  import.meta.url,
);
const to = new URL("../public/mediapipe/", import.meta.url);

mkdirSync(to, { recursive: true });
for (const name of ["vision_wasm_internal.js", "vision_wasm_internal.wasm"]) {
  const source = fileURLToPath(new URL(name, from));
  const target = fileURLToPath(new URL(name, to));
  if (existsSync(target) && statSync(target).size === statSync(source).size) {
    continue;
  }
  copyFileSync(source, target);
}
