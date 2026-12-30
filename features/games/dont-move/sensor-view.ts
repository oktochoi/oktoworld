import {
  ANALYSIS_HEIGHT,
  ANALYSIS_WIDTH,
  type MotionCamera,
} from "@/engines/vision/motion-camera";
import { POSE } from "@/engines/vision/pose";
import type { Target } from "./missions";

const BONES = [
  [POSE.leftShoulder, POSE.rightShoulder],
  [POSE.leftShoulder, 13],
  [13, POSE.leftWrist],
  [POSE.rightShoulder, 14],
  [14, POSE.rightWrist],
] as const;

/** 컴퓨터가 보는 화면. 움직인 픽셀과 몸의 뼈대를 거울처럼 뒤집어 그린다. */
export function createSensorView() {
  const buffer = document.createElement("canvas");
  buffer.width = ANALYSIS_WIDTH;
  buffer.height = ANALYSIS_HEIGHT;
  const bufferContext = buffer.getContext("2d")!;
  const pixels = bufferContext.createImageData(ANALYSIS_WIDTH, ANALYSIS_HEIGHT);

  return {
    draw(
      canvas: HTMLCanvasElement,
      camera: MotionCamera,
      {
        video,
        color,
        target,
        step,
      }: { video: boolean; color: [number, number, number]; target: Target | null; step: number },
    ) {
      const context = canvas.getContext("2d");
      if (!context) return;
      const { width, height } = canvas;
      context.clearRect(0, 0, width, height);

      context.save();
      context.translate(width, 0);
      context.scale(-1, 1);
      if (video && camera.video.readyState >= 2) {
        context.globalAlpha = 0.8;
        context.drawImage(camera.video, 0, 0, width, height);
        context.globalAlpha = 1;
      }
      const { data } = pixels;
      for (let i = 0; i < camera.mask.length; i++) {
        const j = i * 4;
        data[j] = color[0];
        data[j + 1] = color[1];
        data[j + 2] = color[2];
        data[j + 3] = camera.mask[i] ? 215 : 0;
      }
      bufferContext.putImageData(pixels, 0, 0);
      context.imageSmoothingEnabled = false;
      context.drawImage(buffer, 0, 0, width, height);

      const { pose, region } = camera;
      if (pose) {
        context.lineWidth = Math.max(2, width / 110);
        context.lineCap = "round";
        context.strokeStyle = "rgba(255,255,255,0.75)";
        for (const [a, b] of BONES) {
          if (pose[a].visibility < 0.5 || pose[b].visibility < 0.5) continue;
          context.beginPath();
          context.moveTo(pose[a].x * width, pose[a].y * height);
          context.lineTo(pose[b].x * width, pose[b].y * height);
          context.stroke();
        }
        const nose = pose[POSE.nose];
        const ears = Math.hypot(
          (pose[POSE.leftEar].x - pose[POSE.rightEar].x) * width,
          (pose[POSE.leftEar].y - pose[POSE.rightEar].y) * height,
        );
        context.beginPath();
        context.arc(nose.x * width, nose.y * height, Math.max(6, ears * 0.7), 0, 7);
        context.stroke();
        context.fillStyle = "#fff";
        for (const index of [POSE.leftWrist, POSE.rightWrist]) {
          if (pose[index].visibility < 0.5) continue;
          context.beginPath();
          context.arc(pose[index].x * width, pose[index].y * height, width / 45, 0, 7);
          context.fill();
        }
      }
      context.strokeStyle = "rgba(255,255,255,0.28)";
      context.lineWidth = 1;
      context.strokeRect(
        region.x * width,
        region.y * height,
        region.width * width,
        region.height * height,
      );
      context.restore();

      // 원의 자리는 이미 뒤집은 화면을 기준으로 정해져 있다.
      if (target) {
        context.beginPath();
        context.arc(target.x * width, target.y * height, target.radius * height, 0, 7);
        context.fillStyle = "rgba(82,184,255,0.3)";
        context.strokeStyle = "#52b8ff";
        context.lineWidth = Math.max(2, width / 80);
        context.fill();
        context.stroke();
        if (step > 0) {
          context.fillStyle = "#fff";
          context.font = `800 ${Math.round(height / 7)}px sans-serif`;
          context.textAlign = "center";
          context.textBaseline = "middle";
          context.fillText(String(step), target.x * width, target.y * height);
        }
      }
    },
  };
}

export type SensorView = ReturnType<typeof createSensorView>;
