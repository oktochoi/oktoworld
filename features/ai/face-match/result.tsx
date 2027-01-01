"use client";

import { ArrowLeft, Download, RotateCcw, Share2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import type { PixelImage } from "@/engines/face/align";
import { BASIS, SEPARATION } from "@/engines/face/calibration";
import type { Shape } from "@/engines/face/geometry";
import type { Point, RegionId } from "@/engines/face/landmarks";
import type { PartId, Similarity } from "@/engines/face/score";
import { cn } from "@/lib/utils";
import { shared } from "@/lib/track";
import { CompareViewer, type View } from "./compare-viewer";
import { headline, meaning } from "./messages";
import { FACE_COLORS } from "./outline";
import { context2d } from "./photo";
import { drawShareCard, type CardFormat } from "./share-card";

export interface MatchReport {
  similarity: Similarity;
  photos: [HTMLCanvasElement, HTMLCanvasElement];
  faces: [Point[], Point[]];
  shapes: [Shape, Shape];
  /** 모델에 실제로 넣은 128×128 얼굴. */
  aligned: [PixelImage, PixelImage];
  /** 분석을 누른 뒤 결과가 나올 때까지. */
  ms: number;
}

export const PARTS: { id: PartId; label: string }[] = [
  { id: "contour", label: "얼굴 윤곽" },
  { id: "eyes", label: "눈과 눈썹" },
  { id: "nose", label: "코" },
  { id: "mouth", label: "입" },
  { id: "layout", label: "이목구비 위치" },
];

export function MatchResult({
  report,
  onBack,
  onReset,
}: {
  report: MatchReport;
  onBack: () => void;
  onReset: () => void;
}) {
  const [view, setView] = useState<View>("photo");
  const [region, setRegion] = useState<RegionId | null>(null);
  const { index, parts, cosine } = report.similarity;

  const show = (part: PartId) => {
    const next = part === "layout" ? null : part;
    setRegion(view === "line" && region === next ? null : next);
    setView("line");
  };

  return (
    <div className="match-in">
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,480px)_1fr] lg:gap-8">
        <CompareViewer
          report={report}
          view={view}
          region={region}
          onView={(next) => {
            setView(next);
            setRegion(null);
          }}
        />

        <div>
          <div role="status">
            <h2 className="text-2xl font-extrabold leading-tight md:text-[28px]">
              {headline(index)}
            </h2>
            <p className="mt-2 flex items-baseline gap-2">
              <span className="font-bold">닮음 지수</span>
              <strong className="text-[56px] font-extrabold leading-none tabular-nums text-blue">
                {index}
              </strong>
            </p>
          </div>
          <Scale index={index} />
          <p className="mt-2 leading-normal">{meaning(index)}</p>
          {index >= 99 && (
            <p className="mt-1 leading-normal">
              같은 사람의 사진 두 장에서도 이 정도 값이 나와요. 하지만 같은
              사람인지 판별해 주는 숫자는 아니에요.
            </p>
          )}

          <h3 className="mt-6 text-lg font-bold">어디가 닮았을까</h3>
          {parts ? (
            <>
              <p className="text-[15px]">
                얼굴에서 찾은 점의 모양만 따로 비교했어요. 누르면 겹쳐 볼 수
                있어요.
              </p>
              <ul className="mt-2 grid gap-x-6 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                {PARTS.map(({ id, label }) => {
                  const active =
                    view === "line" &&
                    (id === "layout" ? region === null : region === id);
                  return (
                    <li key={id}>
                      <button
                        type="button"
                        aria-pressed={active}
                        onClick={() => show(id)}
                        className="group block min-h-11 w-full py-1.5 text-left"
                      >
                        <span className="flex justify-between text-[15px] font-semibold">
                          <span
                            className={cn(
                              "underline-offset-4 group-hover:underline",
                              active && "underline decoration-2",
                            )}
                          >
                            {label}
                          </span>
                          <span className="tabular-nums">{parts[id]}</span>
                        </span>
                        <span className="mt-1 block h-2 overflow-hidden rounded-full bg-ink/15">
                          <span
                            className={cn(
                              "block h-full rounded-full",
                              active ? "bg-blue" : "bg-ink",
                            )}
                            style={{ width: `${parts[id]}%` }}
                          />
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </>
          ) : (
            <p className="mt-1">
              고개가 많이 돌아간 사진이 있어서 부위별 값은 계산하지 않았어요.
              정면 사진 두 장이면 볼 수 있어요.
            </p>
          )}

          <div className="mt-5 flex flex-wrap gap-2">
            <Button variant="outline" onClick={onBack}>
              <ArrowLeft aria-hidden="true" />
              사진 바꾸기
            </Button>
            <Button variant="outline" onClick={onReset}>
              <RotateCcw aria-hidden="true" />
              처음부터 다시
            </Button>
          </div>
        </div>
      </div>

      <div className="mt-6 grid gap-6 border-t border-ink/20 pt-5 lg:grid-cols-[minmax(0,480px)_1fr] lg:gap-8">
        <SaveCard report={report} />
        <section aria-labelledby="how-computed">
          <h3 id="how-computed" className="text-lg font-bold">
            이 결과가 나온 과정
          </h3>
          <div className="mt-2 flex items-center gap-3">
            {report.aligned.map((face, order) => (
              <AlignedFace key={order} face={face} order={order} />
            ))}
            <p className="text-[15px] leading-normal">
              AI가 실제로 본 얼굴이에요. 눈, 코, 입을 정해진 자리에 맞추고
              128×128로 줄였어요. 여기까지 {Math.round(report.ms)}ms 걸렸어요.
            </p>
          </div>
          <dl className="mt-3 space-y-2 text-[15px] leading-normal">
            <div>
              <dt className="inline font-bold">닮음 지수: </dt>
              <dd className="inline">
                얼굴마다 뽑은 숫자 256개의 방향을 비교했어요. 코사인 유사도는{" "}
                {cosine.toFixed(3)}이에요.
              </dd>
            </div>
            <div>
              <dt className="inline font-bold">부위별 값: </dt>
              <dd className="inline">
                위와 별개로 점의 위치만 비교했어요. 표정과 각도에 흔들려서
                참고만 하세요. 같은 사람 두 장과 다른 사람 두 장 중 같은 쪽을
                골라내는 시험에서 닮음 지수는 {percent(SEPARATION.embedding)},
                부위별 값은 {percent(SEPARATION.contour)}~
                {percent(SEPARATION.eyes)}를 맞혔어요. 50%면 찍는 것과 같아요.
              </dd>
            </div>
            <div>
              <dt className="inline font-bold">믿을 수 있는 범위: </dt>
              <dd className="inline">
                컴퓨터가 만든 동아시아인 {BASIS.people}명의 얼굴로 기준을 잡은
                재미용 지표예요. 성별이 같으면 남남도 70 안팎이 흔하고, 다른
                인종의 얼굴에는 기준이 맞지 않을 수 있어요. 같은 사람인지,
                가족인지는 알 수 없어요.
              </dd>
            </div>
          </dl>
        </section>
      </div>
    </div>
  );
}

