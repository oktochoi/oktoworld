import type { FaceLandmarker } from "@mediapipe/tasks-vision";
import { download, printModelLog } from "../model-files.ts";
import { blockMetrics } from "./block-metrics.ts";

/**
 * 얼굴 모델 하나. Worker와 메인 스레드 어느 쪽에서든 만들 수 있다.
 * 실행 파일과 모델은 이 사이트에서 내려받는다.
 * MediaPipe와 Face Landmarker 모델은 Google이 Apache-2.0으로 공개했다.
 */
export interface EyeReading {
  faceVisible: boolean;
  /** 두 눈의 감김 점수 평균. 0이면 뜸, 1이면 감음. */
  value: number;
}

const RUNTIME = "/mediapipe/vision_wasm_internal.wasm";
const MODEL = "/models/face_landmarker.task";
/** 압축을 푼 크기. 진행률을 보여 줄 때만 쓴다. */
const TOTAL_BYTES = 13_793_926 + 3_758_596;

/** 파일을 받지 못하면 "download"라는 오류를 던진다. */
export async function createFaceModel(onProgress: (ratio: number) => void) {
  let received = 0;
  const onBytes = (count: number) => {
    received += count;
    onProgress(Math.min(1, received / TOTAL_BYTES));
  };
  const [vision, runtime, modelAssetBuffer] = await Promise.all([
    import("@mediapipe/tasks-vision"),
    download(RUNTIME, onBytes),
    download(MODEL, onBytes),
  ]).catch(() => {
    throw new Error("download");
  });
  const wasmBinaryPath = URL.createObjectURL(new Blob([runtime], { type: "application/wasm" }));
  blockMetrics();
  // 라이브러리는 실행 파일을 켤 때 self.Module의 설정을 읽고 스스로 지운다.
  Object.assign(self, { Module: { printErr: printModelLog } });
  let landmarker: FaceLandmarker;
  try {
    landmarker = await vision.FaceLandmarker.createFromOptions(
      { wasmLoaderPath: new URL("/mediapipe/vision_wasm_internal.js", self.location.origin).href, wasmBinaryPath },
      {
        // 3D 화면이 있는 게임이라 그래픽 장치는 화면에 양보하고 CPU를 쓴다.
        baseOptions: { modelAssetBuffer, delegate: "CPU" },
        // 라이브러리는 아이폰의 Chrome처럼 버전을 적지 않는 브라우저를 옛 Safari로 여겨 Worker에서 실패한다. 직접 넘긴다.
        ...(typeof OffscreenCanvas === "undefined" ? {} : { canvas: new OffscreenCanvas(1, 1) }),
        runningMode: "VIDEO",
        numFaces: 1,
        outputFaceBlendshapes: true,
      },
    );
  } finally {
    URL.revokeObjectURL(wasmBinaryPath);
  }
  let last = 0;
  return {
    detect(frame: ImageBitmap | HTMLCanvasElement, now: number): EyeReading {
      // 모델은 시각이 항상 커져야 한다.
      last = Math.max(last + 1, now);
      const shapes = landmarker.detectForVideo(frame, last).faceBlendshapes[0]?.categories;
      if (!shapes) return { faceVisible: false, value: 0 };
      const score = (name: string) => shapes.find((shape) => shape.categoryName === name)?.score ?? 0;
      return { faceVisible: true, value: (score("eyeBlinkLeft") + score("eyeBlinkRight")) / 2 };
    },
    close: () => landmarker.close(),
  };
}
export type FaceModel = Awaited<ReturnType<typeof createFaceModel>>;
