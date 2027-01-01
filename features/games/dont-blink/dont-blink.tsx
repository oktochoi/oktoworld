"use client";

import { Pause } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { SoundToggle } from "@/components/content/sound-toggle";
import type { Synth } from "@/engines/audio/synth";
import {
  createBlinkDetector,
  createCalibration,
  type CalibrationStep,
} from "@/engines/vision/blink";
import type { FaceTracker } from "@/engines/vision/face-tracker";
import { cn } from "@/lib/utils";
import { playEnd, playStart } from "@/lib/track";
import { IconButton } from "../controls";
import { keep, readKept } from "../keep";
import { FullButton, LeaveButton, useImmersion, useStage } from "../shell";
import { createVoice } from "../voice";
import {
  MAX_DISTANCE,
  createBlinkGame,
  initialState,
  ordinal,
  type BlinkGame,
  type GameState,
} from "./controller";
import { createKeyEyes } from "./key-eyes";
import {
  Calibration,
  ErrorPanel,
  Intro,
  Loading,
  Paused,
  Result,
  type ErrorKind,
} from "./panels";
import type { HorrorScene } from "./scene";
import { createHorrorSound } from "./sound";

type Stage = "intro" | "loading" | "calibrating" | "playing" | "error";

/** 얼굴이 다시 보이고 나서 이만큼 지나면 이어서 한다. */
const FACE_BACK_MS = 700;
const BEHIND = "absolute left-0 top-0 -z-10 h-12 w-16 object-cover";

function message({ phase, night, ghostEyes, score }: GameState, keys: boolean) {
  switch (phase) {
    case "stare":
      if (night > 1) return `${ordinal(night)} 밤`;
      return ghostEyes === "open"
        ? "눈을 뜨고 버티세요"
        : "지금 같이 깜빡이세요";
    case "warning":
      return keys ? "누르고 있어서 눈을 감으세요!" : "눈을 감으세요!";
    case "hide":
      return "종이 울릴 때까지 뜨지 마세요";
    case "bell":
      return "눈을 뜨세요";
    case "dawn":
      return score === 2
        ? "다음 밤부터는 귀신이 감는 척만 하기도 해요"
        : score === 3
          ? "이제 종소리도 믿지 마세요. 진짜 종은 맑게 두 번 울려요"
          : `${ordinal(score)} 밤을 넘겼어요`;
    default:
      return "";
  }
}

/** 한 판에 필요한 자원. 끝낼 때 stop 하나로 모두 놓아준다. */
interface Session {
  scene: HorrorScene;
  canvas: HTMLCanvasElement;
  tracker: FaceTracker | null;
}

