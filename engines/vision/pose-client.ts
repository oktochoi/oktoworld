import type { PosePoint } from "./pose.ts";

export type PoseRequest =
  | { type: "init" }
  | { type: "detect"; frame: ImageBitmap; at: number };

export type PoseReply =
  | { type: "progress"; ratio: number }
  | { type: "ready" }
  | { type: "pose"; at: number; pose: PosePoint[] | null; ms: number }
  | { type: "error"; reason: "download" | "model" };

export class PoseError extends Error {
  constructor(readonly kind: "download" | "model") {
    super(kind);
  }
}

/** 자세 인식 스레드를 띄운다. 취소하거나 stop을 부르면 내려받기까지 함께 멈춘다. */
export function startPose({
  signal,
  onProgress,
  onPose,
}: {
  signal: AbortSignal;
  onProgress: (ratio: number) => void;
  onPose: (pose: PosePoint[] | null, ms: number) => void;
}) {
  const worker = new Worker(new URL("./pose.worker.ts", import.meta.url));
  let busy = false;
  let stopped = false;
  let lastAt = 0;
  const stop = () => {
    stopped = true;
    worker.terminate();
  };

  const ready = new Promise<void>((resolve, reject) => {
    const fail = (error: unknown) => {
      stop();
      reject(error);
    };
    signal.addEventListener("abort", () => fail(signal.reason), { once: true });
    worker.onerror = () => fail(new PoseError("model"));
    worker.onmessage = ({ data }: MessageEvent<PoseReply>) => {
      if (data.type === "progress") onProgress(data.ratio);
      else if (data.type === "ready") resolve();
      else if (data.type === "error") fail(new PoseError(data.reason));
      else {
        busy = false;
        onPose(data.pose, data.ms);
      }
    };
    worker.postMessage({ type: "init" } satisfies PoseRequest);
  });

  return {
    ready,
    /** 앞의 장면을 아직 보고 있으면 건너뛴다. 밀린 장면을 쌓지 않는다. */
    async detect(video: HTMLVideoElement, now: number) {
      if (busy || stopped) return;
      busy = true;
      try {
        const frame = await createImageBitmap(video, {
          resizeWidth: 320,
          resizeHeight: 240,
        });
        if (stopped) return frame.close();
        // 모델은 시각이 항상 커져야 한다.
        lastAt = Math.max(lastAt + 1, now);
        worker.postMessage(
          { type: "detect", frame, at: lastAt } satisfies PoseRequest,
          [frame],
        );
      } catch {
        busy = false;
      }
    },
    stop,
  };
}
