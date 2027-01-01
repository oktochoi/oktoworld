import { Camera, Check, Download, Hand, RotateCcw } from "lucide-react";
import { useState } from "react";
import { Artwork } from "@/components/artwork";
import { CopyAddress } from "@/components/content/copy-address";
import { ShareButton } from "@/components/content/share-button";
import { Button } from "@/components/ui/button";
import type { CameraErrorKind } from "@/engines/vision/camera";
import type { CalibrationStep } from "@/engines/vision/motion-calibration";
import type { ProfileProblem } from "@/engines/vision/motion-profile";
import { inAppHelp } from "@/lib/in-app";
import { cn } from "@/lib/utils";
import type { Difficulty, GameState, PauseReason } from "./controller";
import { formatTime, outcomeText, titleFor, type Bests } from "./records";
import { drawResultCard } from "./share-card";

/** 무대 가운데에 놓는 안내. 게임이 돌아가는 동안에는 하나도 보이지 않는다. */
function Panel({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative z-10 flex min-h-full flex-col items-center justify-center gap-4 px-5 py-14 text-center">
      {children}
    </div>
  );
}

const heading = "text-[26px] font-extrabold leading-tight md:text-[32px]";

export const DIFFICULTIES: { id: Difficulty; label: string; hint: string }[] = [
  { id: "easy", label: "쉬움", hint: "천천히 익히기. 세 번까지 들켜도 돼요" },
  { id: "normal", label: "보통", hint: "경고는 1초. 두 번까지 들켜도 돼요" },
  { id: "hard", label: "어려움", hint: "경고가 짧고 오래 버텨야 해요. 한 번만 봐줘요" },
  { id: "endless", label: "무한", hint: "문도 시간 제한도 없어요. 어디까지 가나 봐요" },
];

export function Intro({
  difficulty,
  bests,
  onDifficulty,
  onCamera,
  onKeys,
}: {
  difficulty: Difficulty;
  bests: Bests;
  onDifficulty: (difficulty: Difficulty) => void;
  onCamera: () => void;
  onKeys: () => void;
}) {
  const best = bests[difficulty];
  return (
    <>
      <Artwork
        id="sentinel"
        sizes="(min-width: 768px) 600px, 100vw"
        eager
        className="absolute inset-0 size-full opacity-20 md:left-auto md:right-0 md:w-1/2 md:opacity-100"
      />
      <div className="relative z-10 flex min-h-full flex-col items-center justify-center gap-4 px-5 py-14 text-center md:w-1/2 md:items-start md:pl-10 md:text-left">
        <h2 className={heading}>오르빗이 보고 있어요</h2>
        <p className="max-w-[30em]">
          고장 난 무인 연구소에 갇혔습니다. 카메라 앞에서 몸을 움직이면 앞으로
          가고, 감시 로봇 오르빗이 눈을 뜨면 멈춰야 해요.
        </p>
        <fieldset className="w-full max-w-[360px]">
          <legend className="sr-only">난이도</legend>
          <div className="grid grid-cols-4 rounded-control bg-white/10 p-1">
            {DIFFICULTIES.map(({ id, label }) => (
              <label
                key={id}
                className="flex min-h-11 cursor-pointer items-center justify-center rounded-[9px] text-[15px] font-semibold has-[:checked]:bg-white has-[:checked]:text-ink has-[:focus-visible]:outline has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-lime"
              >
                <input
                  type="radio"
                  name="difficulty"
                  value={id}
                  checked={difficulty === id}
                  onChange={() => onDifficulty(id)}
                  className="sr-only"
                />
                {label}
              </label>
            ))}
          </div>
          <p className="mt-2 text-[15px] text-white/85">
            {DIFFICULTIES.find(({ id }) => id === difficulty)?.hint}
            {best && (
              <span className="block tabular-nums">
                내 최고 {best.score.toLocaleString("ko-KR")}점
              </span>
            )}
          </p>
        </fieldset>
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
        <p className="max-w-[34em] text-[15px] leading-normal text-white/85">
          카메라 영상은 이 기기에서 움직임만 재고 바로 버려요. 저장하거나 보내지
          않아요. 카메라로 하면 처음에 약 9MB를 내려받습니다.
        </p>
      </div>
    </>
  );
}

