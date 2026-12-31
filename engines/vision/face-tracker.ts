import { openCamera, type CameraErrorKind } from "./camera.ts";
import { createFaceModel, type EyeReading } from "./face-model.ts";
import type { FaceReply, FaceRequest } from "./face.worker.ts";

/**
 * 카메라 영상에서 눈 감김 점수를 읽는다. 영상은 이 기기의 메모리에서만 쓰고
 * 저장하거나 보내지 않는다.
 */
export type TrackerErrorKind = CameraErrorKind | "download" | "model";
export type { EyeReading };

export class TrackerError extends Error {
  constructor(readonly kind: TrackerErrorKind) {
    super(kind);
  }
}

export interface FaceTracker {
  /** 거울처럼 보여 줄 때 쓰는 영상 요소. */
  video: HTMLVideoElement;
  /** 새 장면을 보내고, 그사이 새로 나온 결과가 있으면 돌려준다. 기다리지 않는다. */
  read(now: number): EyeReading | null;
  /** 카메라만 끈다. 모델은 남겨 두어 다시 시작할 때 빠르다. */
  closeCamera(): void;
  /** 껐던 카메라를 다시 켠다. */
  reopenCamera(): Promise<void>;
  /** 카메라를 끄고 모델을 메모리에서 내린다. */
  stop(): void;
}

/** 모델에 보내는 장면의 짧은 변. 모델이 더 줄여 보므로 크게 보내면 느려지기만 한다. */
const SHORT = 320;
/** 진행이 이만큼 없으면 멈춘 것으로 본다. */
const LOAD_STALL_MS = 40_000;
const PLAY_STALL_MS = 10_000;
/** 놀이 중에 결과가 이만큼 끊기면 카메라를 다시 켜 보고, 그래도 없으면 오류로 알린다. */
const READ_STALL_MS = 3_000;

type Detect = (frame: ImageBitmap, at: number) => void;
interface Engine {
  detect: Detect;
  stop(): void;
}
interface Hooks {
  signal: AbortSignal;
  onProgress: (ratio: number) => void;
  onEyes: (reading: EyeReading) => void;
  onFail: (kind: "download" | "model") => void;
}

function startWorker({ signal, onProgress, onEyes, onFail }: Hooks): Promise<Engine> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL("./face.worker.ts", import.meta.url));
    let ready = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const fail = (error: unknown) => {
      clearTimeout(timer);
      worker.terminate();
      reject(error);
    };
    const wait = () => {
      clearTimeout(timer);
      timer = setTimeout(() => fail(new TrackerError("model")), LOAD_STALL_MS);
    };
    signal.addEventListener("abort", () => fail(signal.reason), { once: true });
    const broke = (kind: "download" | "model") => (ready ? onFail(kind) : fail(new TrackerError(kind)));
    worker.onerror = () => broke("model");
    worker.onmessage = ({ data }: MessageEvent<FaceReply>) => {
      if (data.type === "eyes") onEyes(data.reading);
      else if (data.type === "error") broke(data.reason);
      else if (data.type === "progress") {
        wait();
        onProgress(data.ratio);
      } else {
        ready = true;
        clearTimeout(timer);
        resolve({
          detect: (frame, at) => worker.postMessage({ type: "detect", frame, at } satisfies FaceRequest, [frame]),
          stop: () => worker.terminate(),
        });
      }
    };
    wait();
    worker.postMessage({ type: "init" } satisfies FaceRequest);
  });
}

/** Worker에서 모델을 못 여는 오래된 브라우저용. 화면이 그려질 틈을 두고 드문드문 본다. */
async function startHere({ onProgress, onEyes, onFail }: Hooks): Promise<Engine> {
  const model = await createFaceModel(onProgress).catch((error: Error) => {
    throw new TrackerError(error.message === "download" ? "download" : "model");
  });
  let rest = 60;
  let stopped = false;
  return {
    detect(frame, at) {
      setTimeout(() => {
        if (stopped) return frame.close();
        const began = performance.now();
        try {
          const reading = model.detect(frame, at);
          rest = Math.min(250, Math.max(40, performance.now() - began));
          onEyes(reading);
        } catch {
          onFail("model");
        } finally {
          frame.close();
        }
      }, rest);
    },
    stop() {
      stopped = true;
      model.close();
    },
  };
}

/** 휴대폰은 대답 없이 재생을 미루기도 한다. 끝없이 기다리지 않는다. */
const play = (video: HTMLVideoElement) => {
  let timer: ReturnType<typeof setTimeout>;
  return Promise.race([
    video.play(),
    new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new TrackerError("busy")), PLAY_STALL_MS);
    }),
  ]).finally(() => clearTimeout(timer));
};

