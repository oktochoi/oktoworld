"use client";

import { Maximize, Minimize, Pause, ScanEye } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { SoundToggle } from "@/components/content/sound-toggle";
import { createSynth, type Synth } from "@/engines/audio/synth";
import {
  createMotionCalibration,
  type CalibrationStep,
  type MotionCalibration,
} from "@/engines/vision/motion-calibration";
import type { MotionCamera, MotionSample } from "@/engines/vision/motion-camera";
import {
  effort as effortOf,
  stillness,
  type MotionProfile,
  type ProfileProblem,
} from "@/engines/vision/motion-profile";
import { isPresent, raisedHands } from "@/engines/vision/pose";
import { cn } from "@/lib/utils";
import {
  createStealthGame,
  initialState,
  type Difficulty,
  type GameState,
  type MotionInput,
  type Phase,
  type StealthGame,
} from "./controller";
import { Hud } from "./hud";
import { createKeyMotion } from "./key-motion";
import {
  CAMERA_MISSIONS,
  KEY_MISSIONS,
  createMissionTracker,
  stepOf,
  type KeyPose,
  type Mission,
  type MissionTracker,
} from "./missions";
import {
  Calibration,
  ErrorPanel,
  Intro,
  Loading,
  Paused,
  Result,
  Tutorial,
  type ErrorKind,
} from "./panels";
import { readBests, saveBest, type Bests } from "./records";
import type { FacilityScene, Quality } from "./scene";
import { createSensorView } from "./sensor-view";
import { createFacilitySound } from "./sound";

/** 카메라가 이만큼 새 장면을 주지 않으면 판정을 멈춘다. */
const STALE_MS = 400;
const STALLED_MS = 2000;
const MASK_COLORS: Partial<Record<Phase, [number, number, number]>> = {
  WARNING: [255, 209, 102],
  FREEZE: [255, 64, 94],
  MISSION: [82, 184, 255],
};
const GREEN: [number, number, number] = [66, 245, 167];
const NO_MOTION: MotionInput = { effort: 0, level: 0, sensor: "ignore", held: false };

/** 한 판에 필요한 자원. 끝낼 때 stop 하나로 모두 놓아준다. */
interface Session {
  scene: FacilityScene;
  canvas: HTMLCanvasElement;
  camera: MotionCamera | null;
}

/** 화면의 글자가 바뀌어야 할 때만 다시 그리도록, 보이는 값만 모아 비교한다. */
function viewKey(state: GameState) {
  const { phase, sector, strikes, streak, scan, mission, pausedBy } = state;
  return [
    phase,
    sector,
    strikes,
    streak,
    scan,
    mission?.kind,
    mission?.steps ? stepOf(mission, state.missionProgress) : 0,
    state.missions,
    pausedBy,
    Math.ceil(state.timeLeftMs / 1000),
    Math.floor(state.position * 2),
    phase === "COUNTDOWN" ? Math.ceil(state.phaseLeftMs / 1000) : 0,
  ].join();
}

function pickQuality(): Quality {
  const touch = matchMedia("(pointer: coarse)").matches;
  return touch || (navigator.hardwareConcurrency ?? 8) <= 4 ? 1 : 2;
}

