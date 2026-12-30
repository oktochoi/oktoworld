import type { FaceLandmarker } from "@mediapipe/tasks-vision";

/**
 * 카메라 영상에서 눈 감김 점수를 읽는다. 영상은 이 기기의 메모리에서만 쓰고
 * 저장하거나 보내지 않는다. 실행 파일과 모델도 이 사이트에서 내려받는다.
 * MediaPipe와 Face Landmarker 모델은 Google이 Apache-2.0으로 공개했다.
 */
export type TrackerErrorKind =
  | "unsupported"
  | "denied"
  | "no-camera"
  | "busy"
  | "download"
  | "model";

export class TrackerError extends Error {
  constructor(readonly kind: TrackerErrorKind) {
    super(kind);
  }
}

export interface EyeReading {
  faceVisible: boolean;
  /** 두 눈의 감김 점수 평균. 0이면 뜸, 1이면 감음. */
  value: number;
}

export interface FaceTracker {
  /** 거울처럼 보여 줄 때 쓰는 영상 요소. */
  video: HTMLVideoElement;
  /** 새 프레임이 있으면 읽고, 없으면 null. */
  read(now: number): EyeReading | null;
  /** 카메라만 끈다. 모델은 남겨 두어 다시 시작할 때 빠르다. */
  closeCamera(): void;
  /** 껐던 카메라를 다시 켠다. */
  reopenCamera(): Promise<void>;
  /** 카메라를 끄고 모델을 메모리에서 내린다. */
  stop(): void;
}

const LOADER = "/mediapipe/vision_wasm_internal.js";
const BINARY = "/mediapipe/vision_wasm_internal.wasm";
const MODEL = "/models/face_landmarker.task";
/** 압축을 푼 크기. 진행률을 보여 줄 때만 쓴다. */
const TOTAL_BYTES = 13_793_926 + 3_758_596;

async function openCamera(): Promise<MediaStream> {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new TrackerError("unsupported");
  }
  try {
    return await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: {
        facingMode: "user",
        width: { ideal: 640 },
        height: { ideal: 480 },
        frameRate: { ideal: 30 },
      },
    });
  } catch (error) {
    const name = error instanceof DOMException ? error.name : "";
    if (name === "NotAllowedError" || name === "SecurityError") {
      throw new TrackerError("denied");
    }
    if (name === "NotFoundError" || name === "OverconstrainedError") {
      throw new TrackerError("no-camera");
    }
    throw new TrackerError("busy");
  }
}

async function download(
  url: string,
  signal: AbortSignal,
  onBytes: (count: number) => void,
): Promise<Blob> {
  const response = await fetch(url, { signal });
  if (!response.ok || !response.body) throw new TrackerError("download");
  const reader = response.body.getReader();
  const chunks: BlobPart[] = [];
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    onBytes(value.byteLength);
  }
  return new Blob(chunks, {
    type: response.headers.get("Content-Type") ?? "application/octet-stream",
  });
}

/**
 * 모델은 "CPU 가속을 켰다" 같은 안내까지 오류 출력으로 내보낸다.
 * 안내(INFO, I로 시작하는 줄)만 일반 로그로 돌리고 진짜 오류는 그대로 둔다.
 */
function printModelLog(line: string) {
  if (/^(INFO:|I\d{4} )/.test(line)) console.debug(line);
  else if (/^(WARNING:|W\d{4} )/.test(line)) console.warn(line);
  else console.error(line);
}

async function createLandmarker(
  signal: AbortSignal,
  onProgress: (ratio: number) => void,
): Promise<FaceLandmarker> {
  let received = 0;
  const onBytes = (count: number) => {
    received += count;
    onProgress(Math.min(1, received / TOTAL_BYTES));
  };

  const [vision, binary, model] = await Promise.all([
    import("@mediapipe/tasks-vision"),
    download(BINARY, signal, onBytes),
    download(MODEL, signal, onBytes),
  ]).catch((error: unknown) => {
    if (signal.aborted) throw error;
    throw new TrackerError("download");
  });

  const wasmBinaryPath = URL.createObjectURL(binary);
  const create = async (delegate: "GPU" | "CPU") => {
    const modelAssetBuffer = new Uint8Array(await model.arrayBuffer());
    // 라이브러리는 실행 파일을 켤 때 self.Module의 설정을 읽고 스스로 지운다.
    Object.assign(self, { Module: { printErr: printModelLog } });
    return vision.FaceLandmarker.createFromOptions(
      { wasmLoaderPath: LOADER, wasmBinaryPath },
      {
        baseOptions: {
          modelAssetBuffer,
          delegate,
        },
        runningMode: "VIDEO",
        numFaces: 1,
        outputFaceBlendshapes: true,
      },
    );
  };
  try {
    return await create("GPU").catch(() => create("CPU"));
  } catch {
    throw new TrackerError("model");
  } finally {
    URL.revokeObjectURL(wasmBinaryPath);
  }
}

/** 카메라 권한은 이 함수를 부를 때 처음 묻는다. 반드시 시작 버튼에서 부른다. */
export async function startFaceTracker({
  signal,
  onProgress,
}: {
  signal: AbortSignal;
  onProgress: (ratio: number) => void;
}): Promise<FaceTracker> {
  // 권한을 거절하면 큰 파일을 내려받지 않도록 카메라부터 연다.
  let stream: MediaStream | null = await openCamera();
  const release = () => {
    stream?.getTracks().forEach((track) => track.stop());
    stream = null;
  };

  let landmarker: FaceLandmarker | null = null;
  try {
    signal.throwIfAborted();
    const video = document.createElement("video");
    video.muted = true;
    video.playsInline = true;
    video.srcObject = stream;

    const [model] = await Promise.all([
      createLandmarker(signal, onProgress),
      video.play(),
    ]);
    landmarker = model;
    signal.throwIfAborted();

    let lastFrame = -1;
    let lastTime = 0;
    let stopped = false;

    return {
      video,
      read(now) {
        if (!stream || video.readyState < 2 || video.currentTime === lastFrame) {
          return null;
        }
        lastFrame = video.currentTime;
        // 모델은 시각이 항상 커져야 한다.
        lastTime = Math.max(lastTime + 1, now);
        const result = model.detectForVideo(video, lastTime);
        const shapes = result.faceBlendshapes[0]?.categories;
        if (!shapes) return { faceVisible: false, value: 0 };
        const score = (name: string) =>
          shapes.find((shape) => shape.categoryName === name)?.score ?? 0;
        return {
          faceVisible: true,
          value: (score("eyeBlinkLeft") + score("eyeBlinkRight")) / 2,
        };
      },
      closeCamera() {
        release();
        video.srcObject = null;
      },
      async reopenCamera() {
        if (stream || stopped) return;
        const next = await openCamera();
        if (stopped) {
          next.getTracks().forEach((track) => track.stop());
          return;
        }
        stream = next;
        video.srcObject = next;
        lastFrame = -1;
        await video.play();
      },
      stop() {
        if (stopped) return;
        stopped = true;
        release();
        video.srcObject = null;
        model.close();
      },
    };
  } catch (error) {
    release();
    landmarker?.close();
    throw error;
  }
}