export function Loading({
  waiting,
  withCamera,
  progress,
  onCancel,
}: {
  /** 카메라 권한을 기다리는 중인지. */
  waiting: boolean;
  withCamera: boolean;
  progress: number;
  onCancel: () => void;
}) {
  const percent = Math.round(progress * 100);
  return (
    <Panel>
      <p role="status" className="text-xl font-extrabold">
        {waiting
          ? "카메라 사용을 허용해 주세요"
          : !withCamera
            ? "시설에 불을 켜는 중이에요"
            : progress < 1
              ? "자세를 알아보는 모델을 내려받는 중이에요"
              : "카메라와 시설을 준비하는 중이에요"}
      </p>
      {withCamera && !waiting && (
        <div
          role="progressbar"
          aria-label="내려받기"
          aria-valuenow={percent}
          aria-valuemin={0}
          aria-valuemax={100}
          className="h-2 w-56 overflow-hidden rounded-full bg-white/20"
        >
          <div className="h-full bg-[#42F5A7]" style={{ width: `${percent}%` }} />
        </div>
      )}
      <Button variant="onDark" onClick={onCancel}>
        그만두기
      </Button>
    </Panel>
  );
}

const STEPS: Record<CalibrationStep, [string, string]> = {
  position: ["머리와 두 어깨가 보이게 앉으세요", "창을 등지지 않으면 더 잘 보여요"],
  still: ["그대로 멈춰 주세요", "가만히 있을 때의 떨림을 재고 있어요"],
  moving: ["이제 몸을 가볍게 흔드세요", "팔과 어깨를 편하게 움직이면 돼요"],
  done: ["다 쟀어요", ""],
};
const PROBLEMS: Record<ProfileProblem, string> = {
  noisy: "멈춰 있을 때도 많이 움직였어요. 조명과 카메라를 고정하고 다시 재요.",
  weak: "움직임이 작아서 구분하기 어려웠어요. 조금 더 크게 흔들어 주세요.",
};

/** 카메라가 보는 화면. 초록 점이 움직인 자리다. */
function Preview({ canvasRef }: { canvasRef: React.Ref<HTMLCanvasElement> }) {
  return (
    <canvas
      ref={canvasRef}
      width={480}
      height={360}
      role="img"
      aria-label="카메라 화면. 움직인 곳이 색으로 표시됩니다."
      className="aspect-[4/3] w-[min(320px,72vw)] rounded-cover bg-black/50 max-md:max-h-[220px] max-md:w-auto"
    />
  );
}

export function Calibration({
  step,
  present,
  problem,
  canvasRef,
  progressRef,
  onKeys,
}: {
  step: CalibrationStep;
  present: boolean;
  problem: ProfileProblem | null;
  canvasRef: React.Ref<HTMLCanvasElement>;
  progressRef: React.Ref<HTMLDivElement>;
  onKeys: () => void;
}) {
  const [title, hint] = STEPS[present ? step : "position"];
  return (
    <div className="min-h-full bg-[#090D14]/70">
      <Panel>
        <div role="status">
          <p className="text-xl font-extrabold">{title}</p>
          <p className="mt-0.5 text-white/85">
            {problem && step === "position" ? PROBLEMS[problem] : hint}
          </p>
        </div>
        <Preview canvasRef={canvasRef} />
        <div className="h-2 w-[min(320px,72vw)] overflow-hidden rounded-full bg-white/20">
          <div ref={progressRef} className="h-full origin-left scale-x-0 bg-[#42F5A7]" />
        </div>
        <Button variant="onDark" onClick={onKeys}>
          카메라 없이 하기
        </Button>
      </Panel>
    </div>
  );
}

