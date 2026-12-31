import { createMusic } from "@/engines/audio/music";
import { afterimage } from "@/engines/audio/songs";
import type { Synth } from "@/engines/audio/synth";
import { createPilot } from "@/engines/echo/pilot";
import type { Echo } from "@/engines/echo/recording";
import { DT, RATE, multiplier, seconds, type Mode, type Shape } from "@/engines/echo/rules";
import { World, type GameEvent } from "@/engines/echo/world";
import { FixedClock } from "./clock";
import type { Mood } from "./draw/jelly";
import { PLAYER, echoColor } from "./draw/palette";
import { Stage, type EchoView, type View } from "./draw/stage";
import { ITEM } from "./draw/things";
import { createInput, type Stick } from "./input";
import { blame, read, save, tip, title, today, type Best, type Settings, type Title } from "./records";
import { createSound } from "./sound";

export type Phase = "menu" | "countdown" | "playing" | "paused" | "dying" | "replay" | "result";
export interface Result {
  world: World;
  title: Title;
  blame: string;
  /** 다음 판에 바꿔 볼 것 하나. */
  tip: string;
  before: Best | null;
  newBest: boolean;
  /** 걸어온 길. x, y가 번갈아 온다. 1초에 20점. */
  route: number[];
}
export interface Handlers {
  onPhase(phase: Phase): void;
  onResult(result: Result): void;
  /** 매 장면 부른다. React를 거치지 않고 글자만 바꾼다. */
  onHud(world: World, goal: number): void;
  onHint(text: string): void;
  onCount(left: number): void;
  onStick(stick: Stick | null): void;
}

/** 마지막 5초를 되감기 위해 걸음마다 적어 두는 자리. 처음에 다 만들어 두고 돌려 쓴다. */
const KEEP = seconds(5);
interface Slot {
  x: number;
  y: number;
  echoes: Echo[];
  phases: Float32Array;
}

