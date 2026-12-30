import type { FaceLandmarker } from "@mediapipe/tasks-vision";
import * as ort from "onnxruntime-web/wasm";
import {
  FACE_SIZE,
  alignmentFor,
  toModelInput,
  warpFace,
  type PixelImage,
} from "./align.ts";
import type { Point } from "./landmarks.ts";
import { normalize } from "./math.ts";
import type { WorkerReply, WorkerRequest } from "./protocol.ts";

/**
 * 얼굴 분석을 화면과 다른 스레드에서 한다. 사진은 이 스레드의 메모리에만 있고,
 * 네트워크 요청은 모델과 실행 파일을 내려받는 것뿐이다.
 */
const scope = self as unknown as {
  postMessage(message: WorkerReply, transfer?: Transferable[]): void;
  onmessage: ((event: MessageEvent<WorkerRequest>) => void) | null;
};

const FILES = {
  landmarkerRuntime: "/mediapipe/vision_wasm_internal.wasm",
  landmarkerModel: "/models/face_landmarker.task",
  embedderRuntime: "/onnx/ort-wasm-simd-threaded.wasm",
  embedderModel: "/models/face-embedding.onnx",
} as const;
/** 압축을 푼 크기의 합. 진행률을 보여 줄 때만 쓴다. */
const TOTAL_BYTES = 13_793_926 + 3_758_596 + 14_848_852 + 2_238_110;
const MAX_FACES = 8;

let landmarker: FaceLandmarker | null = null;
let embedder: ort.InferenceSession | null = null;

async function download(path: string, onBytes: (count: number) => void) {
  const response = await fetch(path);
  if (!response.ok || !response.body) throw new Error("download");
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let length = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    length += value.byteLength;
    onBytes(value.byteLength);
  }
  const bytes = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes;
}

/** 라이브러리가 안내 문구까지 오류로 내보내서 진짜 오류만 남긴다. */
function printModelLog(line: string) {
  if (/^(INFO:|I\d{4} |WARNING:|W\d{4} )/.test(line)) console.debug(line);
  else console.error(line);
}

async function init() {
  const startedAt = performance.now();
  let received = 0;
  const onBytes = (count: number) => {
    received += count;
    scope.postMessage({
      type: "progress",
      ratio: Math.min(1, received / TOTAL_BYTES),
    });
  };
  const [vision, visionWasm, visionModel, ortWasm, ortModel] =
    await Promise.all([
      import("@mediapipe/tasks-vision"),
      download(FILES.landmarkerRuntime, onBytes),
      download(FILES.landmarkerModel, onBytes),
      download(FILES.embedderRuntime, onBytes),
      download(FILES.embedderModel, onBytes),
    ]).catch(() => {
      throw new Error("download");
    });
  const downloadedAt = performance.now();

  const wasmBinaryPath = URL.createObjectURL(
    new Blob([visionWasm], { type: "application/wasm" }),
  );
  Object.assign(self, { Module: { printErr: printModelLog } });
  landmarker = await vision.FaceLandmarker.createFromOptions(
    {
      wasmLoaderPath: new URL(
        "/mediapipe/vision_wasm_internal.js",
        self.location.origin,
      ).href,
      wasmBinaryPath,
    },
    {
      // 사진 한두 장이라 GPU를 준비하는 시간이 계산보다 오래 걸린다.
      baseOptions: { modelAssetBuffer: visionModel, delegate: "CPU" },
      runningMode: "IMAGE",
      numFaces: MAX_FACES,
    },
  );
  URL.revokeObjectURL(wasmBinaryPath);
  const landmarkerReadyAt = performance.now();

  ort.env.wasm.wasmBinary = ortWasm.buffer;
  // 여러 스레드는 사이트 전체의 격리 설정이 필요하다. 이 모델은 작아서 하나로 충분하다.
  ort.env.wasm.numThreads = 1;
  embedder = await ort.InferenceSession.create(ortModel, {
    executionProviders: ["wasm"],
    graphOptimizationLevel: "all",
  });
  const readyAt = performance.now();

  scope.postMessage({
    type: "ready",
    timings: {
      download: downloadedAt - startedAt,
      landmarker: landmarkerReadyAt - downloadedAt,
      embedder: readyAt - landmarkerReadyAt,
    },
  });
}