export function Tutorial({
  keys,
  moved,
  stopped,
  resuming,
  canvasRef,
  effortRef,
  onStart,
  onRetry,
}: {
  keys: boolean;
  moved: boolean;
  stopped: boolean;
  /** 하던 판이 있으면 이어서 한다. */
  resuming: boolean;
  canvasRef: React.Ref<HTMLCanvasElement>;
  effortRef: React.Ref<HTMLDivElement>;
  onStart: () => void;
  onRetry: () => void;
}) {
  const ready = moved && stopped;
  return (
    <div className="min-h-full bg-[#090D14]/70">
      <Panel>
        <p role="status" className="text-xl font-extrabold">
          {ready
            ? keys
              ? "준비됐어요"
              : "두 손을 들면 시작해요"
            : !moved
              ? keys
                ? "화면이나 스페이스바를 꾹 눌러 보세요"
                : "움직여 보세요. 막대가 차면 앞으로 가요"
              : keys
                ? "이제 손을 떼 보세요"
                : "이제 멈춰 보세요"}
        </p>
        {!keys && <Preview canvasRef={canvasRef} />}
        <div aria-hidden="true" className="w-[min(320px,72vw)]">
          <div className="h-3 overflow-hidden rounded-full bg-white/20">
            <div ref={effortRef} className="h-full origin-left scale-x-0 bg-[#42F5A7]" />
          </div>
        </div>
        <ul className="flex gap-5">
          {[
            ["움직이면 나아가기", moved],
            ["멈추면 숨기", stopped],
          ].map(([label, done]) => (
            <li key={String(label)} className={cn("flex items-center gap-1.5", !done && "text-white/70")}>
              <Check
                className={cn("size-5", done ? "text-[#42F5A7]" : "text-white/30")}
                aria-hidden="true"
              />
              {label}
              <span className="sr-only">{done ? "확인됨" : "아직"}</span>
            </li>
          ))}
        </ul>
        {keys && (
          <p className="max-w-[28em] text-[15px] text-white/85">
            미션이 나오면 아래에 생기는 손 단추나 방향키 ← ↑ →를 누르고 있으세요.
          </p>
        )}
        <div className="flex flex-wrap justify-center gap-2">
          <Button variant="signal" size="lg" onClick={onStart}>
            {resuming ? "이어서 하기" : "시작하기"}
          </Button>
          {!keys && (
            <Button variant="onDark" size="lg" onClick={onRetry}>
              <RotateCcw aria-hidden="true" />
              다시 재기
            </Button>
          )}
        </div>
      </Panel>
    </div>
  );
}

export type ErrorKind = CameraErrorKind | "download" | "model" | "graphics";

const ERRORS: Record<ErrorKind, [string, string]> = {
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
    "이 기기에서는 자세 인식을 실행하지 못했어요",
    "카메라 없이도 같은 규칙으로 할 수 있어요.",
  ],
  graphics: [
    "3D 화면을 만들지 못했어요",
    "브라우저 설정에서 하드웨어 가속을 켜거나 다른 브라우저에서 열어 주세요.",
  ],
};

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

const PAUSES: Record<PauseReason, [string, string]> = {
  user: ["잠깐 멈췄어요", "준비되면 이어서 하세요."],
  away: ["화면을 벗어나서 멈췄어요", "오르빗도 그 자리에서 기다리고 있어요."],
  covered: ["카메라가 가려졌어요", "가린 것을 치우면 이어서 할 수 있어요."],
  lost: ["몸이 화면에서 벗어났어요", "머리와 두 어깨가 보이게 돌아와 주세요."],
  unstable: [
    "화면 전체가 흔들려서 멈췄어요",
    "카메라를 고정하고 조명이 바뀌지 않는지 봐 주세요. 자꾸 멈추면 움직임을 다시 재 보세요.",
  ],
};

