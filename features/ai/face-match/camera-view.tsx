"use client";

import { SwitchCamera, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { CameraError, openCamera } from "@/engines/vision/camera";
import type { ProblemKind } from "./messages";

/** 사진 한 장을 찍는 카메라. 화면에서 사라지면 카메라를 끈다. */
export function CameraView({
  onCapture,
  onProblem,
  onCancel,
}: {
  onCapture: (video: HTMLVideoElement) => void;
  onProblem: (kind: ProblemKind) => void;
  onCancel: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [facing, setFacing] = useState<"user" | "environment">("user");
  const [live, setLive] = useState(false);
  const [several, setSeveral] = useState(false);
  const reportRef = useRef({ onProblem, onCancel });
  useEffect(() => {
    reportRef.current = { onProblem, onCancel };
  });

  useEffect(() => {
    let closed = false;
    let stream: MediaStream | null = null;
    const close = () => {
      closed = true;
      stream?.getTracks().forEach((track) => track.stop());
      stream = null;
    };
    const onHide = () => {
      if (!document.hidden) return;
      close();
      reportRef.current.onCancel();
    };

    void (async () => {
      try {
        const opened = await openCamera({
          facingMode: facing,
          width: { ideal: 1280 },
          height: { ideal: 960 },
        });
        stream = opened;
        const video = videoRef.current;
        // 권한을 묻는 사이에 닫았으면 켜자마자 끈다.
        if (closed || !video) return close();
        video.srcObject = opened;
        await video.play();
        if (closed) return;
        setLive(true);
        const devices = await navigator.mediaDevices.enumerateDevices();
        setSeveral(devices.filter(({ kind }) => kind === "videoinput").length > 1);
      } catch (error) {
        const wasClosed = closed;
        close();
        if (wasClosed) return;
        reportRef.current.onProblem(
          error instanceof CameraError ? error.kind : "busy",
        );
      }
    })();
    document.addEventListener("visibilitychange", onHide);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      close();
    };
  }, [facing]);

  return (
    <>
      <video
        ref={videoRef}
        muted
        playsInline
        className={`absolute inset-0 size-full object-cover ${facing === "user" ? "-scale-x-100" : ""}`}
      />
      {!live && (
        <p
          role="status"
          className="absolute inset-0 grid place-items-center p-4 text-center font-bold"
        >
          카메라 사용을 허용해 주세요
        </p>
      )}
      {live && (
        <svg
          viewBox="0 0 160 200"
          aria-hidden="true"
          className="absolute inset-0 size-full"
          fill="none"
          stroke="#F8F8F3"
          strokeWidth="1.5"
          strokeDasharray="4 5"
        >
          <ellipse cx="80" cy="88" rx="46" ry="62" />
        </svg>
      )}
      <div className="absolute inset-x-0 bottom-0 grid grid-cols-3 items-center justify-items-center bg-gradient-to-t from-ink/90 to-transparent p-3 pt-10">
        <button
          type="button"
          aria-label="카메라 끄기"
          onClick={onCancel}
          className="grid size-11 place-items-center rounded-full bg-ink/70"
        >
          <X aria-hidden="true" className="size-5" />
        </button>
        <button
          type="button"
          aria-label="찍기"
          disabled={!live}
          onClick={() => videoRef.current && onCapture(videoRef.current)}
          className="size-14 rounded-full border-4 border-ink bg-lime ring-2 ring-paper hover:bg-white disabled:opacity-40"
        />
        {several && (
          <button
            type="button"
            aria-label="앞뒤 카메라 바꾸기"
            onClick={() => {
              setLive(false);
              setFacing(facing === "user" ? "environment" : "user");
            }}
            className="grid size-11 place-items-center rounded-full bg-ink/70"
          >
            <SwitchCamera aria-hidden="true" className="size-5" />
          </button>
        )}
      </div>
    </>
  );
}