function crop(image: PixelImage, x: number, y: number, w: number, h: number) {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let row = 0; row < h; row++) {
    const from = ((y + row) * image.width + x) * 4;
    data.set(image.data.subarray(from, from + w * 4), row * w * 4);
  }
  return { data, width: w, height: h };
}

function findFaces(image: PixelImage): Point[][] {
  if (!landmarker) throw new Error("model");
  const read = (part: PixelImage, dx: number, dy: number) =>
    landmarker!
      .detect(
        new ImageData(
          part.data as Uint8ClampedArray<ArrayBuffer>,
          part.width,
          part.height,
        ),
      )
      .faceLandmarks.map((face) =>
        // 깊이(z)는 너비와 같은 단위로 나온다.
        face.map(({ x, y, z }) => ({
          x: x * part.width + dx,
          y: y * part.height + dy,
          z: z * part.width,
        })),
      );

  const faces = read(image, 0, 0);
  if (faces.length > 0) return faces;

  // 가까운 얼굴용 검출기라 멀리 찍힌 얼굴은 놓친다. 사진을 겹치게 나눠 다시 찾는다.
  const w = Math.round(image.width * 0.6);
  const h = Math.round(image.height * 0.6);
  for (const y of [0, image.height - h]) {
    for (const x of [0, image.width - w]) {
      for (const face of read(crop(image, x, y, w, h), x, y)) {
        const size = Math.abs(face[454].x - face[234].x);
        const known = faces.some(
          (other) =>
            Math.hypot(other[1].x - face[1].x, other[1].y - face[1].y) < size / 2,
        );
        if (!known) faces.push(face);
      }
    }
  }
  return faces.slice(0, MAX_FACES);
}

async function embed(image: PixelImage, landmarks: Point[]) {
  if (!embedder) throw new Error("model");
  const aligned = warpFace(image, alignmentFor(landmarks));
  const run = async (mirrored: boolean) => {
    const input = new ort.Tensor("float32", toModelInput(aligned, mirrored), [
      1, 3, FACE_SIZE, FACE_SIZE,
    ]);
    const { embedding } = await embedder!.run({ face: input });
    return normalize(embedding.data as Float32Array);
  };
  // 좌우를 뒤집은 얼굴도 읽어 더하면 한쪽에서 비친 빛의 영향이 줄어든다.
  const [front, mirror] = [await run(false), await run(true)];
  return {
    aligned,
    embedding: normalize(front.map((value, index) => value + mirror[index])),
  };
}

async function handle(request: WorkerRequest): Promise<void> {
  if (request.type === "init") return init();
  const startedAt = performance.now();
  if (request.type === "detect") {
    const faces = findFaces(request.image);
    scope.postMessage({
      type: "faces",
      id: request.id,
      faces,
      ms: performance.now() - startedAt,
    });
  } else {
    const { aligned, embedding } = await embed(request.image, request.landmarks);
    scope.postMessage(
      {
        type: "embedding",
        id: request.id,
        embedding,
        aligned,
        ms: performance.now() - startedAt,
      },
      [embedding.buffer, aligned.data.buffer],
    );
  }
}

// 한 번에 하나씩 순서대로 처리한다.
let queue: Promise<void> = Promise.resolve();
scope.onmessage = ({ data }) => {
  queue = queue
    .then(() => handle(data))
    .catch((error: unknown) => {
      const reason = error instanceof Error ? error.message : "";
      if (reason !== "download") console.error(error);
      scope.postMessage({
        type: "error",
        id: data.type === "init" ? null : data.id,
        reason: reason === "download" ? "download" : "model",
      });
    });
};
