import { createMusic } from "@/engines/audio/music";
import { duel, type Heat } from "@/engines/audio/songs";
import type { Synth } from "@/engines/audio/synth";
import type { Line } from "@/engines/nemesis/mind";
import { autoAim } from "@/engines/nemesis/pilots";
import { DT, FORMS, isBoss } from "@/engines/nemesis/rules";
import { RARITY, UPGRADES, type Offer } from "@/engines/nemesis/upgrades";
import { SOURCE_NAME, STILL, World } from "@/engines/nemesis/world";
import { FixedClock } from "../echo/clock";
import { Scene } from "./draw/scene";
import { createInput, type Stick } from "./input";
import { read, write, type Saved, type Settings } from "./records";
import { Recorder } from "./replay";
import { createSound } from "./sound";

export type Phase = "menu" | "fight" | "pause" | "choose" | "result";
export interface Choice {
  offers: Offer[];
  facts: Line[];
  plans: Line[];
  stage: number;
}
export interface Result {
  world: World;
  practice: boolean;
  newBest: boolean;
  before: Saved["best"];
}
export interface Events {
  onPhase(phase: Phase): void;
  onHud(world: World): void;
  onChoice(choice: Choice): void;
  onResult(result: Result): void;
  onStick(side: Stick["side"], stick: Stick | null): void;
  /** 화면 가운데에 잠깐 띄우는 글. */
  onBanner(title: string, note: string): void;
  onSaved(saved: Saved): void;
}

