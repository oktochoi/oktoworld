import { Camera, Hand } from "lucide-react";
import { useEffect, useRef } from "react";
import { Artwork } from "@/components/artwork";
import { CopyAddress } from "@/components/content/copy-address";
import { ShareButton } from "@/components/content/share-button";
import { Button } from "@/components/ui/button";
import type { CalibrationStep } from "@/engines/vision/blink";
import type { TrackerErrorKind } from "@/engines/vision/face-tracker";
import { inAppHelp } from "@/lib/in-app";
import { ordinal, type GameState } from "./controller";

/** 무대 가운데에 놓는 안내. 게임이 돌아가는 동안에는 하나도 보이지 않는다. */
function Panel({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative z-10 flex min-h-full flex-col items-center justify-center gap-4 px-5 py-14 text-center">
      {children}
    </div>
  );
}

const heading = "text-[26px] font-extrabold leading-tight md:text-[32px]";

export function Intro({
  onCamera,
  onKeys,
}: {
  onCamera: () => void;
  onKeys: () => void;
}) {
  return (
    <>
      <Artwork
        id="corridor"
        sizes="(min-width: 768px) 600px, 100vw"
        eager
        className="absolute inset-0 size-full opacity-20 md:left-auto md:right-0 md:w-1/2 md:opacity-100"
      />
      <div className="relative z-10 flex min-h-full flex-col items-center justify-center gap-4 px-5 py-14 text-center md:w-1/2 md:items-start md:pl-10 md:text-left">
        <h2 className={heading}>눈으로 하는 공포 게임</h2>
        <p className="max-w-[30em]">
          카메라가 내 눈 깜빡임을 알아채요. 무서운 그림과 갑자기 큰 소리가
          나옵니다. 소리를 켜고 어두운 곳에서 해 보세요.
        </p>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button variant="signal" size="lg" onClick={onCamera}>
            <Camera aria-hidden="true" />
            카메라로 하기
          </Button>
          <Button variant="onDark" size="lg" onClick={onKeys}>
            <Hand aria-hidden="true" />
            카메라 없이 하기
          </Button>
        </div>
        <p className="max-w-[34em] text-[15px] leading-normal text-paper/85">
          카메라 영상은 이 기기에서 눈을 떴는지만 확인하고 바로 버려요. 저장하거나
          보내지 않아요. 카메라로 하면 처음에 약 7MB를 내려받습니다.
        </p>
      </div>
    </>
  );
}

export function Loading({
  withCamera,
  progress,
  onCancel,
}: {
  withCamera: boolean;
  progress: number;
  onCancel: () => void;
}) {
  const percent = Math.round(progress * 100);
  return (
    <Panel>
      <p role="status" className="text-xl font-extrabold">
        {!withCamera
          ? "복도에 불을 켜는 중이에요"
          : progress === 0
            ? "카메라 사용을 허용해 주세요"
            : progress < 1
              ? "눈을 알아보는 모델을 내려받는 중이에요"
              : "카메라와 모델을 준비하는 중이에요"}
      </p>
      {withCamera && (
        <>
          <div
            role="progressbar"
            aria-label="내려받기"
            aria-valuenow={percent}
            aria-valuemin={0}
            aria-valuemax={100}
            className="h-2 w-56 overflow-hidden rounded-full bg-paper/20"
          >
            <div
              className="h-full bg-lime"
              style={{ width: `${percent}%` }}
            />
          </div>
          <Button variant="onDark" onClick={onCancel}>
            그만두기
          </Button>
        </>
      )}
    </Panel>
  );
}

const STEPS: Record<CalibrationStep, string> = {
  open: "눈을 편하게 뜨고 화면을 보세요",
  close: "이제 눈을 꾹 감았다가 뜨세요",
  reopen: "눈을 뜨세요",
  done: "준비됐어요",
};

export function Calibration({
  video,
  step,
  faceVisible,
  meterRef,
  onKeys,
}: {
  video: HTMLVideoElement;
  step: CalibrationStep;
  faceVisible: boolean;
  /** 지금 읽은 눈 감김 정도를 매 프레임 그려 넣는 막대. */
  meterRef: React.RefObject<HTMLDivElement | null>;
  onKeys: () => void;
}) {
  const frameRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    video.className = "size-full -scale-x-100 object-cover";
    frameRef.current?.append(video);
  }, [video]);

  return (
    <Panel>
      <p role="status" className="text-xl font-extrabold">
        {faceVisible ? STEPS[step] : "얼굴이 화면 가운데에 오게 해 주세요"}
      </p>
      <div
        ref={frameRef}
        className="aspect-[4/3] w-64 overflow-hidden rounded-cover bg-paper/10"
      />
      <div className="w-64">
        <div className="flex justify-between text-sm text-paper/80">
          <span>뜸</span>
          <span>감음</span>
        </div>
        <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-paper/20">
          <div ref={meterRef} className="h-full origin-left scale-x-0 bg-lime" />
        </div>
      </div>
      <p className="max-w-[28em] text-[15px] text-paper/85">
        막대가 잘 움직이지 않으면 얼굴에 빛이 닿게 하거나 안경을 벗어 보세요.
      </p>
      <Button variant="onDark" onClick={onKeys}>
        카메라 없이 하기
      </Button>
    </Panel>
  );
}