export function createSession(canvas: HTMLCanvasElement, handlers: Handlers, synth: Synth) {
  const stage = new Stage(canvas);
  const sound = createSound(synth);
  const music = createMusic(synth, afterimage(Math.random));
  const clock = new FixedClock();
  const input = createInput(canvas, handlers.onStick);
  let phase: Phase = "menu";
  let world = new World({ mode: "classic", seed: 7 });
  let pilot = createPilot({ delay: 5 });
  let settings: Settings | null = null;
  let frame = 0;
  let last = 0;
  let visible = true;
  let covered = false;
  let disposed = false;
  let countLeft = 0;
  let mood: Mood = "calm";
  let moodLeft = 0;
  let hold = 0;
  let result: Result | null = null;
  let route: number[] = [];
  /** 이 브라우저에서 처음 한다. 안내를 한 줄씩 보여 준다. */
  let first = true;
  /** 이번에 열고 나서 한 판이라도 했다. */
  let warm = false;
  /** 넘어야 할 내 최고 점수. 넘고 나면 0이 된다. */
  let goal = 0;
  /** 부딪히거나 스친 순간 세상을 아주 잠깐 멈춘다. */
  let freeze = 0;
  let frozenAt = -9;
  let shape: Shape = "wide";
  const slots: Slot[] = Array.from({ length: KEEP }, () => ({ x: 0, y: 0, echoes: [], phases: new Float32Array(64) }));
  let slotAt = 0;
  let slotCount = 0;
  const path = new Float32Array(KEEP * 2);
  /** 다시 보기에서 지금 보는 걸음. */
  let head = 0;
  const views: EchoView[] = [];
  const view: View = { world, x: 0, y: 0, vx: 0, vy: 0, mood: "calm", hidden: false, echoes: views, hints: true, replay: null, dim: 0 };

  const setPhase = (next: Phase) => {
    phase = next;
    handlers.onPhase(next);
  };
  const feel = (next: Mood, time: number) => {
    mood = next;
    moodLeft = time;
  };

  const keep = () => {
    const slot = slots[slotAt];
    slot.x = world.x;
    slot.y = world.y;
    slot.echoes.length = 0;
    if (slot.phases.length < world.echoes.length) slot.phases = new Float32Array(world.echoes.length * 2);
    for (const echo of world.echoes) {
      slot.phases[slot.echoes.length] = echo.protect > 0 ? -echo.phase - 1 : echo.phase;
      slot.echoes.push(echo);
    }
    slotAt = (slotAt + 1) % KEEP;
    slotCount = Math.min(KEEP, slotCount + 1);
  };
  const slot = (i: number) => slots[(slotAt - slotCount + i + KEEP * 2) % KEEP];

  const stop = (time: number) => {
    // 연달아 스칠 때마다 멈추면 끊기는 것처럼 느껴진다.
    if (world.time - frozenAt < 0.5) return;
    frozenAt = world.time;
    freeze = time;
  };
  const buzz = (time: number) => {
    if (settings?.shake && navigator.userActivation?.hasBeenActive) navigator.vibrate?.(time);
  };

  /** 규칙에서 일어난 일을 소리와 불꽃으로 옮긴다. */
  const react = (event: GameEvent, quiet: boolean) => {
    const { sparks } = stage;
    const play = quiet ? null : sound;
    switch (event.kind) {
      case "gem": {
        const rare = event.what !== "gem";
        sparks.burst(event.x, event.y, rare ? 30 : 12, event.what === "rare" ? [255, 180, 220] : [255, 230, 103], rare ? 330 : 210, rare ? 0.7 : 0.45);
        sparks.ring(event.x, event.y, 12, rare ? 90 : 46, [255, 230, 103], 0.4);
        if (!quiet) sparks.text(event.x, event.y, `+${event.score.toLocaleString("ko-KR")}`, rare ? "#FFD1EA" : "#FFF3B0", rare ? 28 : 20);
        if (rare) play?.rare();
        else play?.gem(event.combo);
        if (rare) stage.zoomPunch(0.02);
        feel("happy", rare ? 0.7 : 0.35);
        break;
      }
      case "near":
        sparks.burst(event.x, event.y, 10, [255, 255, 255], 260, 0.35, 3);
        sparks.ring(event.x, event.y, 6, 54, [255, 255, 255], 0.35, 3);
        if (!quiet) sparks.text(event.x, event.y, `아슬아슬! +${event.score.toLocaleString("ko-KR")}`, "#fff", 22);
        stage.zoomPunch(0.018);
        play?.near();
        if (!quiet) stop(0.035);
        feel("worry", 0.3);
        break;
      case "echo": {
        const color = echoColor(event.id);
        for (let i = 0; i < 3; i++) sparks.ring(event.x, event.y, 10 + i * 24, 240 + i * 90, color, 0.8 + i * 0.2, 7);
        sparks.burst(event.x, event.y, 22, color, 240, 0.7);
        stage.kick(5);
        play?.echo();
        if (!quiet && world.stats.echoes % 5 === 0) sparks.text(world.width / 2, world.height * 0.3, `분신 ${world.stats.echoes}명!`, "#D9FF72", 44);
        break;
      }
      case "loop":
        sparks.burst(event.fromX, event.fromY, 8, echoColor(event.id), 150, 0.4, 3);
        sparks.ring(event.x, event.y, 34, 10, echoColor(event.id), 0.4, 3);
        break;
      case "erase":
        sparks.burst(event.x, event.y, 34, echoColor(event.id), 320, 0.8);
        sparks.ring(event.x, event.y, 10, 130, echoColor(event.id), 0.6, 6);
        play?.erase();
        break;
      case "item":
        sparks.ring(event.x, event.y, 20, 110, [255, 255, 255], 0.5, 5);
        sparks.burst(event.x, event.y, 18, [255, 255, 255], 250, 0.5);
        if (!quiet) sparks.text(event.x, event.y - 14, ITEM[event.what].name, ITEM[event.what].color, 26);
        if (event.what !== "erase") play?.item();
        feel("happy", 0.6);
        break;
      case "dash":
        sparks.burst(event.x, event.y, 12, PLAYER, 200, 0.35);
        play?.dash();
        feel("dash", 0.25);
        break;
      case "shield":
      case "bump":
        sparks.burst(event.x, event.y, 26, [122, 226, 255], 340, 0.6);
        sparks.ring(event.x, event.y, 20, 120, [122, 226, 255], 0.5, 6);
        stage.kick(9);
        play?.shield();
        if (!quiet) {
          stop(0.07);
          buzz(25);
        }
        feel("worry", 0.7);
        break;
      case "zone":
      case "pillar":
      case "squeeze":
        play?.warn();
        break;
      case "blast":
        sparks.ring(event.x, event.y, 40, 120, [255, 170, 90], 0.45, 7);
        play?.blast();
        break;
      case "death":
        sparks.burst(event.x, event.y, 46, PLAYER, 420, 0.9, 6);
        sparks.burst(event.x, event.y, 24, world.death?.echo ? echoColor(world.death.echo.id) : [255, 140, 70], 300, 0.8);
        sparks.ring(event.x, event.y, 10, 190, [255, 255, 255], 0.7, 9);
        stage.kick(16);
        play?.death();
        if (!quiet) buzz(60);
        break;
    }
  };

  /** 처음 하는 사람에게만 필요한 때에 한 줄씩. */
  const teach = () => {
    const { tick } = world;
    if (!first) return;
    if (tick === 1) handlers.onHint("보석을 모으세요");
    else if (tick === seconds(6)) handlers.onHint("테두리가 한 바퀴 차면 10초 전의 내가 나타나요");
    else if (tick === world.rules.loop + 30) handlers.onHint("내가 지나온 길을 그대로 따라와요. 닿지 마세요");
    else if (tick === world.rules.loop + seconds(5) && world.rules.dash) handlers.onHint("급하면 대시로 뚫고 지나가세요");
    else if (tick === world.rules.loop + seconds(8)) handlers.onHint("");
  };

  const step = () => {
    if (phase === "menu") {
      world.step(pilot(world));
      for (const event of world.events) react(event, true);
      if (world.death || world.tick > seconds(75)) demo();
      return;
    }
    world.step(input.read());
    keep();
    if (world.tick % 3 === 1) route.push(Math.round(world.x), Math.round(world.y));
    for (const event of world.events) react(event, false);
    teach();
    if (goal && world.score > goal && !world.death) {
      goal = 0;
      stage.sparks.text(world.width / 2, world.height * 0.36, "내 최고 기록을 넘었어요!", "#FFE667", 40);
      sound.best();
    }
    const left = world.untilEcho;
    if (left % RATE === 0 && left <= RATE * 3 && !world.death) sound.tick(left / RATE);
    if (world.rules.dash && world.dashWait === 1) sound.dashReady();
    if (world.death) {
      hold = 0.62;
      finish();
      setPhase("dying");
    }
  };
  const finish = () => {
    input.clear();
    handlers.onHint("");
    first = false;
    warm = true;
    result = { world, title: title(world), blame: blame(world), tip: tip(world), ...save(world.mode, world.score, world.time), route };
  };

  const conclude = () => {
    if (!result) return;
    if (phase !== "result") {
      setPhase("result");
      handlers.onResult(result);
      if (result.newBest && goal === 0 && !result.before) sound.best();
    }
  };
  const rewind = () => {
    // 마지막 3초부터. 짧게 끝난 판이면 있는 만큼만.
    head = Math.max(0, slotCount - seconds(3));
    for (let i = head; i < slotCount; i++) {
      const at = slot(i);
      path[(i - head) * 2] = at.x;
      path[(i - head) * 2 + 1] = at.y;
    }
    rewindFrom = head;
    stage.clear();
  };
  let rewindFrom = 0;

  const show = (dt: number) => {
    view.world = world;
    view.hints = settings?.hints ?? true;
    view.dim = phase === "menu" ? 0.62 : phase === "paused" ? 0.45 : phase === "result" ? 0.35 : 0;
    view.hidden = phase === "dying";
    view.replay = null;
    views.length = 0;
    if (phase === "replay" || (phase === "result" && slotCount)) {
      const end = slotCount - 1;
      // 끝에 가까울수록 느려진다.
      const left = end - head;
      const speed = left > 70 ? 0.8 : left > 24 ? 0.42 : 0.16;
      if (phase === "replay") head = Math.min(end, head + dt * RATE * speed);
      else head = end;
      const i = Math.floor(head);
      const t = head - i;
      const a = slot(i);
      const b = slot(Math.min(end, i + 1));
      view.x = a.x + (b.x - a.x) * t;
      view.y = a.y + (b.y - a.y) * t;
      view.vx = (b.x - a.x) * RATE * speed;
      view.vy = (b.y - a.y) * RATE * speed;
      view.mood = left < 26 ? "ouch" : "worry";
      a.echoes.forEach((echo, k) => {
        const raw = a.phases[k];
        const at = raw < 0 ? -raw - 1 : raw;
        const next = b.echoes[k] === echo ? Math.abs(b.phases[k] < 0 ? -b.phases[k] - 1 : b.phases[k]) : at;
        views.push({ echo, phase: next >= at ? at + (next - at) * t : at, soft: raw < 0 ? 1 : 0 });
      });
      const death = world.death;
      const near = 1 - Math.min(1, left / 80);
      view.replay = { marked: death?.echo ?? null, path, count: Math.min(KEEP, i - rewindFrom + 1), focus: phase === "result" ? 0 : near * near * (stage.feel.calm ? 0.3 : 1), x: death?.x ?? view.x, y: death?.y ?? view.y };
      if (phase === "replay" && head >= end) {
        hold -= dt;
        if (hold <= 0) conclude();
      }
      return;
    }
    const t = phase === "playing" || phase === "menu" ? clock.alpha : 1;
    view.x = world.px + (world.x - world.px) * t;
    view.y = world.py + (world.y - world.py) * t;
    view.vx = (world.x - world.px) / DT;
    view.vy = (world.y - world.py) / DT;
    const { rate } = world;
    let danger = false;
    for (const echo of world.echoes) {
      // 방금 처음으로 돌아갔다면 끝과 처음 사이를 잇지 않는다.
      views.push({ echo, phase: Math.max(0, echo.phase - (1 - t) * rate), soft: echo.protect > 0 || !echo.armed || world.untouchable ? 1 : 0 });
      if (echo.armed && (echo.x - world.x) ** 2 + (echo.y - world.y) ** 2 < 95 ** 2) danger = true;
    }
    moodLeft -= dt;
    view.mood = moodLeft > 0 ? mood : danger ? "worry" : "calm";
  };

  const tick = (now: number) => {
    frame = 0;
    if (disposed) return;
    const elapsed = Math.min(0.1, last ? (now - last) / 1000 : 0);
    last = now;
    if (phase === "countdown") {
      const before = Math.ceil(countLeft);
      countLeft -= elapsed / 0.42;
      const after = Math.ceil(countLeft);
      if (after !== before) {
        handlers.onCount(Math.max(0, after));
        sound.count(after <= 0);
        if (after <= 0) {
          clock.reset();
          setPhase("playing");
        }
      }
    } else if (phase === "playing" || phase === "menu") {
      const held = phase === "playing" ? Math.min(freeze, elapsed) : 0;
      freeze -= held;
      for (let n = clock.advance(elapsed - held); n > 0 && (phase === "playing" || phase === "menu"); n--) step();
    } else if (phase === "dying") {
      hold -= elapsed;
      if (hold <= 0) {
        hold = 0.7;
        rewind();
        setPhase("replay");
      }
    }
    show(elapsed);
    stage.draw(view, elapsed);
    if (phase !== "menu") handlers.onHud(world, goal);
    const many = world.echoes.length;
    music.mood(phase === "menu" || phase === "result" ? 0 : many < 2 ? 1 : many < 5 ? 2 : 3, world.time / 120);
    music.muffle(phase === "dying" || phase === "replay");
    music.tick();
    wake();
  };
  /** 도는 루프는 언제나 하나다. 멈춘 화면과 가려진 화면에서는 돌지 않는다. */
  const wake = () => {
    if (!frame && !disposed && visible && !covered && phase !== "paused") frame = requestAnimationFrame(tick);
  };
  const still = () => {
    cancelAnimationFrame(frame);
    frame = 0;
    last = 0;
    show(0);
    stage.draw(view, 0);
  };

  const measure = () => {
    const { clientWidth: width, clientHeight: height } = canvas;
    if (!width || !height) return;
    shape = width / height > 0.95 ? "wide" : "tall";
    stage.resize(width, height);
    if (phase === "menu" && world.shape !== shape) demo();
    if (!frame) still();
    wake();
  };
  const observer = new ResizeObserver(measure);
  const demo = () => {
    stage.clear();
    world = new World({ mode: "classic", seed: Math.floor(Math.random() * 2 ** 31), shape });
    pilot = createPilot({ delay: 5 });
    // 분신이 셋쯤 있는 장면부터 보여 준다.
    for (let i = 0; i < seconds(31) && !world.death; i++) world.step(pilot(world));
    if (world.death) world = new World({ mode: "classic", seed: 7, shape });
  };

  const pause = () => {
    if (phase !== "playing" && phase !== "countdown") return;
    input.clear();
    setPhase("paused");
    still();
  };
  const onHide = () => {
    if (document.hidden) pause();
    last = 0;
  };
  const onBlur = () => pause();
  document.addEventListener("visibilitychange", onHide);
  window.addEventListener("blur", onBlur);

  const start = (mode: Mode, seed: number) => {
    synth.unlock();
    music.play();
    cancelAnimationFrame(frame);
    frame = 0;
    last = 0;
    input.clear();
    stage.clear();
    clock.reset();
    world = new World({ mode, seed, shape });
    slotAt = slotCount = 0;
    route = [];
    result = null;
    moodLeft = 0;
    // 다시 할 때는 기다리지 않게 한 박자만 센다.
    countLeft = warm ? 1 : 3;
    const saved = read();
    first = !warm && !saved.played;
    goal = mode === "practice" ? 0 : mode === "daily" ? (saved.daily?.day === today() ? saved.daily.score : 0) : (saved.best[mode]?.score ?? 0);
    freeze = 0;
    frozenAt = -9;
    handlers.onHint("");
    handlers.onCount(countLeft);
    setPhase("countdown");
    wake();
  };

  return {
    stage,
    input,
    begin() {
      demo();
      observer.observe(canvas);
      wake();
    },
    start,
    pause,
    resume() {
      if (phase !== "paused") return;
      countLeft = 3;
      last = 0;
      handlers.onCount(3);
      setPhase("countdown");
      wake();
    },
    skip() {
      if (phase === "replay" || phase === "dying") {
        if (phase === "dying") rewind();
        conclude();
      }
    },
    again() {
      if (phase !== "result") return;
      hold = 0.7;
      rewind();
      setPhase("replay");
      wake();
    },
    menu() {
      input.clear();
      handlers.onHint("");
      setPhase("menu");
      demo();
      last = 0;
      wake();
    },
    setMusic: (value: number) => music.setVolume(value),
    apply(next: Settings, calm: boolean) {
      settings = next;
      stage.feel = { shake: next.shake, calm };
      stage.sparks.amount = calm ? 0.4 : 1;
    },
    /** 화면 밖이나 설정 창 뒤에서는 멈춘다. */
    show(on: boolean) {
      visible = on;
      if (on) {
        last = 0;
        wake();
      } else {
        pause();
        cancelAnimationFrame(frame);
        frame = 0;
      }
    },
    cover(on: boolean) {
      covered = on;
      if (on) pause();
      last = 0;
      if (on) {
        cancelAnimationFrame(frame);
        frame = 0;
      } else wake();
    },
    get phase() {
      return phase;
    },
    get world() {
      return world;
    },
    multiplier: () => multiplier(world.combo),
    dispose() {
      disposed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      input.dispose();
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("blur", onBlur);
    },
  };
}
export type Session = ReturnType<typeof createSession>;
