import { createMusic } from "@/engines/audio/music";
import { stealth, type Heat } from "@/engines/audio/songs";
import type { Synth } from "@/engines/audio/synth";
import { Puppet } from "@/engines/laser/bots";
import { Calibration, type Problem, type Step } from "@/engines/laser/calibrate";
import { copyBody, defaultFit, makeBody, plausible, type Fit } from "@/engines/laser/body";
import { Game, type Mode, type Stats, type Trace } from "@/engines/laser/game";
import { CameraError, type CameraErrorKind } from "@/engines/vision/camera";
import type { PoseCamera, PoseSample } from "@/engines/vision/pose-camera";
import { Scene } from "./draw/scene";
import { createInput } from "./input";
import { TimeMap } from "./time-map";
import { Meter } from "./meter";
import { read, write, type Best, type Saved, type Settings, type Solo } from "./records";
import { createSound } from "./sound";

export type Phase = "menu" | "loading" | "setup" | "count" | "play" | "pause" | "replay" | "result" | "turn" | "ranking";
export type ErrorKind = CameraErrorKind | "model" | "ended";
export type PauseWhy = "asked" | "lost" | "hidden";
export interface Setup {
  step: Step;
  problem: Problem;
}
export interface Player {
  name: string;
  stats: Stats | null;
}
export interface Result {
  mode: Mode;
  stats: Stats;
  trace: Trace;
  before: Best | null;
  newBest: boolean;
}
export interface Options {
  mode: Mode;
  keys: boolean;
  names?: string[];
}
export interface Events {
  onPhase(phase: Phase): void;
  onError(kind: ErrorKind | null): void;
  onLoad(ratio: number, opened: boolean): void;
  onSetup(setup: Setup): void;
  onFill(ratio: number): void;
  onCount(left: number): void;
  onPause(why: PauseWhy): void;
  onHud(game: Game): void;
  onBanner(title: string, note: string): void;
  onTraining(on: boolean): void;
  onResult(result: Result): void;
  onParty(players: Player[], turn: number): void;
  onSaved(saved: Saved): void;
}
/** 이만큼 못 보면 저절로 멈추고, 이만큼 다시 보이면 이어 간다(초). */
const LOST = 0.8;
const FOUND = 0.6;

/**
 * 카메라, 판의 시계, 화면이 저마다의 빠르기로 도는 것을 잇는다.
 * 관절은 이 안의 버퍼로만 오가고 React에는 단계가 바뀔 때만 알린다.
 */