export function createSession(canvas: HTMLCanvasElement, events: Events, synth: Synth) {
  const scene = new Scene(canvas);
  const input = createInput(canvas, events.onStick);
  const sound = createSound(synth, () => performance.now());
  const music = createMusic(synth, duel(Math.random));
  const clock = new FixedClock();
  const recorder = new Recorder();
  const stick = { ...STILL };
  let settings: Settings;
  let calm = false;
  let world = new World({ seed: 1, stage: 1 });
  let phase: Phase = "menu";
  let practice = false;
  let frame = 0;
  let last = 0;
  /** 맞은 순간 멈추는 남은 시간과 느려지는 남은 시간. */
  let freeze = 0;
  let slow = 0;
  let replayAt = -1;
  let disposed = false;
  let hudWait = 0;

  /** 스테이지가 오를수록 북이 촘촘해지고, 보스 앞에서 가장 거세진다. 싸움이 멎으면 먹먹해진다. */
  const play = () => {
    const calmly = phase === "menu" || phase === "result";
    const heat: Heat = calmly ? 0 : isBoss(world.stage) ? 3 : world.stage > 2 ? 2 : 1;
    music.mood(heat, world.stage / 30);
    music.muffle(phase === "pause" || phase === "choose" || (phase === "fight" && world.status === "dead"));
    music.tick();
  };
  const go = (next: Phase) => {
    phase = next;
    events.onPhase(next);
  };
  const aim = () => {
    if (settings.autoAim || !input.mouse.seen) return autoAim(world);
    const [x, y] = scene.toWorld(input.mouse.x, input.mouse.y);
    return Math.atan2(y - world.player.y, x - world.player.x);
  };
  const announce = () => {
    const boss = isBoss(world.stage);
    const { name } = FORMS[world.foe.form];
    events.onBanner(boss ? name : `STAGE ${world.stage}`, boss ? `STAGE ${world.stage} · ${world.arenaName}` : world.stage % 5 === 1 && world.stage > 1 ? world.arenaName : "");
    sound.intro(boss);
  };

  /** 엔진의 일을 화면과 소리, 시간의 멈칫거림으로 옮긴다. */
  const absorb = () => {
    const list = world.events;
    if (!list.length) return;
    scene.consume(list);
    sound.hear(list);
    if (!calm) {
      for (const e of list) {
        if (e.type === "hurt") freeze = Math.max(freeze, 0.07);
        else if (e.type === "shieldBreak" || e.type === "plate" || e.type === "crash") freeze = Math.max(freeze, 0.06);
        else if (e.type === "hit" && e.source === "special") freeze = Math.max(freeze, 0.05);
        else if (e.type === "crit" && (e.v ?? 0) > world.stats.damage * 3) freeze = Math.max(freeze, 0.03);
        else if (e.type === "win" || e.type === "dead") slow = 1.1;
      }
    }
    for (const e of list) if (e.type === "morph") events.onBanner(world.foe.phase === 2 ? "마지막 변신" : "변신", "");
    list.length = 0;
  };

  const settle = () => {
    if (world.status === "won" && world.since > 1.9 && phase === "fight") {
      const { facts, plans } = world.mind.report(world.weapon() ? SOURCE_NAME[world.weapon()!] : null);
      const offers = world.offers();
      input.clear();
      events.onChoice({ offers, facts, plans, stage: world.stage });
      go("choose");
    }
    if (world.status === "dead" && world.since > 1.3 && phase === "fight") finish();
  };
  function finish() {
    const saved = read();
    const { tally } = world;
    const dealt = Object.values(tally.dealt).reduce((a, b) => a + b, 0);
    const before = saved.best;
    const newBest = !practice && (!before || world.stage > before.stage || (world.stage === before.stage && dealt > before.dealt));
    if (!practice) {
      events.onSaved(
        write({
          fights: saved.fights + 1,
          falls: saved.falls + 1,
          kills: saved.kills + world.stage - 1,
          best: newBest ? { stage: world.stage, time: tally.time, dealt } : before,
          found: [...new Set([...saved.found, ...Object.keys(world.build), ...world.evolved])],
          memory: world.mind.remember(saved.fights + 1),
        }),
      );
    }
    input.clear();
    replayAt = recorder.length ? 0 : -1;
    events.onResult({ world, practice, newBest, before });
    go("result");
  }

  const loop = (now: number) => {
    if (disposed) return;
    frame = requestAnimationFrame(loop);
    const real = Math.min(0.1, (now - last) / 1000 || 0);
    last = now;
    play();
    if (phase === "pause" || phase === "choose") {
      // 멈춘 동안에도 흩날리던 불꽃은 가라앉는다.
      scene.draw(world, 0, phase === "choose" ? real : 0);
      return;
    }
    if (phase === "result") {
      if (replayAt < 0) return;
      replayAt += real * 30 * 0.6;
      if (replayAt >= recorder.length + 24) replayAt = 0;
      const at = Math.min(recorder.length - 1, Math.floor(replayAt));
      scene.replay(recorder.frame(at), recorder.bullets, world, real);
      return;
    }
    if (phase === "menu") {
      world.foe.spin += real * 0.8;
      world.foe.angle = Math.PI / 2 + Math.sin(now / 1400) * 0.5;
      world.foe.glow = 0.35 + 0.3 * Math.sin(now / 700);
      scene.draw(world, 0, real, true);
      return;
    }
    let elapsed = real;
    if (freeze > 0) {
      const eaten = Math.min(freeze, elapsed);
      freeze -= eaten;
      elapsed -= eaten;
    }
    if (slow > 0) {
      slow -= real;
      elapsed *= 0.35;
    }
    const steps = clock.advance(elapsed);
    for (let i = 0; i < steps; i++) {
      world.step(input.read(stick, { fire: settings.autoFire }, aim));
      if (world.status === "fight") recorder.take(world);
      absorb();
    }
    scene.draw(world, clock.alpha * DT, real);
    if ((hudWait -= real) <= 0) {
      hudWait = 0.05;
      events.onHud(world);
    }
    settle();
  };

  return {
    get world() {
      return world;
    },
    scene,
    apply(next: Settings, still: boolean) {
      settings = next;
      music.setVolume(next.music);
      calm = still;
      input.layout.flip = next.hand === "left";
      scene.feel = { shake: next.shake, numbers: next.numbers, calm: still };
    },
    resize(width: number, height: number, inset: number) {
      scene.inset = inset;
      scene.resize(width, height);
    },
    begin() {
      last = performance.now();
      frame = requestAnimationFrame(loop);
    },
    /** 시작 화면에는 지금까지 만난 가장 높은 모습을 세워 둔다. */
    menu(stage: number) {
      world = new World({ seed: 3, stage });
      scene.clear();
      go("menu");
    },
    /** 반드시 누르기 이벤트 안에서 부른다. 이때 소리 장치가 열린다. */
    start(options: { practice: boolean; stage?: number }) {
      synth.unlock();
      music.play();
      practice = options.practice;
      const saved = read();
      const seed = crypto.getRandomValues(new Uint32Array(1))[0];
      world = new World({ seed, stage: options.stage ?? 1, memory: practice ? null : saved.memory, style: practice ? "linear" : "adaptive" });
      // 연습에서 높은 스테이지를 고르면 그만큼의 능력을 미리 갖춘다.
      for (let s = 1; s < world.stage; s++) world.take(world.offers()[s % 3]);
      world.player.hp = world.stats.maxHp;
      input.clear();
      scene.clear();
      recorder.clear();
      clock.reset();
      freeze = slow = 0;
      go("fight");
      events.onHud(world);
      announce();
    },
    choose(offer: Offer) {
      world.take(offer);
      const rarity = offer.type === "evolution" ? 4 : Object.keys(RARITY).indexOf(UPGRADES.find((u) => u.id === offer.id)!.rarity);
      sound.card(rarity);
      world.advance();
      scene.effects.clear();
      recorder.clear();
      clock.reset();
      freeze = slow = 0;
      go("fight");
      events.onHud(world);
      announce();
    },
    pause(on: boolean) {
      if (on && phase === "fight") {
        input.clear();
        go("pause");
      } else if (!on && phase === "pause") {
        clock.reset();
        go("fight");
      }
    },
    quit() {
      if (phase === "pause") finish();
    },
    key(code: string, on: boolean) {
      if (phase !== "fight") return false;
      if (!on) {
        input.release(code);
        return false;
      }
      return input.press(code);
    },
    button: input.button,
    push: input.push,
    synth,
    dispose() {
      disposed = true;
      cancelAnimationFrame(frame);
      input.dispose();
      scene.dispose();
      recorder.clear();
      synth.dispose();
    },
  };
}
export type Session = ReturnType<typeof createSession>;