export function DontBlink() {
  const [stage, setStage] = useState<Stage>("intro");
  const [game, setGame] = useState<GameState>(initialState);
  const [keys, setKeys] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<ErrorKind>("graphics");
  const [video, setVideo] = useState<HTMLVideoElement | null>(null);
  const [step, setStep] = useState<CalibrationStep>("open");
  const [faceVisible, setFaceVisible] = useState(true);
  const [best, setBest] = useState(0);
  const [muted, setMuted] = useState(false);

  const stageRef = useRef<HTMLDivElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const meterRef = useRef<HTMLDivElement>(null);
  const drynessRef = useRef<HTMLDivElement>(null);
  const synthRef = useRef<Synth | null>(null);
  const soundRef = useRef<ReturnType<typeof createHorrorSound> | null>(null);
  const gameRef = useRef<BlinkGame | null>(null);
  const sessionRef = useRef<Session | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const frameRef = useRef(0);
  const heldRef = useRef(false);
  const stateRef = useRef(initialState);

  /** 카메라, 3D 화면, 반복 실행을 모두 멈춘다. */
  const stop = useCallback(() => {
    abortRef.current?.abort();
    cancelAnimationFrame(frameRef.current);
    const session = sessionRef.current;
    sessionRef.current = null;
    session?.tracker?.stop();
    session?.tracker?.video.remove();
    session?.scene.dispose();
    session?.canvas.remove();
    heldRef.current = false;
    setVideo(null);
  }, []);

  useEffect(() => {
    const kept = readKept("dont-blink", { best: 0, muted: false });
    setBest(kept.best);
    setMuted(kept.muted);
    const synth = createVoice();
    const sound = createHorrorSound(synth);
    const controller = createBlinkGame({
      random: Math.random,
      render: (next) => {
        stateRef.current = next;
        setGame(next);
        setBest((value) => Math.max(value, next.score));
      },
      emit: (event, state) => {
        sound.emit(event, state);
        if (event === "step") navigator.vibrate?.(60);
        if (event === "caught") navigator.vibrate?.([200, 60, 300]);
        // 눈을 감고 있으니 소리가 꺼져 있어도 진동과 빛으로 알 수 있게 한다.
        if (event === "bell") navigator.vibrate?.([120, 120, 120]);
      },
    });
    synthRef.current = synth;
    soundRef.current = sound;
    gameRef.current = controller;

    const onVisibilityChange = () => {
      if (!document.hidden) return;
      heldRef.current = false;
      controller.interrupt();
    };
    const release = () => {
      heldRef.current = false;
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("pointerup", release);
    window.addEventListener("pointercancel", release);
    window.addEventListener("blur", release);
    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("pointerup", release);
      window.removeEventListener("pointercancel", release);
      window.removeEventListener("blur", release);
      stop();
      synth.dispose();
      setStage("intro");
      setGame(initialState);
    };
  }, [stop]);

  useEffect(() => {
    synthRef.current?.setMuted(muted);
    if (best > 0 || muted) keep("dont-blink", { best, muted });
  }, [muted, best]);

  // 스페이스바는 페이지를 내리는 대신 눈을 감는 데 쓴다.
  const playingWithKeys = stage === "playing" && keys;
  useEffect(() => {
    if (!playingWithKeys) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.code !== "Space") return;
      const target = event.target as HTMLElement;
      if (target.closest("button, a, input, textarea, select")) return;
      event.preventDefault();
      heldRef.current = event.type === "keydown";
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("keyup", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", onKey);
    };
  }, [playingWithKeys]);

  // 무대 크기가 바뀌면 3D 화면도 맞춘다.
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (width && height) sessionRef.current?.scene.resize(width, height);
    });
    observer.observe(host);
    return () => observer.disconnect();
  }, []);

  const play = () => {
    setStage("playing");
    playStart({ input: sessionRef.current?.tracker ? "camera" : "keys" });
    soundRef.current?.start();
    gameRef.current?.start();
    stageRef.current?.focus({ preventScroll: true });
  };

  /** 한 프레임마다 눈을 읽고, 규칙을 돌리고, 장면을 그린다. */
  const run = (session: Session) => {
    const { tracker, scene } = session;
    const keyEyes = createKeyEyes();
    let calibration = tracker ? createCalibration() : null;
    let detector = createBlinkDetector({ open: 0, closed: 1 });
    let closed = false;
    let visible = true;
    let facedFor = 0;
    let wasCaught = false;
    let last = performance.now();
    let lastRead = last;

    const frame = (now: number) => {
      if (sessionRef.current !== session) return;
      frameRef.current = requestAnimationFrame(frame);
      const dt = Math.min(100, now - last);
      last = now;

      const reading = tracker?.read(now) ?? null;
      if (reading) {
        const elapsed = Math.min(200, now - lastRead);
        lastRead = now;
        visible = reading.faceVisible;
        if (calibration) {
          setFaceVisible(visible);
          if (visible) {
            calibration.push(reading.value, elapsed);
            setStep(calibration.step);
          }
          if (meterRef.current) {
            meterRef.current.style.transform = `scaleX(${reading.value})`;
          }
          const profile = calibration.profile;
          if (profile) {
            detector = createBlinkDetector(profile);
            calibration = null;
            // 문서 밖의 영상은 멈추는 브라우저가 있다.
            // 보이지 않는 영상도 멈추므로 3D 화면 뒤에 깔아 둔다.
            tracker!.video.className = BEHIND;
            hostRef.current?.prepend(tracker!.video);
            setVideo(null);
            play();
          }
        } else if (visible) {
          closed = detector.update(reading.value);
        }
      }
      if (calibration) return;

      const controller = gameRef.current;
      if (!controller) return;
      if (!tracker && stateRef.current.phase !== "paused") {
        closed = keyEyes.update(dt, heldRef.current);
        if (drynessRef.current) {
          drynessRef.current.style.transform = `scaleX(${keyEyes.dryness})`;
        }
      }
      if (stateRef.current.pausedBy === "face") {
        facedFor = visible && !closed ? facedFor + dt : 0;
        if (facedFor >= FACE_BACK_MS) controller.resume();
      } else {
        facedFor = 0;
        controller.update(dt, { closed, faceVisible: visible });
      }

      const state = stateRef.current;
      // 잡히는 순간에는 눈을 감고 있어도 보여 준다. 끝나면 카메라부터 끈다.
      const caught = state.phase === "caught";
      // 잡힌 순간 한 번만 끈다. 계속 끄면 다시 하기로 켠 카메라까지 꺼진다.
      if (caught && !wasCaught) {
        tracker?.closeCamera();
        playEnd("fail", { score: state.score, stage: state.night, failPoint: "caught" });
      }
      wasCaught = caught;
      if (stageRef.current) {
        stageRef.current.dataset.eyes = closed && !caught ? "closed" : "open";
      }
      soundRef.current?.update(dt, state);
      scene.render(dt, state);
    };
    frameRef.current = requestAnimationFrame(frame);
  };

  const begin = async (withKeys: boolean) => {
    stop();
    synthRef.current?.unlock();
    const abort = new AbortController();
    abortRef.current = abort;
    setKeys(withKeys);
    setProgress(0);
    setStep("open");
    setFaceVisible(true);
    setStage("loading");
    stageRef.current?.focus({ preventScroll: true });

    let tracker: FaceTracker | null = null;
    try {
      // 3D 엔진과 얼굴 인식 모델은 시작을 누른 지금 처음 내려받는다.
      const loadScene = import("./scene");
      loadScene.catch(() => {});
      if (!withKeys) {
        const { startFaceTracker } = await import("@/engines/vision/face-tracker");
        tracker = await startFaceTracker({
          signal: abort.signal,
          host: hostRef.current!,
          onProgress: setProgress,
          onFail: (kind) => {
            if (abort.signal.aborted) return;
            stop();
            setError(kind);
            setStage("error");
          },
        });
      }
      const { createHorrorScene } = await loadScene;
      const host = hostRef.current;
      if (abort.signal.aborted || !host) {
        tracker?.stop();
        return;
      }

      const canvas = document.createElement("canvas");
      canvas.className = "size-full";
      canvas.setAttribute("aria-hidden", "true");
      const scene = createHorrorScene(canvas, {
        reducedMotion: matchMedia("(prefers-reduced-motion: reduce)").matches,
      });
      host.append(canvas);
      scene.resize(host.clientWidth, host.clientHeight);
      const session = { scene, canvas, tracker };
      sessionRef.current = session;
      if (tracker) {
        setVideo(tracker.video);
        setStage("calibrating");
      } else {
        play();
      }
      run(session);
    } catch (reason) {
      tracker?.stop();
      if (abort.signal.aborted) return;
      const kind = (reason as { kind?: ErrorKind }).kind;
      setError(kind ?? "graphics");
      setStage("error");
    }
  };

  const restart = async () => {
    synthRef.current?.unlock();
    const tracker = sessionRef.current?.tracker;
    try {
      await tracker?.reopenCamera();
    } catch (reason) {
      stop();
      setError((reason as { kind?: ErrorKind }).kind ?? "busy");
      setStage("error");
      return;
    }
    if (sessionRef.current) play();
  };

  const exit = () => {
    stop();
    setGame(initialState);
    setStage("intro");
    stageRef.current?.focus({ preventScroll: true });
  };

  const frame = useStage(stageRef);
  useImmersion(stage !== "intro" && stage !== "error", exit);

  const { phase, distance } = game;
  const playing = stage === "playing";
  const live = playing && phase !== "caught" && phase !== "paused";

  return (
    <div
      ref={stageRef}
      data-stage=""
      tabIndex={-1}
      role="group"
      aria-label="깜빡이면 온다 게임 화면"
      data-eyes="open"
      onPointerDown={(event) => {
        if (!playingWithKeys || (event.target as HTMLElement).closest("button")) {
          return;
        }
        heldRef.current = true;
      }}
      onContextMenu={(event) => {
        if (playingWithKeys) event.preventDefault();
      }}
      className={cn(
        "on-dark relative overflow-hidden rounded-panel bg-ink text-paper outline-none",
        playingWithKeys && "touch-none select-none",
      )}
    >
      <div
        ref={hostRef}
        className={cn("absolute inset-0 isolate", !playing && "invisible")}
      />

      {playing && (
        <>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_45%,rgb(0_0_0/0.75))]"
          />
          <div aria-hidden="true" className="pointer-events-none absolute inset-0">
            <div className="eyelid absolute inset-x-0 top-0 h-[51%] bg-black [--lid-open:-101%]" />
            <div className="eyelid absolute inset-x-0 bottom-0 h-[51%] bg-black [--lid-open:101%]" />
          </div>
          {phase === "bell" && (
            <div
              aria-hidden="true"
              className="bell-light pointer-events-none absolute inset-0 bg-paper"
            />
          )}
        </>
      )}

      <div className="absolute inset-x-0 top-0 z-20 flex items-center gap-1 py-2 pl-3 pr-2">
        <LeaveButton />
        {playing ? (
          <div
            role="img"
            aria-label={`귀신과의 거리 ${distance}걸음`}
            className="flex items-center gap-1.5"
          >
            {Array.from({ length: MAX_DISTANCE }, (_, index) => (
              <span
                key={index}
                className={cn(
                  "h-3.5 w-2 rounded-full",
                  index >= distance
                    ? "bg-paper/20"
                    : distance <= 2
                      ? "bg-apricot"
                      : "bg-lime",
                )}
              />
            ))}
          </div>
        ) : (
          <span />
        )}
        <div className="ml-auto flex items-center gap-1 tabular-nums">
          {best > 0 && (
            <span className="mr-2 text-sm text-paper/85">넘긴 밤 최고 {best}</span>
          )}
          <SoundToggle
            muted={muted}
            onChange={(value) => {
              setMuted(value);
              if (value) return;
              synthRef.current?.setMuted(false);
              synthRef.current?.unlock();
              if (playing) soundRef.current?.start();
            }}
          />
          {live && (
            <IconButton label="잠시 멈추기" onClick={() => gameRef.current?.interrupt()}>
              <Pause aria-hidden="true" />
            </IconButton>
          )}
          <FullButton stage={frame} />
        </div>
      </div>

      {live && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex flex-col items-center gap-3 px-5 pb-5 text-center">
          <p
            role="status"
            className={cn(
              "rounded-control bg-black/70 px-4 py-1.5 text-lg font-extrabold leading-snug",
              phase === "warning" && "text-apricot",
              phase === "bell" && "text-lime",
            )}
          >
            {message(game, keys)}
          </p>
          {keys && (
            <div className="w-full max-w-[280px]">
              <div className="h-2 overflow-hidden rounded-full bg-paper/25">
                <div
                  ref={drynessRef}
                  className="h-full origin-left scale-x-0 bg-apricot"
                />
              </div>
              {game.night === 1 && (
                <p className="mt-1.5 text-sm text-paper/90">
                  화면이나 스페이스바를 누르면 눈을 감아요. 막대가 차면 저절로
                  깜빡여요.
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {stage !== "playing" && (
        <div className="absolute inset-0 overflow-y-auto">
          {stage === "intro" && (
            <Intro onCamera={() => begin(false)} onKeys={() => begin(true)} />
          )}
          {stage === "loading" && (
            <Loading withCamera={!keys} progress={progress} onCancel={exit} />
          )}
          {stage === "calibrating" && video && (
            <Calibration
              video={video}
              step={step}
              faceVisible={faceVisible}
              meterRef={meterRef}
              onKeys={() => begin(true)}
            />
          )}
          {stage === "error" && (
            <ErrorPanel
              kind={error}
              onRetry={() => begin(error === "graphics" ? keys : false)}
              onKeys={() => begin(true)}
            />
          )}
        </div>
      )}
      {playing && phase === "paused" && (
        <Paused
          byFace={game.pausedBy === "face"}
          onResume={() => gameRef.current?.resume()}
        />
      )}
      {playing && phase === "caught" && (
        <Result state={game} best={best} onRestart={restart} onExit={exit} />
      )}
    </div>
  );
}