const percent = (value: number) => `${(value * 100).toFixed(value > 0.99 ? 1 : 0)}%`;

/** 지수가 남남 사이의 어디쯤인지 보여 주는 눈금. */
function Scale({ index }: { index: number }) {
  return (
    <div aria-hidden="true" className="mt-3">
      <div className="relative h-3 rounded-full bg-ink/15">
        <div
          className="h-full rounded-full bg-blue"
          style={{ width: `${index}%` }}
        />
        <span className="absolute left-1/2 top-0 h-full w-0.5 bg-ink" />
      </div>
      <p className="mt-1 text-center text-sm">남남의 중간</p>
    </div>
  );
}

function AlignedFace({ face, order }: { face: PixelImage; order: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!ref.current) return;
    const image = new ImageData(
      face.data as Uint8ClampedArray<ArrayBuffer>,
      face.width,
      face.height,
    );
    context2d(ref.current).putImageData(image, 0, 0);
  }, [face]);
  return (
    <canvas
      ref={ref}
      width={face.width}
      height={face.height}
      role="img"
      aria-label={`정렬한 ${order === 0 ? "첫" : "두"} 번째 얼굴`}
      className="size-16 shrink-0 rounded-control border-[3px] sm:size-20"
      style={{ borderColor: FACE_COLORS[order] }}
    />
  );
}

