import { openCamera } from "./camera.ts";
import { createMotionAnalyzer, type MotionReading, type Region } from "./motion.ts";
import { createMotionSensor, type SensorState } from "./motion-sensor.ts";
import { startPose } from "./pose-client.ts";
import { blendRegion, bodyRegion, isPresent, type PosePoint } from "./pose.ts";

/**
 * 카메라 → 움직임과 자세. 영상은 이 기기의 메모리에서만 쓰고 저장하거나 보내지 않는다.
 * 화면을 그리는 주기와 상관없이 카메라가 새 장면을 줄 때마다 스스로 분석한다.
 */
export const ANALYSIS_WIDTH = 96;
export const ANALYSIS_HEIGHT = 72;
/** 60장짜리 카메라에서도 초당 30번 남짓만 분석한다. */
const MIN_INTERVAL_MS = 28;
const WHOLE: Region = { x: 0.1, y: 0.05, width: 0.8, height: 0.95 };

export interface MotionSample {
  at: number;
  dt: number;
  reading: MotionReading | null;
  sensor: SensorState;
}

export type MotionCamera = Awaited<ReturnType<typeof startMotionCamera>>;

/** 카메라 권한은 이 함수를 부를 때 처음 묻는다. 반드시 시작 버튼에서 부른다. */
export async function startMotionCamera({
  signal,
  onOpen,
  onProgress,
  onSample,
}: {
  signal: AbortSignal;
  /** 권한을 받아 카메라가 켜졌을 때. */
  onOpen: () => void;
  onProgress: (ratio: number) => void;
  onSample: (sample: MotionSample) => void;
}) {
  // 권한을 거절하면 큰 파일을 내려받지 않도록 카메라부터 연다.
  let stream: MediaStream | null = await openCamera();
  const release = () => {
    stream?.getTracks().forEach((track) => track.stop());
    stream = null;
  };

  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  const canvas = document.createElement("canvas");
  canvas.width = ANALYSIS_WIDTH;
  canvas.height = ANALYSIS_HEIGHT;
  // 픽셀을 자주 읽으므로 그래픽 장치가 아니라 일반 메모리에 두게 한다.
  const context = canvas.getContext("2d", { willReadFrequently: true })!;
  const analyzer = createMotionAnalyzer({
    width: ANALYSIS_WIDTH,
    height: ANALYSIS_HEIGHT,
  });
  const sensor = createMotionSensor();

  let region = WHOLE;
  let pose: PosePoint[] | null = null;
  let poseIntervalMs = 250;
  let lastPoseAt = 0;
  let lastAt = 0;
  let lastFrame = -1;
  let stopped = false;
  let handle = 0;
  const stats = { samples: 0, analysisMs: 0, poses: 0, poseMs: 0 };

  const analyse = (now: number) => {
    const dt = lastAt ? Math.min(200, now - lastAt) : 33;
    lastAt = now;
    const startedAt = performance.now();
    context.drawImage(video, 0, 0, ANALYSIS_WIDTH, ANALYSIS_HEIGHT);
    const { data } = context.getImageData(0, 0, ANALYSIS_WIDTH, ANALYSIS_HEIGHT);
    const reading = analyzer.push(data, now, region);
    stats.samples += 1;
    stats.analysisMs += performance.now() - startedAt;
    if (now - lastPoseAt >= poseIntervalMs) {
      lastPoseAt = now;
      void tracker?.detect(video, now);
    }
    onSample({ at: now, dt, reading, sensor: sensor.update(dt, reading, isPresent(pose)) });
  };

  // 새 장면이 올 때만 부르는 기능이 없는 브라우저는 화면을 그릴 때 확인한다.
  const usesFrameCallback: boolean =
    typeof video.requestVideoFrameCallback === "function";
  const schedule = () => {
    if (stopped || !stream) return;
    handle = usesFrameCallback
      ? video.requestVideoFrameCallback(tick)
      : requestAnimationFrame(tick);
  };
  const tick = (now: number) => {
    if (stopped || !stream) return;
    schedule();
    if (video.readyState < 2 || now - lastAt < MIN_INTERVAL_MS) return;
    if (!usesFrameCallback && video.currentTime === lastFrame) return;
    lastFrame = video.currentTime;
    analyse(now);
  };
  const unschedule = () =>
    usesFrameCallback
      ? video.cancelVideoFrameCallback(handle)
      : cancelAnimationFrame(handle);

  const reset = () => {
    analyzer.reset();
    sensor.reset();
    lastAt = 0;
  };

  let tracker: ReturnType<typeof startPose> | null = null;
  const stop = () => {
    if (stopped) return;
    stopped = true;
    unschedule();
    release();
    video.srcObject = null;
    video.remove();
    tracker?.stop();
    pose = null;
  };

  try {
    signal.throwIfAborted();
    onOpen();
    video.srcObject = stream;
    tracker = startPose({
      signal,
      onProgress,
      onPose(next, ms) {
        stats.poses += 1;
        stats.poseMs += ms;
        pose = next;
        if (next && isPresent(next)) region = blendRegion(region, bodyRegion(next), 0.35);
      },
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
    mask: analyzer.mask,
    stats,
    get region() {
      return region;
    },
    get pose() {
      return pose;
    },
    /** 자세를 자주 봐야 하는 미션에서만 간격을 줄인다. */
    setPoseInterval(ms: number) {
      poseIntervalMs = ms;
    },
    reset,
    /** 카메라만 끈다. 모델은 남겨 두어 다시 할 때 빠르다. */
    closeCamera() {
      unschedule();
      release();
      video.srcObject = null;
      pose = null;
    },
    /** 껐던 카메라를 다시 켠다. */
    async reopenCamera() {
      if (stream || stopped) return;
      const next = await openCamera();
      if (stopped) {
        next.getTracks().forEach((track) => track.stop());
        return;
      }
      stream = next;
      video.srcObject = next;
      reset();
      await video.play();
      schedule();
    },
    stop,
  };
}
