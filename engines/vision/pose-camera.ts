import { openCamera } from "./camera.ts";
import { startPose } from "./pose-client.ts";
import type { PosePoint } from "./pose.ts";

export interface PoseSample {
  points: PosePoint[] | null;
  /** 영상의 가로÷세로. */
  aspect: number;
  /** 카메라가 찍은 시각과 결과를 받은 시각(performance.now). */
  taken: number;
  done: number;
  /** 모델이 쓴 시간(ms). */
  ms: number;
}
export type PoseCamera = Awaited<ReturnType<typeof startPoseCamera>>;

/** 자세를 볼 때의 짧은 변. 크게 보내도 모델이 256으로 줄여 보므로 옮기는 값만 든다. */
const SHORT = 256;

/**
 * 카메라 → 관절. 영상은 이 기기의 메모리에서만 쓰고 저장하거나 보내지 않는다.
 * 새 장면이 올 때마다 가장 새로운 것 하나만 모델에 넘기고, 모델이 바쁘면 건너뛴다.
 * 권한은 이 함수를 부를 때 처음 묻는다. 반드시 시작 단추에서 부른다.
 */
export async function startPoseCamera({ signal, onOpen, onProgress, onSample, delegate }: {
  signal: AbortSignal;
  onOpen: () => void;
  onProgress: (ratio: number) => void;
  onSample: (sample: PoseSample) => void;
  delegate?: "CPU" | "GPU";
}) {
  let stream: MediaStream | null = await openCamera();
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  let handle = 0;
  let stopped = false;
  let lastFrame = -1;
  const aspect = () => (video.videoWidth && video.videoHeight ? video.videoWidth / video.videoHeight : 4 / 3);
  const release = () => {
    stream?.getTracks().forEach((track) => track.stop());
    stream = null;
    video.srcObject = null;
  };
  const callback = typeof video.requestVideoFrameCallback === "function";
  const unschedule = () => (callback ? video.cancelVideoFrameCallback(handle) : cancelAnimationFrame(handle));
  const schedule = () => {
    if (stopped || !stream) return;
    handle = callback ? video.requestVideoFrameCallback(tick) : requestAnimationFrame((now) => tick(now));
  };
  const tick = (now: number, frame?: VideoFrameCallbackMetadata) => {
    if (stopped || !stream) return;
    schedule();
    if (video.readyState < 2 || (!callback && video.currentTime === lastFrame)) return;
    lastFrame = video.currentTime;
    // 카메라가 찍은 시각을 알려 주는 브라우저에서는 그것을 쓴다.
    const at = frame?.captureTime && frame.captureTime <= now && now - frame.captureTime < 400 ? frame.captureTime : now;
    const a = aspect();
    void tracker?.detect(video, at, Math.round(a > 1 ? SHORT * a : SHORT), Math.round(a > 1 ? SHORT : SHORT / a));
  };
  let tracker: ReturnType<typeof startPose> | null = null;
  const stop = () => {
    if (stopped) return;
    stopped = true;
    unschedule();
    release();
    tracker?.stop();
  };
  try {
    signal.throwIfAborted();
    onOpen();
    video.srcObject = stream;
    // 카메라가 도중에 뽑히거나 다른 앱이 가져가면 끊긴 것으로 알린다.
    tracker = startPose({
      signal,
      onProgress,
      delegate,
      onPose: (points, ms, taken) => !stopped && stream && onSample({ points, aspect: aspect(), taken, done: performance.now(), ms }),
    });
    await Promise.all([tracker.ready, video.play()]);
    signal.throwIfAborted();
    schedule();
  } catch (error) {
    stop();
    throw error;
  }
  return {
    video,
    get aspect() {
      return aspect();
    },
    get live() {
      return !!stream && stream.getVideoTracks().some((track) => track.readyState === "live");
    },
    /** 카메라만 끈다. 모델은 남겨 두어 다시 할 때 빠르다. */
    close() {
      unschedule();
      release();
    },
    async reopen() {
      if (stream || stopped) return;
      const next = await openCamera();
      if (stopped) return next.getTracks().forEach((track) => track.stop());
      stream = next;
      video.srcObject = next;
      await video.play();
      schedule();
    },
    stop,
  };
}