/** 결과 이미지는 버튼을 누른 순간에만 만든다. */
function SaveCard({ report }: { report: MatchReport }) {
  const [format, setFormat] = useState<CardFormat>("story");
  const [withPhotos, setWithPhotos] = useState(true);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [canShare, setCanShare] = useState(false);
  useEffect(() => {
    const probe = new File([], "a.png", { type: "image/png" });
    setCanShare(Boolean(navigator.canShare?.({ files: [probe] })));
  }, []);

  const make = async (share: boolean) => {
    setBusy(true);
    setMessage("");
    try {
      const blob = await drawShareCard(report, { format, withPhotos });
      const file = new File([blob], `okto-face-match-${format}.png`, {
        type: "image/png",
      });
      if (share) {
        await navigator.share({ files: [file] });
        shared("native");
      } else {
        const url = URL.createObjectURL(file);
        const link = document.createElement("a");
        link.href = url;
        link.download = file.name;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 10_000);
        shared("image_save");
        setMessage("이미지를 저장했어요.");
      }
    } catch (error) {
      // 공유 창을 그냥 닫은 것은 오류가 아니다.
      if ((error as Error).name !== "AbortError") {
        setMessage("이미지를 만들지 못했어요. 다시 눌러 주세요.");
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <section aria-labelledby="save-card">
      <h3 id="save-card" className="text-lg font-bold">
        결과 이미지로 남기기
      </h3>
      <fieldset className="mt-2">
        <legend className="sr-only">이미지 모양</legend>
        <div className="flex flex-wrap gap-2">
          {(
            [
              ["story", "세로 1080×1920"],
              ["square", "정사각형 1080×1080"],
            ] as const
          ).map(([id, label]) => (
            <label
              key={id}
              className={cn(
                "flex min-h-11 cursor-pointer items-center gap-2 rounded-control border px-3 text-[15px] font-semibold",
                "has-[:focus-visible]:outline has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-blue",
                format === id ? "border-ink bg-ink text-paper" : "border-ink/40",
              )}
            >
              <input
                type="radio"
                name="card-format"
                checked={format === id}
                onChange={() => setFormat(id)}
                className="sr-only"
              />
              <span
                aria-hidden="true"
                className={cn(
                  "w-3 rounded-[2px] border-2 border-current",
                  id === "story" ? "h-5" : "h-3",
                )}
              />
              {label}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="mt-1 flex min-h-11 cursor-pointer items-center gap-2.5 text-[15px] font-semibold">
        <input
          type="checkbox"
          checked={withPhotos}
          onChange={(event) => setWithPhotos(event.target.checked)}
          className="size-5 accent-blue"
        />
        얼굴 사진 넣기 (끄면 윤곽선만 들어가요)
      </label>
      <div className="mt-1 flex flex-wrap gap-2">
        <Button disabled={busy} onClick={() => void make(false)}>
          <Download aria-hidden="true" />
          이미지 저장
        </Button>
        {canShare && (
          <Button
            variant="outline"
            disabled={busy}
            onClick={() => void make(true)}
          >
            <Share2 aria-hidden="true" />
            이미지 공유
          </Button>
        )}
      </div>
      <p role="status" className="mt-2 min-h-6 text-[15px]">
        {message}
      </p>
    </section>
  );
}