export function Paused({
  reason,
  camera,
  volume,
  onResume,
  onRecalibrate,
  onFinish,
}: {
  reason: PauseReason;
  camera: boolean;
  volume: React.ReactNode;
  onResume: () => void;
  onRecalibrate: () => void;
  onFinish: () => void;
}) {
  const [title, description] = PAUSES[reason];
  return (
    <div className="absolute inset-0 z-20 overflow-y-auto bg-[#090D14]/85">
      <Panel>
        <div role="status">
          <p className="text-xl font-extrabold">{title}</p>
          <p className="mt-1 max-w-[28em]">{description}</p>
        </div>
        <div className="flex flex-wrap justify-center gap-2">
          <Button variant="signal" onClick={onResume}>
            이어서 하기
          </Button>
          {camera && (
            <Button variant="onDark" onClick={onRecalibrate}>
              움직임 다시 재기
            </Button>
          )}
          <Button variant="onDark" onClick={onFinish}>
            끝내기
          </Button>
        </div>
        {volume}
      </Panel>
    </div>
  );
}

export function Result({
  state,
  best,
  isNew,
  onRestart,
  onExit,
}: {
  state: GameState;
  best: number;
  isNew: boolean;
  onRestart: () => void;
  onExit: () => void;
}) {
  const [saving, setSaving] = useState<"idle" | "busy" | "failed">("idle");
  const title = titleFor(state);
  const stats = [
    ["버틴 시간", formatTime(state.survivedMs)],
    ["나아간 거리", `${Math.floor(state.distance)}m`],
    ["미션 성공", `${state.missions}번`],
    [
      "멈추는 데 걸린 시간",
      state.reactionMs === null ? "기록 없음" : `${(state.reactionMs / 1000).toFixed(2)}초`,
    ],
  ];

  const save = async () => {
    setSaving("busy");
    try {
      const blob = await drawResultCard(state);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "okto-dont-move.png";
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
      setSaving("idle");
    } catch {
      setSaving("failed");
    }
  };

  return (
    <div className="absolute inset-0 z-20 overflow-y-auto bg-[#090D14]/85">
      <Panel>
        <div>
          <p className="font-semibold">{outcomeText(state)}</p>
          <h2 role="status" className="text-[34px] font-extrabold leading-tight text-[#42F5A7] md:text-[44px]">
            {title.name}
          </h2>
          <p>{title.reason}</p>
        </div>
        <p className="tabular-nums">
          <span className="text-[44px] font-extrabold leading-none">
            {Math.round(state.score).toLocaleString("ko-KR")}
          </span>
          점
          <span className="ml-3 text-[15px] text-white/85">
            {isNew ? "새로운 내 최고 기록" : `최고 기록까지 ${Math.max(0, Math.round(best - state.score)).toLocaleString("ko-KR")}점`}
          </span>
        </p>
        <Button variant="signal" size="lg" className="w-full max-w-[320px] text-lg" onClick={onRestart}>
          다시 하기
        </Button>
        <dl className="grid w-full max-w-[520px] grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-4">
          {stats.map(([term, value]) => (
            <div key={term}>
              <dt className="text-sm text-white/80">{term}</dt>
              <dd className="text-lg font-extrabold tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
        <div className="flex flex-wrap justify-center gap-2">
          <Button variant="onDark" onClick={save} disabled={saving === "busy"}>
            <Download aria-hidden="true" />
            <span aria-live="polite">
              {saving === "failed" ? "저장하지 못했어요" : "카드 저장"}
            </span>
          </Button>
          <ShareButton
            variant="onDark"
            text={`절대 움직이지 마! ${title.name} · ${Math.round(state.score).toLocaleString("ko-KR")}점`}
          />
          <Button variant="onDark" onClick={onExit}>
            처음으로
          </Button>
        </div>
      </Panel>
    </div>
  );
}