export function DontMove() {
  const [view, setView] = useState<GameState>(initialState);
  const [difficulty, setDifficulty] = useState<Difficulty>("normal");
  const [keys, setKeys] = useState(false);
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<ErrorKind | null>(null);
  const [calibration, setCalibration] = useState<{
    step: CalibrationStep;
    present: boolean;
    problem: ProfileProblem | null;
  }>({ step: "position", present: false, problem: null });
  const [tried, setTried] = useState({ moved: false, stopped: false });
  const [resuming, setResuming] = useState(false);
  const [bests, setBests] = useState<Bests>({});
  const [isNew, setIsNew] = useState(false);
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(0.8);
  const [showSensor, setShowSensor] = useState(true);
  const [fullscreen, setFullscreen] = useState<boolean | null>(null);

  const stageRef = useRef<HTMLDivElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const sensorRef = useRef<HTMLCanvasElement>(null);
  const progressRef = useRef<HTMLDivElement>(null);
  const practiceRef = useRef<HTMLDivElement>(null);
  const effortRef = useRef<HTMLDivElement>(null);
  const suspicionRef = useRef<HTMLDivElement>(null);
  const missionRef = useRef<HTMLDivElement>(null);

  const synthRef = useRef<Synth | null>(null);
  const soundRef = useRef<ReturnType<typeof createFacilitySound> | null>(null);
  const gameRef = useRef<StealthGame | null>(null);
  const sessionRef = useRef<Session | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const frameRef = useRef(0);
  const heldRef = useRef(false);
  const keyPoseRef = useRef<KeyPose>(null);

  const calibratorRef = useRef<MotionCalibration | null>(null);
  const profileRef = useRef<MotionProfile | null>(null);
  const sampleRef = useRef<MotionSample | null>(null);

  const publish = useCallback(() => {
    const game = gameRef.current;
    if (game) setView(game.state);
  }, []);

  /** 카메라, 3D 화면, 반복 실행을 모두 멈춘다. */
  const stop = useCallback(() => {
    abortRef.current?.abort();
    cancelAnimationFrame(frameRef.current);
    const session = sessionRef.current;
    sessionRef.current = null;
    session?.camera?.stop();
    session?.scene.dispose();
    session?.canvas.remove();
    heldRef.current = false;
    keyPoseRef.current = null;
    calibratorRef.current = null;
    profileRef.current = null;
    sampleRef.current = null;
  }, []);

  useEffect(() => {
    const synth = createSynth();
    const sound = createFacilitySound(synth);
    const game = createStealthGame({
      random: Math.random,
      emit: (event, state) => {
        sound.emit(event, state);
        if (event === "freeze" || event === "scan") navigator.vibrate?.(40);
        if (event === "strike") navigator.vibrate?.([80, 50, 80]);
        if (event === "gameOver") navigator.vibrate?.([200, 60, 260]);
        if (event === "result") {
          const saved = saveBest(state);
          setBests(saved.bests);
          setIsNew(saved.isNew);
          // 결과를 보는 동안에는 카메라가 필요 없다.
          sessionRef.current?.camera?.closeCamera();
        }
      },
    });
    synthRef.current = synth;
    soundRef.current = sound;
    gameRef.current = game;
    setBests(readBests());

    const release = () => {
      heldRef.current = false;
      keyPoseRef.current = null;
    };
    const onVisibilityChange = () => {
      if (!document.hidden) return;
      release();
      game.pause("away");
      setView(game.state);
    };
    const onFullscreen = () =>
      setFullscreen(document.fullscreenElement === stageRef.current);
    if (document.fullscreenEnabled) onFullscreen();
    document.addEventListener("visibilitychange", onVisibilityChange);
    document.addEventListener("fullscreenchange", onFullscreen);
    window.addEventListener("pointerup", release);
    window.addEventListener("pointercancel", release);
    window.addEventListener("blur", release);
    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
      document.removeEventListener("fullscreenchange", onFullscreen);
      window.removeEventListener("pointerup", release);
      window.removeEventListener("pointercancel", release);
      window.removeEventListener("blur", release);
      stop();
      synth.dispose();
      setView(initialState);
      setLoading(false);
      setError(null);
    };
  }, [stop]);

  useEffect(() => {
    synthRef.current?.setMuted(muted);
  }, [muted]);
  useEffect(() => {
    // 귀는 작은 소리의 차이를 더 크게 느껴서 제곱으로 맞춘다.
    synthRef.current?.setVolume(volume ** 2);
  }, [volume]);

  const { phase } = view;
  const live = ["COUNTDOWN", "MOVE", "WARNING", "FREEZE", "MISSION", "BLACKOUT"].includes(phase);
  const keyControl = keys && !error && (live || phase === "TUTORIAL");

  // 스페이스바는 페이지를 내리는 대신 움직이는 데 쓴다.
  useEffect(() => {
    if (!keyControl) return;
    const poses: Record<string, KeyPose> = {
      ArrowLeft: "left",
      ArrowUp: "both",
      ArrowRight: "right",
    };
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      if (target.closest("button, a, input, textarea, select")) return;
      const down = event.type === "keydown";
      if (event.code === "Space") {
        event.preventDefault();
        heldRef.current = down;
      } else if (event.code in poses) {
        event.preventDefault();
        if (down) keyPoseRef.current = poses[event.code];
        else if (keyPoseRef.current === poses[event.code]) keyPoseRef.current = null;
      }
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("keyup", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", onKey);
    };
  }, [keyControl]);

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

  /** 카메라가 새 장면을 줄 때마다 불린다. 화면을 그리는 주기와 상관없다. */
  const onSample = useCallback((sample: MotionSample) => {
    sampleRef.current = sample;
    const calibrator = calibratorRef.current;
    const session = sessionRef.current;
    if (!calibrator || !session?.camera || !sample.reading) return;
    const present = isPresent(session.camera.pose);
    calibrator.push(
      sample.dt,
      sample.reading.ratio,
      present && sample.sensor !== "covered" && sample.sensor !== "unstable",
    );
    setCalibration((previous) =>
      previous.step === calibrator.step &&
      previous.present === present &&
      previous.problem === calibrator.problem
        ? previous
        : { step: calibrator.step, present, problem: calibrator.problem },
    );
  }, []);

  const startGame = useCallback(
    (withKeys: boolean, level: Difficulty) => {
      soundRef.current?.start();
      gameRef.current?.start({
        difficulty: level,
        missions: withKeys ? KEY_MISSIONS : CAMERA_MISSIONS,
        warningScale: withKeys ? 0.6 : 1,
      });
      publish();
      stageRef.current?.focus({ preventScroll: true });
    },
    [publish],
  );

  /** 한 프레임마다 움직임을 읽고, 규칙을 돌리고, 장면을 그린다. */
  const run = (session: Session, level: Difficulty) => {
    const { camera, scene } = session;
    const keyMotion = createKeyMotion();
    const sensorView = camera ? createSensorView() : null;
    let last = performance.now();
    let key = "";
    let tracker: MissionTracker | null = null;
    let tracked: Mission | null = null;
    let movedFor = 0;
    let stoppedFor = 0;
    let handsFor = 0;

    const bar = (ref: React.RefObject<HTMLDivElement | null>, value: number) => {
      if (ref.current) ref.current.style.transform = `scaleX(${value})`;
    };

    /** 미션이 바뀔 때마다 새로 지켜보기 시작한다. */
    const track = (mission: Mission | null) => {
      if (mission === tracked) return tracker;
      tracked = mission;
      tracker = mission && createMissionTracker(mission);
      return tracker;
    };

    const readInput = (now: number, dt: number, state: GameState): MotionInput => {
      if (!camera) {
        const { effort, level: motion } = keyMotion.update(dt, heldRef.current);
        const reading = track(state.mission)?.keys(dt, keyPoseRef.current, heldRef.current, motion);
        return { effort, level: motion, sensor: "ok", held: false, ...reading };
      }
      const sample = sampleRef.current;
      const profile = profileRef.current;
      if (!sample?.reading || !profile) return NO_MOTION;
      const age = now - sample.at;
      if (age > STALE_MS) {
        return age > STALLED_MS ? { ...NO_MOTION, sensor: "unstable" } : NO_MOTION;
      }
      const { ratio } = sample.reading;
      const motion = stillness(ratio, profile);
      return {
        effort: sample.sensor === "ok" ? effortOf(ratio, profile) : 0,
        level: motion,
        sensor: sample.sensor,
        held: false,
        ...track(state.mission)?.camera(dt, camera.pose, motion),
      };
    };

    /** 연습: 움직임과 멈춤을 한 번씩 확인하고, 두 손을 들면 시작한다. */
    const practise = (dt: number, input: MotionInput) => {
      bar(practiceRef, input.effort);
      movedFor = input.effort > 0.35 ? movedFor + dt : movedFor;
      const moved = movedFor > 500;
      if (moved && stoppedFor < 900) {
        stoppedFor = input.sensor === "ok" && input.level < 1 ? stoppedFor + dt : 0;
      }
      const stopped = stoppedFor >= 900;
      setTried((previous) =>
        previous.moved === moved && previous.stopped === stopped
          ? previous
          : { moved, stopped },
      );
      if (!stopped || !camera) return;
      const hands = camera.pose && isPresent(camera.pose) ? raisedHands(camera.pose) : null;
      handsFor = hands?.left && hands.right ? handsFor + dt : 0;
      if (handsFor > 700) begin();
    };
    const begin = () => {
      movedFor = stoppedFor = handsFor = 0;
      const game = gameRef.current;
      if (game && game.state.survivedMs > 0) {
        game.resume();
        publish();
      } else startGame(!camera, level);
    };
    beginRef.current = begin;

    const frame = (now: number) => {
      const game = gameRef.current;
      if (sessionRef.current !== session || !game) return;
      frameRef.current = requestAnimationFrame(frame);
      const dt = Math.min(100, now - last);
      last = now;

      const calibrator = calibratorRef.current;
      if (calibrator) {
        bar(progressRef, calibrator.progress);
        if (calibrator.profile) {
          profileRef.current = calibrator.profile;
          calibratorRef.current = null;
          movedFor = stoppedFor = handsFor = 0;
          setTried({ moved: false, stopped: false });
          game.go("TUTORIAL");
        }
      } else {
        const input = readInput(now, dt, game.state);
        if (game.state.phase === "TUTORIAL") practise(dt, input);
        else game.update(dt, input);
        bar(effortRef, input.effort);
        bar(suspicionRef, game.state.suspicion);
        bar(missionRef, game.state.missionProgress);
      }

      const { state } = game;
      if (viewKey(state) !== key) {
        key = viewKey(state);
        setView(state);
      }
      if (camera) {
        camera.setPoseInterval(state.phase === "MISSION" || state.phase === "TUTORIAL" ? 80 : 250);
        if (sensorRef.current && sensorView) {
          sensorView.draw(sensorRef.current, camera, {
            video: state.phase === "CALIBRATION" || state.phase === "TUTORIAL",
            color: MASK_COLORS[state.scan === "on" ? "FREEZE" : state.phase] ?? GREEN,
            target: state.mission ? (tracker?.target ?? null) : null,
            step: state.mission?.kind === "code" ? (tracker?.done ?? 0) + 1 : 0,
          });
        }
      }
      soundRef.current?.update(dt, state);
      scene.render(dt, state);
    };
    frameRef.current = requestAnimationFrame(frame);
  };
  const beginRef = useRef(() => {});

  const open = async (withKeys: boolean) => {
    stop();
    gameRef.current?.go("IDLE");
    synthRef.current?.unlock();
    const abort = new AbortController();
    abortRef.current = abort;
    setKeys(withKeys);
    setProgress(0);
    setError(null);
    setLoading(true);
    setResuming(false);
    setTried({ moved: false, stopped: false });
    setCalibration({ step: "position", present: false, problem: null });
    if (!withKeys) gameRef.current?.go("CAMERA_PERMISSION");
    publish();
    stageRef.current?.focus({ preventScroll: true });
    stageRef.current?.scrollIntoView({ block: "nearest" });

    let camera: MotionCamera | null = null;
    try {
      // 3D 엔진과 자세 인식 모델은 시작을 누른 지금 처음 내려받는다.
      const loadScene = import("./scene");
      loadScene.catch(() => {});
      if (!withKeys) {
        const { startMotionCamera } = await import("@/engines/vision/motion-camera");
        camera = await startMotionCamera({
          signal: abort.signal,
          onOpen: () => {
            gameRef.current?.go("CAMERA_SETUP");
            publish();
          },
          onProgress: setProgress,
          onSample,
        });
      }
      const { createFacilityScene } = await loadScene;
      const host = hostRef.current;
      if (abort.signal.aborted || !host) {
        camera?.stop();
        return;
      }
      const canvas = document.createElement("canvas");
      canvas.className = "size-full";
      canvas.setAttribute("aria-hidden", "true");
      const scene = createFacilityScene(canvas, {
        reducedMotion: matchMedia("(prefers-reduced-motion: reduce)").matches,
        quality: pickQuality(),
      });
      host.append(canvas);
      if (camera) {
        // 문서 밖의 영상은 멈추는 브라우저가 있어 보이지 않게 넣어 둔다.
        camera.video.className = "absolute size-px opacity-0";
        host.append(camera.video);
      }
      scene.resize(host.clientWidth, host.clientHeight);
      const session = { scene, canvas, camera };
      sessionRef.current = session;
      if (camera) {
        calibratorRef.current = createMotionCalibration();
        gameRef.current?.go("CALIBRATION");
      } else gameRef.current?.go("TUTORIAL");
      setLoading(false);
      publish();
      run(session, difficulty);
    } catch (reason) {
      camera?.stop();
      if (abort.signal.aborted) return;
      setLoading(false);
      setError((reason as { kind?: ErrorKind }).kind ?? "graphics");
    }
  };

  const recalibrate = () => {
    profileRef.current = null;
    calibratorRef.current = createMotionCalibration();
    setResuming((gameRef.current?.state.survivedMs ?? 0) > 0);
    setCalibration({ step: "position", present: false, problem: null });
    gameRef.current?.go("CALIBRATION");
    publish();
  };

  const restart = async () => {
    synthRef.current?.unlock();
    const camera = sessionRef.current?.camera;
    try {
      await camera?.reopenCamera();
    } catch (reason) {
      stop();
      setError((reason as { kind?: ErrorKind }).kind ?? "busy");
      return;
    }
    if (sessionRef.current) startGame(keys, difficulty);
  };

  const exit = () => {
    stop();
    gameRef.current?.go("IDLE");
    setLoading(false);
    setError(null);
    publish();
    stageRef.current?.focus({ preventScroll: true });
  };

  const act = (action: (game: StealthGame) => void) => {
    if (gameRef.current) action(gameRef.current);
    publish();
    stageRef.current?.focus({ preventScroll: true });
  };

  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void stageRef.current?.requestFullscreen().catch(() => {});
  };

  const idle = phase === "IDLE" || !!error;
  const showScene = !idle && !loading;
  const volumeSlider = (className: string) => (
    <label className={cn("flex min-h-11 items-center gap-2 text-sm", className)}>
      <span className="sr-only sm:not-sr-only">음량</span>
      <input
        type="range"
        min={0}
        max={1}
        step={0.05}
        value={muted ? 0 : volume}
        aria-label="음량"
        onChange={(event) => {
          const value = Number(event.target.value);
          setVolume(value);
          setMuted(value === 0);
          if (value > 0) {
            synthRef.current?.setMuted(false);
            synthRef.current?.unlock();
          }
        }}
        className="w-24 accent-lime"
      />
    </label>
  );

  return (
    <div
      ref={stageRef}
      tabIndex={-1}
      role="group"
      aria-label="절대 움직이지 마 게임 화면"
      data-phase={error ? "ERROR" : phase}
      onPointerDown={(event) => {
        if (!keyControl || (event.target as HTMLElement).closest("button, label")) return;
        heldRef.current = true;
      }}
      onContextMenu={(event) => {
        if (keyControl) event.preventDefault();
      }}
      className={cn(
        "on-dark relative h-[620px] max-h-[calc(100svh-88px)] min-h-[480px] overflow-hidden rounded-panel bg-[#090D14] text-white outline-none [&:fullscreen]:h-full [&:fullscreen]:max-h-none [&:fullscreen]:rounded-none",
        keyControl && "touch-none select-none",
      )}
    >
      <div ref={hostRef} className={cn("absolute inset-0", !showScene && "invisible")} />

      {showScene && (live || phase === "CLEAR") && (
        <Hud
          state={view}
          keys={keys}
          gauges={{ effort: effortRef, suspicion: suspicionRef, mission: missionRef }}
        />
      )}

      {live && !keys && showSensor && (
        <canvas
          ref={sensorRef}
          width={320}
          height={240}
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute z-10 aspect-[4/3] rounded-cover border border-white/20 bg-[#090D14]/70 transition-[width] duration-200",
            phase === "MISSION" && view.mission?.targets.length
              ? "bottom-32 left-1/2 w-[min(300px,70vw)] -translate-x-1/2"
              : "right-3 top-[60px] w-24 sm:w-40",
          )}
        />
      )}

      {live && keys && phase === "MISSION" && view.mission && !["mash", "still"].includes(view.mission.kind) && (
        <div className="absolute inset-x-0 bottom-32 z-20 flex justify-center gap-2 px-4">
          {(
            [
              ["left", "왼손"],
              ["both", "두 손"],
              ["right", "오른손"],
            ] as const
          ).map(([pose, label]) => (
            <button
              key={pose}
              type="button"
              onPointerDown={() => {
                keyPoseRef.current = pose;
              }}
              onKeyDown={(event) => {
                if (event.key === " " || event.key === "Enter") keyPoseRef.current = pose;
              }}
              onKeyUp={() => {
                keyPoseRef.current = null;
              }}
              className="min-h-[60px] flex-1 touch-none rounded-control border-2 border-[#52B8FF] bg-[#090D14]/80 font-bold active:bg-[#52B8FF] active:text-ink sm:max-w-[120px]"
            >
              {label}
            </button>
          ))}
        </div>
      )}

      <div className="absolute right-1.5 top-1.5 z-30 flex items-center">
        {volumeSlider("mr-1 max-md:hidden")}
        <SoundToggle
          muted={muted}
          onChange={(value) => {
            setMuted(value);
            if (value) return;
            if (volume === 0) setVolume(0.8);
            synthRef.current?.setMuted(false);
            synthRef.current?.unlock();
            if (showScene) soundRef.current?.start();
          }}
        />
        {live && !keys && (
          <button
            type="button"
            aria-label="움직임 감지 화면"
            aria-pressed={showSensor}
            onClick={() => setShowSensor(!showSensor)}
            className={cn(
              "flex size-11 items-center justify-center rounded-control hover:bg-white/10",
              !showSensor && "opacity-50",
            )}
          >
            <ScanEye className="size-5" aria-hidden="true" />
          </button>
        )}
        {live && (
          <button
            type="button"
            aria-label="잠깐 멈추기"
            onClick={() => act((game) => game.pause("user"))}
            className="flex size-11 items-center justify-center rounded-control hover:bg-white/10"
          >
            <Pause className="size-5" aria-hidden="true" />
          </button>
        )}
        {fullscreen !== null && (
          <button
            type="button"
            aria-label="전체 화면"
            aria-pressed={fullscreen}
            onClick={toggleFullscreen}
            className="flex size-11 items-center justify-center rounded-control hover:bg-white/10"
          >
            {fullscreen ? (
              <Minimize className="size-5" aria-hidden="true" />
            ) : (
              <Maximize className="size-5" aria-hidden="true" />
            )}
          </button>
        )}
      </div>

      {(idle || loading || phase === "CALIBRATION" || phase === "TUTORIAL") && (
        <div className="absolute inset-0 z-20 overflow-y-auto">
          {error ? (
            <ErrorPanel
              kind={error}
              onRetry={() => open(error === "graphics" ? keys : false)}
              onKeys={() => open(true)}
            />
          ) : loading ? (
            <Loading
              waiting={phase === "CAMERA_PERMISSION"}
              withCamera={!keys}
              progress={progress}
              onCancel={exit}
            />
          ) : phase === "CALIBRATION" ? (
            <Calibration
              {...calibration}
              canvasRef={sensorRef}
              progressRef={progressRef}
              onKeys={() => open(true)}
            />
          ) : phase === "TUTORIAL" ? (
            <Tutorial
              keys={keys}
              {...tried}
              resuming={resuming}
              canvasRef={sensorRef}
              effortRef={practiceRef}
              onStart={() => beginRef.current()}
              onRetry={recalibrate}
            />
          ) : (
            <Intro
              difficulty={difficulty}
              bests={bests}
              onDifficulty={setDifficulty}
              onCamera={() => open(false)}
              onKeys={() => open(true)}
            />
          )}
        </div>
      )}
      {phase === "CLEAR" && (
        <button
          type="button"
          onClick={() => act((game) => game.finish())}
          className="absolute bottom-5 left-1/2 z-20 min-h-11 -translate-x-1/2 rounded-control border border-white/50 bg-[#090D14]/70 px-5 font-semibold hover:border-white"
        >
          여기서 끝내기
        </button>
      )}
      {phase === "PAUSED" && view.pausedBy && (
        <Paused
          reason={view.pausedBy}
          camera={!keys}
          volume={volumeSlider("md:hidden")}
          onResume={() => act((game) => game.resume())}
          onRecalibrate={recalibrate}
          onFinish={() => act((game) => game.finish())}
        />
      )}
      {phase === "RESULT" && !error && (
        <Result
          state={view}
          best={bests[view.difficulty]?.score ?? 0}
          isNew={isNew}
          onRestart={restart}
          onExit={exit}
        />
      )}
    </div>
  );
}
