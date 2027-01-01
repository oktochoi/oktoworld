"use client";

import { Lock, RotateCcw } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  FaceEngineError,
  createFaceEngine,
  type FaceEngine,
} from "@/engines/face/client";
import { frontalShape } from "@/engines/face/geometry";
import type { Point } from "@/engines/face/landmarks";
import { checkQuality, isBlocking } from "@/engines/face/quality";
import { compareFaces } from "@/engines/face/score";
import { cn } from "@/lib/utils";
import { playEnd, playStart } from "@/lib/track";
import type { ProblemKind } from "./messages";
import {
  PhotoError,
  boundsOf,
  copyFrame,
  readPhoto,
  readPixels,
  releasePhoto,
} from "./photo";
import { PhotoSlot, type Slot } from "./photo-slot";
import { MatchResult, type MatchReport } from "./result";

const EMPTY: [Slot, Slot] = [{ status: "empty" }, { status: "empty" }];
type Order = 0 | 1;

const photoOf = (slot: Slot) => ("photo" in slot ? slot.photo : null);
const isUsable = (slot: Slot): slot is Extract<Slot, { status: "ready" }> =>
  slot.status === "ready" && !slot.quality.issues.some(isBlocking);

/** 사진 두 장의 얼굴을 비교한다. 사진과 벡터는 이 컴포넌트의 메모리에만 있다. */
export function FaceMatch() {
  const [slots, setSlots] = useState<[Slot, Slot]>(EMPTY);
  const [progress, setProgress] = useState(0);
  const [report, setReport] = useState<MatchReport | null>(null);
  const [comparing, setComparing] = useState(false);
  const [failure, setFailure] = useState<"download" | "model" | null>(null);

  const stageRef = useRef<HTMLDivElement>(null);
  const slotsRef = useRef(slots);
  const engineRef = useRef<FaceEngine | null>(null);
  /** 사진을 바꾸거나 그만두면 번호가 올라가고, 늦게 온 답은 버린다. */
  const turnsRef = useRef<[number, number]>([0, 0]);
  const compareTurnRef = useRef(0);
  const loadedRef = useRef(false);

  const update = useCallback((order: Order, next: Slot) => {
    const current = slotsRef.current[order];
    const old = photoOf(current);
    if (old && old !== photoOf(next)) releasePhoto(old);
    const copy: [Slot, Slot] = [...slotsRef.current];
    copy[order] = next;
    slotsRef.current = copy;
    setSlots(copy);
  }, []);

  const closeEngine = useCallback(() => {
    engineRef.current?.dispose();
    engineRef.current = null;
    loadedRef.current = false;
    setProgress(0);
  }, []);

  /** 사진과 벡터를 메모리에서 내린다. 다 받은 모델은 다시 할 때 쓰려고 남긴다. */
  const reset = useCallback(() => {
    turnsRef.current = [turnsRef.current[0] + 1, turnsRef.current[1] + 1];
    compareTurnRef.current++;
    slotsRef.current.forEach((slot) => releasePhoto(photoOf(slot)));
    slotsRef.current = EMPTY;
    setSlots(EMPTY);
    setReport(null);
    setComparing(false);
    setFailure(null);
    if (!loadedRef.current) closeEngine();
  }, [closeEngine]);

  // 페이지를 떠나면 분석 스레드까지 닫는다.
  useEffect(
    () => () => {
      reset();
      closeEngine();
    },
    [reset, closeEngine],
  );

  const begin = (order: Order) => {
    if (slotsRef.current.every(({ status }) => status === "empty")) playStart();
    setReport(null);
    setFailure(null);
    setComparing(false);
    compareTurnRef.current++;
    return ++turnsRef.current[order];
  };

  const choose = (
    order: Order,
    photo: HTMLCanvasElement,
    faces: Point[][],
    face: number,
  ) =>
    update(order, {
      status: "ready",
      photo,
      faces,
      face,
      quality: checkQuality(readPixels(photo), faces[face]),
    });

  /** 모델은 첫 사진을 넣은 뒤에 내려받고, 두 번째 사진부터는 그대로 쓴다. */
  const findFaces = async (
    order: Order,
    turn: number,
    photo: HTMLCanvasElement,
  ) => {
    update(order, { status: "reading", photo });
    try {
      engineRef.current ??= createFaceEngine();
      const engine = engineRef.current;
      await engine.init(setProgress);
      loadedRef.current = true;
      setProgress(1);
      if (turnsRef.current[order] !== turn) return;
      const { faces } = await engine.detect(readPixels(photo));
      if (turnsRef.current[order] !== turn) return;
      if (faces.length === 0) {
        return update(order, { status: "problem", kind: "no-face", photo });
      }
      // 번호가 눈에 보이는 순서와 같게 왼쪽부터 센다.
      const sorted = faces
        .map((face) => ({ face, left: boundsOf(face).x }))
        .sort((a, b) => a.left - b.left)
        .map(({ face }) => face);
      if (sorted.length > 1) {
        update(order, { status: "choosing", photo, faces: sorted });
      } else {
        choose(order, photo, sorted, 0);
      }
    } catch (error) {
      if (turnsRef.current[order] !== turn) return;
      setProgress(0);
      update(order, {
        status: "problem",
        kind: error instanceof FaceEngineError ? error.reason : "model",
        photo,
      });
    }
  };

  const addFile = async (order: Order, file: File) => {
    const turn = begin(order);
    update(order, { status: "reading", photo: null });
    let photo: HTMLCanvasElement;
    try {
      photo = await readPhoto(file);
    } catch (error) {
      if (turnsRef.current[order] !== turn) return;
      return update(order, {
        status: "problem",
        kind: error instanceof PhotoError ? error.kind : "broken",
        photo: null,
      });
    }
    if (turnsRef.current[order] !== turn) return releasePhoto(photo);
    await findFaces(order, turn, photo);
  };

  const problem = (order: Order, kind: ProblemKind) =>
    update(order, { status: "problem", kind, photo: null });

  const compare = async () => {
    const [a, b] = slotsRef.current;
    const engine = engineRef.current;
    if (!isUsable(a) || !isUsable(b) || !engine) return;
    const turn = ++compareTurnRef.current;
    setFailure(null);
    setComparing(true);
    try {
      const startedAt = performance.now();
      const pair = [a, b] as const;
      const [first, second] = await Promise.all(
        pair.map(({ photo, faces, face }) =>
          engine.embed(readPixels(photo), faces[face]),
        ),
      );
      if (compareTurnRef.current !== turn) return;
      const shapes = pair.map(({ faces, face }) =>
        frontalShape(faces[face]),
      ) as MatchReport["shapes"];
      const similarity = compareFaces(
        { embedding: first.embedding, shape: shapes[0], pose: a.quality.pose },
        { embedding: second.embedding, shape: shapes[1], pose: b.quality.pose },
      );
      setReport({
        similarity,
        shapes,
        photos: [a.photo, b.photo],
        faces: [a.faces[a.face], b.faces[b.face]],
        aligned: [first.aligned, second.aligned],
        ms: performance.now() - startedAt,
      });
      playEnd("complete");
      requestAnimationFrame(() => {
        stageRef.current?.focus({ preventScroll: true });
        stageRef.current?.scrollIntoView({ block: "nearest" });
      });
    } catch (error) {
      if (compareTurnRef.current !== turn) return;
      setFailure(error instanceof FaceEngineError ? error.reason : "model");
    } finally {
      if (compareTurnRef.current === turn) setComparing(false);
    }
  };

  const ready = slots.filter(isUsable).length;
  const started = slots.some(({ status }) => status !== "empty");
  const blocked = slots.some(
    (slot) => slot.status === "ready" && !isUsable(slot),
  );

  return (
    <div
      ref={stageRef}
      tabIndex={-1}
      role="group"
      aria-label="AI 닮은꼴 찾기 화면"
      className="overflow-hidden rounded-panel bg-lilac p-4 text-ink outline-none sm:p-6"
    >
      {report ? (
        <MatchResult
          report={report}
          onBack={() => setReport(null)}
          onReset={reset}
        />
      ) : (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,620px)_1fr] lg:gap-8">
          <div className="grid grid-cols-2 items-start gap-3 sm:gap-4">
            {([0, 1] as const).map((order) => (
              <PhotoSlot
                key={order}
                order={order}
                slot={slots[order]}
                progress={progress}
                onFile={(file) => void addFile(order, file)}
                onCamera={() => {
                  begin(order);
                  // 카메라는 한 번에 하나만 켠다.
                  const other = order === 0 ? 1 : 0;
                  if (slotsRef.current[other].status === "camera") {
                    update(other, { status: "empty" });
                  }
                  update(order, { status: "camera" });
                }}
                onCapture={(video) => {
                  const turn = begin(order);
                  const photo = copyFrame(
                    video,
                    video.videoWidth,
                    video.videoHeight,
                  );
                  void findFaces(order, turn, photo);
                }}
                onProblem={(kind) => problem(order, kind)}
                onChoose={(face) => {
                  const slot = slotsRef.current[order];
                  if (slot.status !== "choosing") return;
                  begin(order);
                  choose(order, slot.photo, slot.faces, face);
                }}
                onChooseAgain={() => {
                  const slot = slotsRef.current[order];
                  if (slot.status !== "ready") return;
                  begin(order);
                  update(order, {
                    status: "choosing",
                    photo: slot.photo,
                    faces: slot.faces,
                  });
                }}
                onRetry={() => {
                  const photo = photoOf(slotsRef.current[order]);
                  if (photo) void findFaces(order, begin(order), photo);
                }}
                onClear={() => {
                  begin(order);
                  update(order, { status: "empty" });
                  // 기다리는 사진이 더 없으면 내려받기도 멈춘다.
                  const waiting = slotsRef.current.some(
                    ({ status }) => status === "reading",
                  );
                  if (!loadedRef.current && !waiting) closeEngine();
                }}
              />
            ))}
          </div>

          <div className="flex flex-col justify-center gap-4">
            {/* 좁은 화면에서는 사진을 넣고 나면 분석 버튼이 바로 보이게 한다. */}
            <div className={cn(started && "hidden lg:block")}>
              <h2 className="text-2xl font-extrabold leading-tight md:text-[28px]">
                우리는 얼마나 닮았을까?
              </h2>
              <p className="mt-2">
                친구, 가족, 어릴 적의 나. 궁금한 두 얼굴을 넣으면 AI가 얼굴마다
                숫자 256개를 뽑아 비교해요.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                size="lg"
                disabled={ready < 2 || comparing}
                onClick={() => void compare()}
              >
                {comparing ? "두 얼굴을 비교하는 중" : "닮은 정도 분석하기"}
              </Button>
              {started && (
                <Button variant="outline" size="lg" onClick={reset}>
                  <RotateCcw aria-hidden="true" />
                  모두 지우기
                </Button>
              )}
            </div>
            <p role="status" className="text-[15px] font-semibold">
              {failure
                ? "분석을 끝내지 못했어요. 한 번 더 눌러 주세요. 계속 안 되면 다른 탭을 닫아 보세요."
                : blocked
                  ? "빨간 글씨가 있는 사진을 바꾸면 분석할 수 있어요."
                  : ready === 2
                    ? "준비됐어요."
                    : ready === 1
                      ? "한 장만 더 넣으면 돼요."
                      : ""}
            </p>
            <div className="flex gap-2.5 border-t border-ink/20 pt-4 text-[15px] leading-normal">
              <Lock aria-hidden="true" className="mt-0.5 size-[18px] shrink-0" />
              <p>
                사진은 이 기기 밖으로 나가지 않아요. 분석도 브라우저 안에서 하고,
                페이지를 떠나면 사진과 분석 값이 사라져요. 처음 한 번만 분석
                모델 약 14MB를 내려받아요. 다른 사람의 사진은 허락을 받고
                넣어 주세요.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