/** 카메라 권한은 이 함수를 부를 때 처음 묻는다. 반드시 시작 버튼에서 부른다. */
export async function startFaceTracker({
  signal,
  host,
  onProgress,
  onFail,
}: {
  signal: AbortSignal;
  /** 영상을 붙여 둘 곳. 문서 밖의 영상은 재생하지 않는 휴대폰이 있다. */
  host: HTMLElement;
  onProgress: (ratio: number) => void;
  /** 시작한 뒤에 카메라나 모델이 멈췄을 때 한 번 부른다. */
  onFail: (kind: TrackerErrorKind) => void;
}): Promise<FaceTracker> {
  // 권한을 거절하면 큰 파일을 내려받지 않도록 카메라부터 연다.
  let stream: MediaStream | null = await openCamera();
  const live = () => !!stream?.getVideoTracks().some((track) => track.readyState === "live" && !track.muted);
  const release = () => {
    stream?.getTracks().forEach((track) => track.stop());
    stream = null;
  };
  const video = document.createElement("video");
  let engine: Engine | null = null;
  let stopped = false;
  let busy = false;
  let fresh: EyeReading | null = null;
  let lastFrame = -1;
  let heardAt = 0;
  let revived = false;

  const stop = () => {
    if (stopped) return;
    stopped = true;
    document.removeEventListener("visibilitychange", onReturn);
    release();
    video.srcObject = null;
    video.remove();
    engine?.stop();
  };
  const fail = (kind: TrackerErrorKind) => {
    if (stopped) return;
    stop();
    onFail(kind);
  };
  const open = async () => {
    const next = await openCamera();
    if (stopped) return next.getTracks().forEach((track) => track.stop());
    release();
    // 켜지는 동안 지난 판의 시각과 견주어 끊긴 것으로 보지 않게 한다.
    heardAt = performance.now() + PLAY_STALL_MS;
    stream = next;
    video.srcObject = next;
    lastFrame = -1;
    await play(video);
    heardAt = performance.now();
  };
  /** 전화나 다른 앱이 카메라를 가져갔다 돌아오면 영상이 멈춰 있다. */
  const revive = async () => {
    if (stopped || !stream) return;
    heardAt = performance.now();
    try {
      if (live()) await play(video);
      else await open();
    } catch (error) {
      fail((error as { kind?: TrackerErrorKind }).kind ?? "busy");
    }
  };
  function onReturn() {
    if (!document.hidden) void revive();
  }
  const send = async (now: number) => {
    busy = true;
    try {
      const [w, h] = [video.videoWidth, video.videoHeight];
      const scale = Math.min(1, SHORT / Math.min(w, h));
      const frame = await createImageBitmap(video, { resizeWidth: Math.round(w * scale), resizeHeight: Math.round(h * scale) }).catch(() => createImageBitmap(video));
      if (stopped || !engine) return frame.close();
      engine.detect(frame, now);
    } catch {
      // 아직 그릴 수 없는 장면이다. 다음 장면에서 다시 본다.
      busy = false;
    }
  };

  try {
    signal.throwIfAborted();
    video.muted = true;
    video.playsInline = true;
    video.autoplay = true;
    video.setAttribute("muted", "");
    video.srcObject = stream;
    host.prepend(video);

    const hooks: Hooks = {
      signal,
      onProgress,
      onFail: fail,
      onEyes: (reading) => {
        busy = false;
        fresh = reading;
        // 카메라가 끊겨도 검은 장면이 계속 들어오는 브라우저가 있다. 살아 있을 때만 들은 것으로 친다.
        if (!live()) return;
        revived = false;
        heardAt = performance.now();
      },
    };
    const load = async () => {
      try {
        return await startWorker(hooks);
      } catch (error) {
        signal.throwIfAborted();
        if ((error as { kind?: string }).kind === "download") throw error;
        return startHere(hooks);
      }
    };
    const loading = load();
    // 재생이 먼저 실패해도 뒤늦게 만들어진 모델을 남기지 않는다.
    loading.then((made) => stopped && made.stop(), () => {});
    [engine] = await Promise.all([loading, play(video)]);
    signal.throwIfAborted();
    heardAt = performance.now();
    document.addEventListener("visibilitychange", onReturn);

    return {
      video,
      read(now) {
        if (!stream || stopped) return null;
        const clock = performance.now();
        if (!busy && video.readyState >= 2 && video.videoWidth && video.currentTime !== lastFrame) {
          lastFrame = video.currentTime;
          void send(now);
        }
        if (clock - heardAt > READ_STALL_MS) {
          if (revived) fail(live() && busy ? "model" : "busy");
          else {
            revived = true;
            void revive();
          }
        }
        const reading = fresh;
        fresh = null;
        return reading;
      },
      closeCamera() {
        release();
        video.srcObject = null;
      },
      async reopenCamera() {
        if (stream || stopped) return;
        revived = false;
        await open();
      },
      stop,
    };
  } catch (error) {
    stop();
    throw error;
  }
}
