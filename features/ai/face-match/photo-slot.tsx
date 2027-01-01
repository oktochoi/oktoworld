"use client";

import { Camera, ImagePlus, RefreshCw, ScanFace, Users } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { CopyAddress } from "@/components/content/copy-address";
import { Button } from "@/components/ui/button";
import type { Point } from "@/engines/face/landmarks";
import type { Quality } from "@/engines/face/quality";
import { isBlocking } from "@/engines/face/quality";
import { inAppHelp } from "@/lib/in-app";
import { cn } from "@/lib/utils";
import { CameraView } from "./camera-view";
import { ISSUES, PROBLEMS, type ProblemKind } from "./messages";
import { FACE_COLORS, FaceOutline } from "./outline";
import { boundsOf, context2d, portraitBox } from "./photo";

export type Slot =
  | { status: "empty" }
  | { status: "camera" }
  | { status: "reading"; photo: HTMLCanvasElement | null }
  | { status: "problem"; kind: ProblemKind; photo: HTMLCanvasElement | null }
  | { status: "choosing"; photo: HTMLCanvasElement; faces: Point[][] }
  | {
      status: "ready";
      photo: HTMLCanvasElement;
      faces: Point[][];
      face: number;
      quality: Quality;
    };

const ASPECT = 4 / 5;

