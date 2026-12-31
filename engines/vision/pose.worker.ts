import type { PoseLandmarker } from "@mediapipe/tasks-vision";
import { download, printModelLog } from "../model-files.ts";
import { blockMetrics } from "./block-metrics.ts";
import type { PoseReply, PoseRequest } from "./pose-client.ts";

/**
 * 자세 인식은 한 장에 수십 ms가 걸려 화면을 멈추게 하므로 다른 스레드에서 한다.
 * 받은 장면은 읽자마자 닫아 메모리에 남기지 않는다.
 */
const scope = self as unknown as {
  postMessage(message: PoseReply): void;
  onmessage: ((event: MessageEvent<PoseRequest>) => void) | null;
};

const RUNTIME = "/mediapipe/vision_wasm_internal.wasm";
const MODEL = "/models/pose_landmarker_lite.task";
/** 압축을 푼 크기. 진행률을 보여 줄 때만 쓴다. */
const TOTAL_BYTES = 13_793_926 + 5_777_746;

let landmarker: PoseLandmarker | null = null;

async function init(delegate: "CPU" | "GPU") {
  let received = 0;
  const onBytes = (count: number) => {
    received += count;
    scope.postMessage({
      type: "progress",
      ratio: Math.min(1, received / TOTAL_BYTES),
    });
  };
  const [vision, runtime, modelAssetBuffer] = await Promise.all([
    import("@mediapipe/tasks-vision"),
    download(RUNTIME, onBytes),
    download(MODEL, onBytes),
  ]).catch(() => {
    throw new Error("download");
  });
  const wasmBinaryPath = URL.createObjectURL(
    new Blob([runtime], { type: "application/wasm" }),
  );
  blockMetrics();
  Object.assign(self, { Module: { printErr: printModelLog } });
  landmarker = await vision.PoseLandmarker.createFromOptions(
    {
      wasmLoaderPath: new URL(
        "/mediapipe/vision_wasm_internal.js",
        self.location.origin,
      ).href,
      wasmBinaryPath,
    },
    {
      // 3D 화면이 있는 게임은 그래픽 장치를 화면에 양보하고 CPU를 쓴다.
      baseOptions: { modelAssetBuffer, delegate },
      // 아이폰의 Chrome처럼 버전을 적지 않는 브라우저를 라이브러리가 옛 Safari로 여겨 실패하므로 직접 넘긴다.
      ...(typeof OffscreenCanvas === "undefined" ? {} : { canvas: new OffscreenCanvas(1, 1) }),
      runningMode: "VIDEO",
      numPoses: 1,
    },
  );
  URL.revokeObjectURL(wasmBinaryPath);
  scope.postMessage({ type: "ready" });
}

scope.onmessage = async ({ data }) => {
  if (data.type === "init") {
    try {
      await init(data.delegate);
    } catch (error) {
      const download = error instanceof Error && error.message === "download";
      scope.postMessage({ type: "error", reason: download ? "download" : "model" });
    }
    return;
  }
  const { frame, at } = data;
  const startedAt = performance.now();
  try {
    const pose = landmarker?.detectForVideo(frame, at).landmarks[0];
    scope.postMessage({
      type: "pose",
      at,
      pose: pose?.map(({ x, y, visibility, presence }) => ({ x, y, visibility, presence })) ?? null,
      ms: performance.now() - startedAt,
    });
  } catch {
    scope.postMessage({ type: "pose", at, pose: null, ms: 0 });
  } finally {
    frame.close();
  }
};