export function createSession(canvas: HTMLCanvasElement, events: Events, synth: Synth) {
  const scene = new Scene(canvas);
  const input = createInput(canvas, () => scene.view);
  const sound = createSound(synth);
  const music = createMusic(synth, stealth(Math.random));
  const map = new TimeMap();
  const meter = new Meter();
  const puppet = new Puppet();
  const shown = makeBody();
  const judged = makeBody();
  let settings: Settings;
  let phase: Phase = "menu";
  let options: Options = { mode: "classic", keys: false };
  let game: Game | null = null;
  let fit: Fit = defaultFit();
  let known: Fit | null = null;
  let calibration: Calibration | null = null;
  let tracker = new Calibration(false).tracker;
  let camera: PoseCamera | null = null;
  let abort: AbortController | null = null;
  let training = false;
  let tries = 0;
  let trainedAt = 0;
  let countAt = 0;
  let counted = 0;
  let lost = 0;
  let found = 0;
  let why: PauseWhy = "asked";
  let sampled = 0;
  let party: Player[] = [];
  let turn = 0;
  let seed = 1;
  let result: Result | null = null;
  let replayAt = 0;
  let replayTo: Phase = "result";
  let frame = 0;
  let last = 0;
  let slowFrames = 0;
  /** 맞거나 아슬아슬하게 피한 순간 레이저만 아주 잠깐 멈춘다. 몸은 그대로 따라온다. */
  let freeze = 0;
  let hudAt = 0;
  let disposed = false;
  let demo = 0;
  let playedAt = 0;

  const go = (next: Phase) => {
    phase = next;
    input.enable(next === "play" && options.keys);
    if (next !== "play") input.clear();
    events.onPhase(next);
  };
  const resize = (w: number, h: number) => scene.resize(w, h, settings.stand);

  /** 판이 깊어질수록 악기가 늘고 빨라진다. 멈추면 먹먹하게 깔린다. */
  const play = () => {
    const live = (phase === "play" || phase === "count" || phase === "pause") && game;
    const level = live ? live.stats.level : 1;
    const heat: Heat = !live ? 0 : live.boss || options.mode === "boss" ? 3 : training || (level < 2 && live.stats.time < 25) ? 1 : 2;
    music.mood(heat, (level - 1) / 12);
    music.muffle(phase === "pause" || phase === "replay");
    music.tick();
  };

  // ── 카메라
  const onSample = (sample: PoseSample) => {
    meter.sample(sample);
    const at = sample.taken / 1000;
    const dt = sampled ? Math.min(0.2, at - sampled) : 0;
    sampled = at;
    if (phase === "setup" && calibration) {
      const before = calibration.step;
      const trouble = calibration.problem;
      calibration.push(sample.points, sample.aspect, at);
      fit = calibration.fit;
      tracker = calibration.tracker;
      // 앞서 잰 사람이 다시 할 때는 자리만 새로 맞춘다.
      if (known && calibration.step === "left") {
        Object.assign(calibration.fit, { left: known.left, right: known.right, down: known.down, hands: known.hands });
        calibration.step = "done";
      }
      events.onFill(calibration.progress);
      if (calibration.step !== before || calibration.problem !== trouble) {
        if (calibration.step !== before && before !== "find") sound.step();
        events.onSetup({ step: calibration.step, problem: calibration.problem });
      }
      if (calibration.step === "done") ready();
      return;
    }
    const body = tracker.push(sample.points, sample.aspect, fit, at);
    meter.jitter(tracker.raw, body);
    const seen = plausible(body);
    if (phase === "play" && game) {
      lost = seen ? 0 : lost + dt;
      if (lost > LOST) {
        sound.lost();
        pause("lost");
        return;
      }
      const when = map.at(sample.taken);
      if (when === null) return;
      if (!seen) return game.forget();
      copyBody(body, judged);
      judged.at = when;
      game.sense(judged);
    } else if (phase === "pause" && why === "lost") {
      found = seen ? found + dt : 0;
      if (found > FOUND) resume();
    }
  };
  const shut = () => {
    camera?.close();
    sampled = 0;
  };
  const fail = (error: unknown, kind: ErrorKind = "model") => {
    abort?.abort();
    camera?.stop();
    camera = null;
    game = null;
    calibration = null;
    events.onError(kind === "ended" ? kind : error instanceof CameraError ? error.kind : kind);
  };
  async function open() {
    go("loading");
    events.onError(null);
    events.onLoad(camera ? 1 : 0, false);
    // 모델이 살아 있으면 그 신호를 그대로 쓴다. 끊으면 모델까지 꺼진다.
    if (!camera) {
      abort?.abort();
      abort = new AbortController();
    }
    const mine = abort!;
    try {
      if (camera) await camera.reopen();
      else {
        const { startPoseCamera } = await import("@/engines/vision/pose-camera");
        mine.signal.throwIfAborted();
        let opened = false;
        const made = await startPoseCamera({
          signal: mine.signal,
          onOpen: () => events.onLoad(0, (opened = true)),
          onProgress: (ratio) => !mine.signal.aborted && events.onLoad(ratio, opened),
          onSample,
        });
        if (mine.signal.aborted) return made.stop();
        camera = made;
      }
      if (mine.signal.aborted || disposed || phase !== "loading") return shut();
      measure();
    } catch (error) {
      if (!mine.signal.aborted && !disposed) fail(error);
    }
  }
  const measure = () => {
    calibration = new Calibration(settings.stand);
    tracker = calibration.tracker;
    fit = calibration.fit;
    sampled = 0;
    events.onSetup({ step: "find", problem: "away" });
    events.onFill(0);
    go("setup");
  };

  // ── 판
  /** 몸을 다 쟀다. 처음이면 연습부터 한다. */
  function ready() {
    if (calibration) known = fit;
    calibration = null;
    training = !options.keys && options.mode !== "pose" && !party.length && !read().trained;
    tries = 0;
    fresh();
    count();
  }
  const fresh = () => {
    scene.clear();
    map.clear();
    lost = 0;
    game = training
      ? new Game({ mode: "classic", fit, seed: 7 + tries, tutorial: true })
      : new Game({ mode: options.mode, fit, seed });
    events.onTraining(training);
    events.onHud(game);
  };
  const count = () => {
    countAt = performance.now();
    counted = 4;
    go("count");
  };
  function pause(reason: PauseWhy = "asked") {
    if (phase !== "play" && phase !== "count") {
      if (reason === "hidden" && (phase === "setup" || phase === "turn")) shut();
      if (reason === "hidden" && phase === "setup") {
        why = reason;
        events.onPause(reason);
        go("pause");
      }
      return;
    }
    why = reason;
    found = 0;
    // 다른 화면을 보는 동안에는 카메라를 꺼 둔다.
    if (reason === "hidden") shut();
    events.onPause(reason);
    go("pause");
  }
  async function resume() {
    if (phase !== "pause") return;
    if (!options.keys && camera && !camera.live) {
      try {
        await camera.reopen();
      } catch (error) {
        return fail(error);
      }
      if (phase !== "pause") return;
    }
    if (calibration) return measure();
    map.clear();
    game?.forget();
    lost = 0;
    count();
  }
  const over = () => {
    if (!game) return;
    const trace = game.trace();
    const stats = game.stats;
    shutLater();
    if (party.length) {
      party[turn] = { ...party[turn], stats };
      result = { mode: "party", stats, trace, before: null, newBest: false };
      replayTo = turn + 1 < party.length ? "turn" : "ranking";
      if (replayTo === "turn") turn++;
      events.onParty([...party], turn);
    } else {
      const saved = read();
      const mode = options.mode as Solo;
      const before = saved.best[mode] ?? null;
      const mine = { score: Math.round(stats.score), time: stats.time, level: stats.level };
      const newBest = !options.keys && mine.score > 0 && (!before || mine.score > before.score);
      events.onSaved(write({ plays: saved.plays + 1, best: newBest ? { ...saved.best, [mode]: mine } : saved.best }));
      result = { mode, stats, trace, before, newBest };
      replayTo = "result";
    }
    events.onResult(result);
    replay();
  };
  /** 판이 끝나면 카메라를 끈다. 파티의 다음 사람이 있으면 켠 채로 넘긴다. */
  const shutLater = () => {
    if (!party.length || turn + 1 >= party.length) shut();
  };
  const replay = () => {
    const { trace } = result!;
    if (trace.bodies.length < 8) return go(replayTo);
    replayAt = trace.bodies[0].at;
    scene.clear();
    go("replay");
  };
  const absorb = () => {
    if (!game?.events.length) return;
    const list = game.events;
    scene.consume(list, game);
    sound.hear(list, game);
    for (const e of list) {
      if (e.type === "hit" || e.type === "blocked") freeze = 0.08;
      else if (e.type === "dodge" && e.grade === "near") freeze = Math.max(freeze, 0.035);
      else if (e.type === "bossHit") freeze = Math.max(freeze, 0.06);
      if (e.type === "banner" && !training) events.onBanner(e.title, e.note);
      else if (e.type === "bossIn") events.onBanner(e.boss.spec.name, e.boss.spec.line);
      else if (e.type === "rage") events.onBanner("분노", "더 빨라져요");
      else if (training && !trainedAt && (e.type === "dodge" || e.type === "hit")) {
        trainedAt = performance.now();
        if (e.type === "hit") tries++;
        else tries = 9;
        events.onBanner(e.type === "dodge" ? "잘했어요" : "한 번 더", e.type === "dodge" ? "이제 진짜예요" : "점선이 오는 반대쪽으로");
      }
    }
    list.length = 0;
  };
  const train = (now: number) => {
    if (!trainedAt || now - trainedAt < 1500) return;
    trainedAt = 0;
    if (tries < 3) return fresh();
    graduate();
  };
  const graduate = () => {
    trainedAt = 0;
    training = false;
    events.onSaved(write({ trained: true }));
    fresh();
    count();
  };

  // ── 그리기
  const poseNow = (now: number, dt: number) => {
    if (options.keys) {
      if (phase === "play" && game) {
        input.aim(puppet, game);
        const body = puppet.step(fit, Math.min(dt, 0.05), game.time);
        game.sense(body);
      }
      return puppet.body;
    }
    if (!sampled || !camera?.live) return null;
    meter.shown(now - sampled * 1000);
    return tracker.ahead(now / 1000 - sampled, shown);
  };
  const loop = (now: number) => {
    if (disposed) return;
    frame = requestAnimationFrame(loop);
    const real = Math.min(0.1, (now - last) / 1000 || 0);
    last = now;
    meter.frame(now);
    play();
    if (phase === "menu") {
      // 차림표 뒤에서는 가상의 몸이 천천히 몸을 푼다.
      demo += real;
      puppet.toLean = Math.sin(demo * 0.9) * 0.7;
      puppet.toDuck = Math.max(0, Math.sin(demo * 0.53)) * 0.6;
      puppet.hands.fill(NaN);
      puppet.arms = demo % 9 > 7 ? "up" : "rest";
      puppet.step(fit, real, demo);
      scene.draw({ game: null, body: puppet.body, look: settings.look === "camera" ? "avatar" : settings.look, fit, video: null, dt: real, aside: scene.view.w > 860 ? 0.2 : 0 });
      return;
    }
    if (phase === "replay" && result) {
      const { hit, bodies } = result.trace;
      const slow = hit && replayAt > hit.at - 0.9 ? (replayAt > hit.at ? 0.22 : 0.4) : 1;
      replayAt += real * slow;
      const end = hit ? hit.at + 0.32 : bodies.at(-1)!.at;
      scene.replay(result.trace, Math.min(replayAt, end), settings.look, real);
      if (replayAt > end + 0.25) go(replayTo);
      return;
    }
    if (phase === "result" || phase === "ranking" || phase === "turn" || phase === "loading") {
      scene.draw({ game: null, body: null, look: settings.look, fit, video: null, dt: real });
      return;
    }
    if (phase === "count") {
      const left = 3 - Math.floor((now - countAt) / 800);
      if (left < counted) {
        counted = left;
        if (left > 0) sound.tick(false);
        else sound.tick(true);
        events.onCount(Math.max(0, left));
      }
      if (left <= 0) {
        map.clear();
        playedAt = now;
        go("play");
      }
    }
    if (phase === "play" && game) {
      const held = Math.min(freeze, real);
      freeze -= held;
      game.update(real - held);
      map.push(now, game.time);
    }
    if (!options.keys && (phase === "play" || phase === "setup")) {
      // 카메라가 뽑히면 새 장면이 오지 않으므로 여기서 따로 살핀다.
      if (camera && !camera.live) return fail(new CameraError("busy"), "ended");
      if (phase === "play" && now - Math.max(sampled * 1000, playedAt) > 1500) return pause("lost");
    }
    const body = poseNow(now, real);
    if (phase === "play") {
      absorb();
      if (training) train(now);
      adapt(real);
    }
    scene.draw({ game: phase === "setup" ? null : game, body, look: phase === "setup" ? "camera" : settings.look, fit, video: camera?.live ? camera.video : null, dt: phase === "pause" ? 0 : real, raw: settings.debug && !options.keys ? tracker.raw : null });
    if (game && now - hudAt > 80) {
      hudAt = now;
      events.onHud(game);
    }
    if (phase === "play" && game?.status === "over") {
      if (training) {
        tries = Math.max(tries, 1);
        fresh();
      } else over();
    }
  };
  /** 30fps를 오래 지키지 못하면 번짐과 해상도부터 내린다. */
  const adapt = (dt: number) => {
    slowFrames = dt > 0.024 ? slowFrames + dt : Math.max(0, slowFrames - dt * 0.5);
    if (slowFrames < 2 || scene.quality === 0) return;
    slowFrames = 0;
    scene.quality--;
    resize(scene.view.w, scene.view.h);
  };

  return {
    begin() {
      last = performance.now();
      frame = requestAnimationFrame(loop);
    },
    apply(next: Settings, calm: boolean) {
      settings = next;
      music.setVolume(next.music);
      scene.calm = calm || next.calm;
      if (phase === "menu") fit = defaultFit(next.stand);
      if (scene.view.w && scene.canvas.width > 1) resize(scene.view.w, scene.view.h);
    },
    resize,
    /** 반드시 누르기 이벤트 안에서 부른다. 이때 처음으로 카메라를 묻는다. */
    start(next: Options) {
      synth.unlock();
      music.play();
      if (next.keys !== options.keys || known?.stand !== settings.stand) known = null;
      options = next;
      seed = Math.floor(Math.random() * 2 ** 31);
      party = next.mode === "party" ? (next.names ?? []).map((name) => ({ name, stats: null })) : [];
      turn = 0;
      calibration = null;
      result = null;
      events.onParty([...party], 0);
      this.play();
    },
    /** 다음 사람의 차례도 여기로 온다. 파티는 사람마다 새로 잰다. */
    play() {
      if (party.length) known = null;
      if (options.keys) {
        fit = defaultFit(settings.stand);
        shut();
        puppet.toLean = puppet.toDuck = 0;
        ready();
      } else void open();
    },
    pause,
    resume,
    nextStep() {
      calibration?.next();
      if (!calibration) return;
      events.onSetup({ step: calibration.step, problem: null });
      if (calibration.step === "done") ready();
    },
    remeasure: () => phase === "setup" && measure(),
    skipTraining: () => training && graduate(),
    skipReplay() {
      if (phase === "replay") go(replayTo);
    },
    replay() {
      if (result) {
        replayTo = phase === "ranking" ? "ranking" : "result";
        replay();
      }
    },
    quit() {
      if (game && !training && game.stats.time > 3 && phase === "pause") over();
      else this.menu();
    },
    menu() {
      if (phase === "loading" || !camera) {
        abort?.abort();
        camera?.stop();
        camera = null;
      }
      shut();
      game = null;
      calibration = null;
      party = [];
      options = { ...options, keys: false };
      fit = defaultFit(settings.stand);
      scene.clear();
      events.onError(null);
      go("menu");
    },
    key: (code: string, down: boolean) => input.key(code, down),
    press: input.press,
    meter,
    debug: () => ({ ...meter.read(), raw: tracker.raw, body: tracker.body, quality: scene.quality }),
    /** 검증용. 화면에서는 쓰지 않는다. */
    get game() {
      return game;
    },
    get fit() {
      return fit;
    },
    get live() {
      return !!camera?.live;
    },
    feed: onSample,
    dispose() {
      disposed = true;
      cancelAnimationFrame(frame);
      abort?.abort();
      camera?.stop();
      camera = null;
      input.dispose();
      synth.dispose();
    },
  };
}
export type Session = ReturnType<typeof createSession>;
