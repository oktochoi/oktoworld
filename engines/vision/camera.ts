export type CameraErrorKind = "unsupported" | "denied" | "no-camera" | "busy";

export class CameraError extends Error {
  constructor(readonly kind: CameraErrorKind) {
    super(kind);
  }
}

/** 카메라 권한은 이 함수를 부를 때 처음 묻는다. 반드시 사용자가 누른 버튼에서 부른다. */
export async function openCamera(
  video: MediaTrackConstraints = {
    facingMode: "user",
    width: { ideal: 640 },
    height: { ideal: 480 },
    frameRate: { ideal: 30 },
  },
): Promise<MediaStream> {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new CameraError("unsupported");
  }
  try {
    return await navigator.mediaDevices.getUserMedia({ audio: false, video });
  } catch (error) {
    const name = error instanceof DOMException ? error.name : "";
    if (name === "NotAllowedError" || name === "SecurityError") {
      throw new CameraError("denied");
    }
    if (name === "NotFoundError" || name === "OverconstrainedError") {
      throw new CameraError("no-camera");
    }
    throw new CameraError("busy");
  }
}
