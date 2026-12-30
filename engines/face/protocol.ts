import type { PixelImage } from "./align.ts";
import type { Point } from "./landmarks.ts";

/** 화면과 분석 스레드가 주고받는 말. */
export type WorkerRequest =
  | { type: "init" }
  | { type: "detect"; id: number; image: PixelImage }
  | { type: "embed"; id: number; image: PixelImage; landmarks: Point[] };

export interface InitTimings {
  download: number;
  landmarker: number;
  embedder: number;
}

export type WorkerReply =
  | { type: "progress"; ratio: number }
  | { type: "ready"; timings: InitTimings }
  | { type: "faces"; id: number; faces: Point[][]; ms: number }
  | {
      type: "embedding";
      id: number;
      embedding: Float32Array;
      aligned: PixelImage;
      ms: number;
    }
  | { type: "error"; id: number | null; reason: "download" | "model" };
