import type { PixelImage } from "./align.ts";
import type { Point } from "./landmarks.ts";
import type { InitTimings, WorkerReply, WorkerRequest } from "./protocol.ts";

export class FaceEngineError extends Error {
  constructor(readonly reason: "download" | "model") {
    super(reason);
  }
}

export interface Embedded {
  embedding: Float32Array;
  /** 모델에 넣은 128×128 얼굴. */
  aligned: PixelImage;
  ms: number;
}

/**
 * 분석 스레드를 하나 띄우고 약속(Promise)으로 감싼다. init을 여러 번 불러도
 * 모델은 한 번만 준비한다. dispose하면 스레드와 함께 사진·벡터가 메모리에서 사라진다.
 */
export function createFaceEngine() {
  let worker: Worker | null = null;
  let ready: Promise<InitTimings> | null = null;
  let onProgress: (ratio: number) => void = () => {};
  let nextId = 1;
  const waiting = new Map<
    number,
    { resolve(reply: WorkerReply): void; reject(error: Error): void }
  >();

  const close = (error: Error) => {
    worker?.terminate();
    worker = null;
    ready = null;
    waiting.forEach(({ reject }) => reject(error));
    waiting.clear();
  };

  const start = () =>
    new Promise<InitTimings>((resolve, reject) => {
      worker = new Worker(new URL("./face.worker.ts", import.meta.url));
      // init은 0번으로 기다린다. 중간에 닫혀도 약속이 매달려 있지 않게 한다.
      waiting.set(0, {
        resolve: (reply) => {
          if (reply.type === "ready") resolve(reply.timings);
        },
        reject,
      });
      worker.onerror = () => close(new FaceEngineError("model"));
      worker.onmessage = ({ data }: MessageEvent<WorkerReply>) => {
        if (data.type === "progress") return onProgress(data.ratio);
        const id = data.type === "ready" ? 0 : (data.id ?? 0);
        const entry = waiting.get(id);
        waiting.delete(id);
        if (data.type !== "error") entry?.resolve(data);
        else if (id === 0) {
          entry?.reject(new FaceEngineError(data.reason));
          close(new FaceEngineError(data.reason));
        } else entry?.reject(new FaceEngineError(data.reason));
      };
      worker.postMessage({ type: "init" } satisfies WorkerRequest);
    });

  const ask = <T extends WorkerReply["type"]>(
    type: T,
    build: (id: number) => WorkerRequest,
  ) =>
    new Promise<Extract<WorkerReply, { type: T }>>((resolve, reject) => {
      if (!worker) return reject(new FaceEngineError("model"));
      const id = nextId++;
      waiting.set(id, {
        resolve: (reply) =>
          resolve(reply as Extract<WorkerReply, { type: T }>),
        reject,
      });
      worker.postMessage(build(id));
    });

  return {
    init(progress: (ratio: number) => void = () => {}): Promise<InitTimings> {
      onProgress = progress;
      ready ??= start();
      return ready;
    },
    async detect(image: PixelImage): Promise<{ faces: Point[][]; ms: number }> {
      await ready;
      return ask("faces", (id) => ({ type: "detect", id, image }));
    },
    async embed(image: PixelImage, landmarks: Point[]): Promise<Embedded> {
      await ready;
      return ask("embedding", (id) => ({ type: "embed", id, image, landmarks }));
    },
    dispose() {
      close(new DOMException("닫힘", "AbortError"));
    },
  };
}

export type FaceEngine = ReturnType<typeof createFaceEngine>;