export function PhotoSlot({
  order,
  slot,
  progress,
  onFile,
  onCamera,
  onCapture,
  onProblem,
  onChoose,
  onChooseAgain,
  onRetry,
  onClear,
}: {
  order: 0 | 1;
  slot: Slot;
  /** 모델을 내려받은 비율. 다 받았으면 1. */
  progress: number;
  onFile: (file: File) => void;
  onCamera: () => void;
  onCapture: (video: HTMLVideoElement) => void;
  onProblem: (kind: ProblemKind) => void;
  onChoose: (face: number) => void;
  onChooseAgain: () => void;
  onRetry: () => void;
  onClear: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const name = order === 0 ? "첫 번째 얼굴" : "두 번째 얼굴";
  const color = FACE_COLORS[order];
  const pick = () => inputRef.current?.click();
  const help = slot.status === "problem" ? inAppHelp("카메라", slot.kind) : null;

  return (
    <section
      aria-label={name}
      onDragOver={(event) => {
        event.preventDefault();
        setDragging(true);
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node)) {
          setDragging(false);
        }
      }}
      onDrop={(event) => {
        event.preventDefault();
        setDragging(false);
        const file = event.dataTransfer.files[0];
        if (file) onFile(file);
      }}
      className="min-w-0"
    >
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          // 같은 사진을 다시 골라도 반응하게 비운다.
          event.target.value = "";
          if (file) onFile(file);
        }}
      />
      <div
        className={cn(
          "on-dark relative aspect-[4/5] overflow-hidden rounded-cover bg-ink text-paper",
          dragging && "outline outline-4 outline-offset-2 outline-blue",
        )}
      >
        {slot.status === "empty" && (
          <Empty
            color={color}
            name={name}
            onPick={pick}
            onCamera={onCamera}
          />
        )}
        {slot.status === "camera" && (
          <CameraView
            onCapture={onCapture}
            onProblem={onProblem}
            onCancel={onClear}
          />
        )}
        {slot.status === "reading" && (
          <>
            {slot.photo && <Picture photo={slot.photo} dim />}
            <Reading progress={progress} onCancel={onClear} />
          </>
        )}
        {slot.status === "problem" && (
          <>
            {slot.photo && <Picture photo={slot.photo} dim />}
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 overflow-y-auto p-3 text-center">
              <div role="alert">
                <p className="font-extrabold leading-snug">
                  {help ? "카메라를 켜지 못했어요" : PROBLEMS[slot.kind][0]}
                </p>
                <p className="mt-1 text-sm leading-normal">
                  {help ? "대신 사진을 골라도 돼요." : PROBLEMS[slot.kind][1]}
                </p>
              </div>
              <div className="flex flex-wrap justify-center gap-2">
                {(slot.kind === "download" || slot.kind === "model") && (
                  <Button variant="signal" className="px-4" onClick={onRetry}>
                    다시 시도
                  </Button>
                )}
                {!help && (slot.kind === "denied" || slot.kind === "busy") && (
                  <Button variant="signal" className="px-4" onClick={onCamera}>
                    카메라 다시 켜기
                  </Button>
                )}
                <Button variant="onDark" className="px-4" onClick={pick}>
                  사진 고르기
                </Button>
              </div>
            </div>
          </>
        )}
        {slot.status === "choosing" && (
          <Chooser photo={slot.photo} faces={slot.faces} onChoose={onChoose} />
        )}
        {slot.status === "ready" && (
          <Portrait
            photo={slot.photo}
            face={slot.faces[slot.face]}
            color={color}
            name={name}
          />
        )}
      </div>

      {help && (
        <div className="mt-2 space-y-2 text-[15px] leading-snug">
          <p className="font-bold">{help.title}</p>
          <p>{help.text}</p>
          <CopyAddress variant="outline" className="px-4" />
          <SlotAction onClick={onCamera}>
            <Camera aria-hidden="true" />
            카메라 다시 켜기
          </SlotAction>
        </div>
      )}
      {slot.status === "ready" && (
        <div className="mt-2">
          <div className="flex flex-wrap gap-x-4">
            <SlotAction onClick={pick}>
              <ImagePlus aria-hidden="true" />
              사진 바꾸기
            </SlotAction>
            <SlotAction onClick={onCamera}>
              <Camera aria-hidden="true" />
              새로 찍기
            </SlotAction>
            {slot.faces.length > 1 && (
              <SlotAction onClick={onChooseAgain}>
                <Users aria-hidden="true" />
                다른 얼굴
              </SlotAction>
            )}
          </div>
          {slot.quality.issues.length > 0 && (
            <ul role="status" className="space-y-1 text-[15px] leading-snug">
              {slot.quality.issues.map((issue) => (
                <li
                  key={issue}
                  className={cn(isBlocking(issue) && "font-bold text-destructive")}
                >
                  {ISSUES[issue]}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      {slot.status === "choosing" && (
        <div className="mt-2">
          <p role="status" className="text-[15px] font-semibold">
            얼굴 {slot.faces.length}개를 찾았어요. 비교할 얼굴을 누르세요.
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {slot.faces.map((face, index) => (
              <button
                key={index}
                type="button"
                aria-label={`왼쪽에서 ${index + 1}번째 얼굴 고르기`}
                onClick={() => onChoose(index)}
                className="relative size-14 overflow-hidden rounded-control border-2 border-ink hover:border-blue"
              >
                <FaceThumb photo={slot.photo} face={face} />
                <span className="absolute left-0 top-0 grid size-5 place-items-center rounded-br-lg bg-lime text-[13px] font-extrabold">
                  {index + 1}
                </span>
              </button>
            ))}
          </div>
          <SlotAction onClick={pick}>
            <RefreshCw aria-hidden="true" />
            사진 바꾸기
          </SlotAction>
        </div>
      )}
    </section>
  );
}

function SlotAction(props: React.ComponentProps<"button">) {
  return (
    <button
      type="button"
      className="inline-flex min-h-11 items-center gap-1.5 text-[15px] font-semibold underline-offset-4 hover:underline [&_svg]:size-4"
      {...props}
    />
  );
}

function Empty({
  color,
  name,
  onPick,
  onCamera,
}: {
  color: string;
  name: string;
  onPick: () => void;
  onCamera: () => void;
}) {
  return (
    <>
      <svg
        viewBox="0 0 160 200"
        aria-hidden="true"
        className="absolute inset-0 size-full opacity-60"
        fill="none"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeDasharray="0.1 6"
      >
        <path d="M80 24c30 0 45 24 44 54-1 40-20 70-44 70S37 118 36 78C35 48 50 24 80 24z" />
        <path d="M50 74c6-6 16-6 22 0M88 74c6-6 16-6 22 0M80 78v24M68 122c8 6 16 6 24 0" />
      </svg>
      <div className="absolute inset-x-0 bottom-0 flex flex-col gap-2 bg-gradient-to-t from-ink via-ink/95 to-transparent p-3 pt-14 sm:p-4 sm:pt-16">
        <p className="text-center font-bold">{name}</p>
        <Button variant="signal" className="w-full px-2" onClick={onPick}>
          <ImagePlus aria-hidden="true" />
          사진 고르기
        </Button>
        <Button variant="onDark" className="w-full px-2" onClick={onCamera}>
          <Camera aria-hidden="true" />
          카메라로 찍기
        </Button>
      </div>
    </>
  );
}

function Reading({
  progress,
  onCancel,
}: {
  progress: number;
  onCancel: () => void;
}) {
  const percent = Math.round(progress * 100);
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-4 text-center">
      <ScanFace aria-hidden="true" className="size-8" />
      <p role="status" className="font-bold leading-snug">
        {progress < 1 ? "분석 모델을 내려받는 중이에요" : "얼굴을 찾는 중이에요"}
      </p>
      {progress < 1 && (
        <div
          role="progressbar"
          aria-label="모델 내려받기"
          aria-valuenow={percent}
          aria-valuemin={0}
          aria-valuemax={100}
          className="h-2 w-full max-w-40 overflow-hidden rounded-full bg-paper/25"
        >
          <div className="h-full bg-lime" style={{ width: `${percent}%` }} />
        </div>
      )}
      <Button variant="onDark" className="px-4" onClick={onCancel}>
        그만두기
      </Button>
    </div>
  );
}

/** 사진 전체를 보여 준다. 사진은 화면 밖 캔버스에 있고 여기에는 줄여서 그린다. */
function Picture({
  photo,
  dim = false,
}: {
  photo: HTMLCanvasElement;
  dim?: boolean;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || !photo.width) return;
    const scale = Math.min(1, 900 / Math.max(photo.width, photo.height));
    canvas.width = Math.round(photo.width * scale);
    canvas.height = Math.round(photo.height * scale);
    context2d(canvas).drawImage(photo, 0, 0, canvas.width, canvas.height);
  }, [photo]);
  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      className={cn(
        "absolute inset-0 size-full object-contain",
        dim && "opacity-20",
      )}
    />
  );
}

function Chooser({
  photo,
  faces,
  onChoose,
}: {
  photo: HTMLCanvasElement;
  faces: Point[][];
  onChoose: (face: number) => void;
}) {
  // object-contain으로 놓인 사진의 자리를 백분율로 구한다.
  const aspect = photo.width / photo.height;
  const wide = aspect > ASPECT;
  const width = wide ? 100 : (aspect / ASPECT) * 100;
  const height = wide ? (ASPECT / aspect) * 100 : 100;
  return (
    <>
      <Picture photo={photo} />
      <div
        className="absolute"
        style={{
          width: `${width}%`,
          height: `${height}%`,
          left: `${(100 - width) / 2}%`,
          top: `${(100 - height) / 2}%`,
        }}
      >
        {faces.map((face, index) => {
          const box = boundsOf(face);
          return (
            <button
              key={index}
              type="button"
              // 같은 일을 하는 얼굴 단추가 사진 아래에 있다.
              tabIndex={-1}
              aria-hidden="true"
              onClick={() => onChoose(index)}
              className="absolute -translate-x-1/2 -translate-y-1/2 rounded-control border-[3px] border-lime hover:bg-lime/30"
              style={{
                left: `${((box.x + box.width / 2) / photo.width) * 100}%`,
                top: `${((box.y + box.height / 2) / photo.height) * 100}%`,
                width: `${(box.width / photo.width) * 116}%`,
                height: `${(box.height / photo.height) * 116}%`,
              }}
            >
              <span className="absolute -left-0.5 -top-0.5 grid size-6 place-items-center rounded-tl-[9px] rounded-br-lg bg-lime text-sm font-extrabold text-ink">
                {index + 1}
              </span>
            </button>
          );
        })}
      </div>
    </>
  );
}

function FaceThumb({
  photo,
  face,
}: {
  photo: HTMLCanvasElement;
  face: Point[];
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!ref.current || !photo.width) return;
    const { x, y, width, height } = portraitBox(photo, face, 1);
    context2d(ref.current).drawImage(photo, x, y, width, height, 0, 0, 112, 112);
  }, [photo, face]);
  return (
    <canvas ref={ref} width={112} height={112} aria-hidden="true" className="size-full" />
  );
}

/** 비교할 얼굴을 가운데 놓고 실제로 찾은 특징점을 선으로 잇는다. */
export function Portrait({
  photo,
  face,
  color,
  name,
}: {
  photo: HTMLCanvasElement;
  face: Point[];
  color: string;
  name: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const box = portraitBox(photo, face, ASPECT);
  const { x, y, width, height } = box;

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || !photo.width) return;
    canvas.width = 640;
    canvas.height = 800;
    context2d(canvas).drawImage(photo, x, y, width, height, 0, 0, 640, 800);
  }, [photo, x, y, width, height]);

  return (
    <>
      <canvas
        ref={ref}
        role="img"
        aria-label={`${name}로 비교할 사진`}
        className="absolute inset-0 size-full"
      />
      <svg
        viewBox={`0 0 ${width} ${height}`}
        aria-hidden="true"
        strokeWidth={width / 170}
        className="absolute inset-0 size-full"
      >
        <FaceOutline
          at={(index) => [face[index].x - x, face[index].y - y]}
          color={color}
          animated
        />
      </svg>
    </>
  );
}
