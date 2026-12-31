import { createFaceModel, type EyeReading, type FaceModel } from "./face-model.ts";

/**
 * 얼굴 인식은 휴대폰에서 한 장에 수십 ms가 걸려 화면을 멈추게 하므로 다른 스레드에서 한다.
 * 받은 장면은 읽자마자 닫아 메모리에 남기지 않는다.
 */
export type FaceRequest = { type: "init" } | { type: "detect"; frame: ImageBitmap; at: number };
export type FaceReply =
  | { type: "progress"; ratio: number }
  | { type: "ready" }
  | { type: "eyes"; reading: EyeReading }
  | { type: "error"; reason: "download" | "model" };

const scope = self as unknown as {
  postMessage(message: FaceReply): void;
  onmessage: ((event: MessageEvent<FaceRequest>) => void) | null;
};
let model: FaceModel | null = null;

scope.onmessage = async ({ data }) => {
  if (data.type === "init") {
    try {
      model = await createFaceModel((ratio) => scope.postMessage({ type: "progress", ratio }));
      scope.postMessage({ type: "ready" });
    } catch (error) {
      scope.postMessage({ type: "error", reason: error instanceof Error && error.message === "download" ? "download" : "model" });
    }
    return;
  }
  try {
    if (model) scope.postMessage({ type: "eyes", reading: model.detect(data.frame, data.at) });
  } catch {
    scope.postMessage({ type: "error", reason: "model" });
  } finally {
    data.frame.close();
  }
};