const ERRORS: Record<TrackerErrorKind | "graphics", [string, string]> = {
  unsupported: [
    "이 브라우저에서는 카메라를 쓸 수 없어요",
    "최신 브라우저에서 열거나 카메라 없이 해 보세요.",
  ],
  denied: [
    "카메라 권한이 꺼져 있어요",
    "주소창 옆의 사이트 설정에서 카메라를 허용한 뒤 다시 시도해 주세요.",
  ],
  "no-camera": [
    "카메라를 찾지 못했어요",
    "카메라를 연결하고 다시 시도하거나 카메라 없이 해 보세요.",
  ],
  busy: [
    "카메라를 켜지 못했어요",
    "화상 회의처럼 카메라를 쓰는 다른 앱을 닫고 다시 시도해 주세요.",
  ],
  download: [
    "모델을 내려받지 못했어요",
    "인터넷 연결을 확인하고 다시 시도해 주세요.",
  ],
  model: [
    "이 기기에서는 얼굴 인식을 실행하지 못했어요",
    "카메라 없이도 같은 규칙으로 할 수 있어요.",
  ],
  graphics: [
    "3D 화면을 만들지 못했어요",
    "브라우저 설정에서 하드웨어 가속을 켜거나 다른 브라우저에서 열어 주세요.",
  ],
};

export type ErrorKind = keyof typeof ERRORS;

export function ErrorPanel({
  kind,
  onRetry,
  onKeys,
}: {
  kind: ErrorKind;
  onRetry: () => void;
  onKeys: () => void;
}) {
  const [title, description] = ERRORS[kind];
  const help = inAppHelp("카메라", kind);
  return (
    <Panel>
      <div role="alert">
        <p className="text-xl font-extrabold">{help?.title ?? title}</p>
        <p className="mx-auto mt-1 max-w-[420px]">{help?.text ?? description}</p>
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        {help && <CopyAddress variant="signal" />}
        <Button variant={help ? "onDark" : "signal"} onClick={onRetry}>
          다시 시도
        </Button>
        {kind !== "graphics" && (
          <Button variant="onDark" onClick={onKeys}>
            카메라 없이 하기
          </Button>
        )}
      </div>
    </Panel>
  );
}

export function Paused({
  byFace,
  onResume,
}: {
  byFace: boolean;
  onResume: () => void;
}) {
  return (
    <div className="absolute inset-0 z-10 bg-ink/80">
      <Panel>
        <p role="status" className="text-xl font-extrabold">
          {byFace ? "얼굴이 보이지 않아서 멈췄어요" : "잠시 멈췄어요"}
        </p>
        <p>
          {byFace
            ? "눈을 뜬 얼굴이 카메라에 보이면 바로 이어집니다."
            : "귀신은 아직 그 자리에 있어요."}
        </p>
        {!byFace && (
          <Button variant="signal" size="lg" onClick={onResume}>
            이어서 하기
          </Button>
        )}
      </Panel>
    </div>
  );
}

function clock(ms: number) {
  const seconds = Math.floor(ms / 1000);
  const minutes = Math.floor(seconds / 60);
  return `${minutes ? `${minutes}분 ` : ""}${seconds % 60}초`;
}

export function Result({
  state,
  best,
  onRestart,
  onExit,
}: {
  state: GameState;
  /** 이번 판까지 넘긴 밤의 최고. */
  best: number;
  onRestart: () => void;
  onExit: () => void;
}) {
  const { score, night, survivedMs, safeBlinks, hits } = state;
  const title =
    score > 0
      ? `${ordinal(score)} 밤까지 넘겼어요`
      : "첫 번째 밤에 잡혔어요";
  return (
    <div className="after-scream absolute inset-0 z-10 overflow-y-auto bg-gradient-to-t from-ink via-ink/85 to-ink/45">
      <Panel>
        <h2 role="status" className={heading}>
          {title}
        </h2>
        <p className="-mt-2 font-semibold text-lime">
          {score > 0 && score >= best ? "지금까지 가장 오래 버틴 밤이에요" : best > score ? `최고는 ${ordinal(best)} 밤이에요. ${best - score}밤 남았어요` : "한 밤만 넘기면 첫 기록이 남아요"}
        </p>
        <dl className="grid grid-cols-2 gap-x-8 gap-y-3 sm:grid-cols-4">
          {[
            ["잡힌 밤", ordinal(night)],
            ["버틴 시간", clock(survivedMs)],
            ["같이 깜빡임", `${safeBlinks}번`],
            ["다가온 걸음", `${hits}번`],
          ].map(([term, value]) => (
            <div key={term}>
              <dt className="text-sm text-paper/80">{term}</dt>
              <dd className="text-xl font-extrabold tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
        <p className="max-w-[34em] text-center text-paper/90">
          {safeBlinks >= hits
            ? "귀신이 눈을 감는 순간을 잘 맞췄어요. 밤이 깊을수록 그 순간이 짧아져요."
            : "귀신이 눈을 뜨고 있을 때 깜빡이면 한 걸음 다가와요. 귀신이 눈을 감는 순간에 함께 깜빡여 보세요."}
        </p>
        <Button variant="signal" size="lg" className="w-full max-w-[320px] text-lg" onClick={onRestart}>
          다시 하기
        </Button>
        <div className="-mt-1 flex flex-wrap justify-center gap-2">
          <ShareButton
            variant="onDark"
            text={`깜빡이면 온다: ${clock(survivedMs)} 동안 버티고 ${ordinal(night)} 밤에 잡혔어요.`}
          />
          <Button variant="onDark" onClick={onExit}>
            처음으로
          </Button>
        </div>
      </Panel>
    </div>
  );
}
