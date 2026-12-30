import type { PosePoint } from "./pose.ts";

export type PoseRequest =
  | { type: "init"; delegate: "CPU" | "GPU" }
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
  delegate = "CPU",
}: {
  signal: AbortSignal;
  onProgress: (ratio: number) => void;
  /** at은 그 장면이 찍힌 시각이다. */
  onPose: (pose: PosePoint[] | null, ms: number, at: number) => void;
  /** 화면을 그리는 데 그래픽 장치를 거의 쓰지 않는 게임만 GPU를 고른다. */
  delegate?: "CPU" | "GPU";
}) {
  const worker = new Worker(new URL("./pose.worker.ts", import.meta.url));
  let busy = false;
  let stopped = false;
  let lastAt = 0;
  let taken = 0;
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
        onPose(data.pose, data.ms, taken);
      }
    };
    worker.postMessage({ type: "init", delegate } satisfies PoseRequest);
  });

  return {
    ready,
    /** 앞의 장면을 아직 보고 있으면 건너뛴다. 밀린 장면을 쌓지 않는다. */
    async detect(video: HTMLVideoElement, now: number, width = 320, height = 240) {
      if (busy || stopped) return;
      busy = true;
      taken = now;
      try {
        const frame = await createImageBitmap(video, {
          resizeWidth: width,
          resizeHeight: height,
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
