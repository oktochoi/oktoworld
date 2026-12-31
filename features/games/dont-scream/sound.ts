import { hear, spread } from "@/engines/scream/hearing";
import type { Shut } from "@/engines/scream/nav";
import { renderRoom, renderTone, type ToneId } from "./tones";

export interface Levels {
  volume: number;
  effects: number;
  music: number;
  muted: boolean;
}
export interface PlayOptions {
  /** 자리. 없으면 귀 바로 옆에서 난다. */
  x?: number;
  y?: number;
  h?: number;
  volume?: number;
  rate?: number;
  delay?: number;
  /** 벽과 문의 영향을 셈할지. */
  plain?: boolean;
}
export interface Loop {
  set(volume: number, x?: number, y?: number, rate?: number): void;
  stop(): void;
}
const NOTE = (m: number) => 440 * 2 ** ((m - 69) / 12);

/**
 * 게임의 소리. 자리 있는 소리는 PannerNode로 방향을 주고, 벽 너머의 소리는 먹먹하게 하며 문 쪽에서 들리게 한다.
 * 마이크도 같은 장치에 물려 있어 음소거해도 장치를 끄지 않는다.
 */
export function createSound(small: boolean) {
  const context = new AudioContext({ latencyHint: "interactive" });
  const rate = context.sampleRate;
  const node = (value: number, to: AudioNode) => {
    const g = context.createGain();
    g.gain.value = value;
    g.connect(to);
    return g;
  };
  const master = context.createGain();
  // 갑자기 큰 소리가 나지 않게 마지막에 누른다.
  const limit = context.createDynamicsCompressor();
  limit.threshold.value = -15;
  limit.ratio.value = 14;
  limit.attack.value = 0.002;
  limit.release.value = 0.16;
  master.connect(limit).connect(context.destination);
  const [effects, music, bed] = [node(1, master), node(1, master), node(1, master)];
  const room = context.createConvolver();
  const [left, right] = renderRoom(rate, small ? 1.4 : 2.3);
  const impulse = context.createBuffer(2, left.length, rate);
  impulse.copyToChannel(left, 0);
  impulse.copyToChannel(right, 1);
  room.buffer = impulse;
  room.connect(node(0.55, effects));
  const echo = context.createConvolver();
  echo.buffer = impulse;
  echo.connect(node(0.9, music));

  const buffers = new Map<ToneId, AudioBuffer>();
  const buffer = (id: ToneId) => {
    let b = buffers.get(id);
    if (!b) {
      const data = renderTone(id, rate);
      b = context.createBuffer(1, data.length, rate);
      b.copyToChannel(data, 0);
      buffers.set(id, b);
    }
    return b;
  };
  const ear = { x: 0, y: 0, h: 1.3 };
  let shut: Shut = () => false;
  let closed = false;
  const live = new Set<AudioScheduledSourceNode>();

  /** 자리 있는 소리의 길. 먹먹함, 크기, 방향 순서다. */
  const path = (send: number) => {
    const low = context.createBiquadFilter();
    low.type = "lowpass";
    low.frequency.value = 18000;
    const gain = context.createGain();
    const pan = context.createPanner();
    pan.panningModel = small ? "equalpower" : "HRTF";
    pan.distanceModel = "inverse";
    pan.refDistance = 1.6;
    pan.rolloffFactor = 1;
    pan.maxDistance = 60;
    low.connect(gain).connect(pan).connect(effects);
    const wet = context.createGain();
    wet.gain.value = send;
    gain.connect(wet).connect(room);
    return { low, gain, pan, wet };
  };
  const aim = (p: ReturnType<typeof path>, x: number, y: number, h: number, volume: number, plain: boolean, smooth: number) => {
    let [tx, ty, muffle] = [x, y, 0];
    if (!plain) {
      // 괴물의 귀에 쓰는 것과 같은 셈을 사람의 귀에도 쓴다.
      const got = hear({ x, y, intensity: 200 }, ear.x, ear.y, shut);
      const lost = ((200 - got.level) * 60) / 100;
      muffle = Math.max(0, lost - spread(Math.hypot(x - ear.x, y - ear.y)));
      if (got.via) {
        // 문을 돌아온 소리는 그 문 쪽에서 들린다.
        const d = Math.hypot(got.via[0] - ear.x, got.via[1] - ear.y) || 1;
        const far = Math.hypot(x - ear.x, y - ear.y);
        [tx, ty] = [ear.x + ((got.via[0] - ear.x) / d) * far, ear.y + ((got.via[1] - ear.y) / d) * far];
      }
    }
    const now = context.currentTime;
    const put = (a: AudioParam, v: number) => (smooth ? a.setTargetAtTime(v, now, smooth) : a.setValueAtTime(v, now));
    put(p.low.frequency, Math.max(260, 18000 * 2 ** (-muffle / 4)));
    put(p.gain.gain, volume * 10 ** (-muffle / 26));
    put(p.pan.positionX, tx);
    put(p.pan.positionY, h);
    put(p.pan.positionZ, ty);
  };
  const release = (source: AudioScheduledSourceNode, nodes: AudioNode[]) => {
    live.add(source);
    source.onended = () => {
      live.delete(source);
      source.disconnect();
      nodes.forEach((n) => n.disconnect());
    };
  };

  let nextNote = 0;
  let bar = 0;
  let heart = 0;
  let drip = 2;
  let groan = 20;
  const pad = () => {
    // 두 마디마다 낮은 화음 하나. 사이사이 드문 종소리.
    const chord = [[38, 45, 53], [36, 43, 51], [34, 41, 50], [33, 45, 52]][bar % 4];
    const start = nextNote;
    chord.forEach((m, i) => {
      for (const cents of [-6, 5]) {
        const o = context.createOscillator();
        o.type = i ? "triangle" : "sawtooth";
        o.frequency.value = NOTE(m);
        o.detune.value = cents;
        const f = context.createBiquadFilter();
        f.type = "lowpass";
        f.frequency.value = 220 + i * 160;
        const g = context.createGain();
        g.gain.setValueAtTime(0, start);
        g.gain.linearRampToValueAtTime(i ? 0.03 : 0.05, start + 3.2);
        g.gain.linearRampToValueAtTime(0, start + 9.6);
        o.connect(f).connect(g).connect(music);
        g.connect(echo);
        o.start(start);
        o.stop(start + 9.7);
        release(o, [f, g]);
      }
    });
    const scale = [62, 65, 67, 69, 70, 74];
    for (let i = 0; i < 2 + (bar % 2); i++) {
      const at = start + 1 + Math.random() * 6;
      const o = context.createOscillator();
      o.frequency.value = NOTE(scale[Math.floor(Math.random() * scale.length)] + (Math.random() < 0.3 ? 12 : 0));
      const g = context.createGain();
      g.gain.setValueAtTime(0, at);
      g.gain.linearRampToValueAtTime(0.026, at + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, at + 2.6);
      o.connect(g).connect(echo);
      o.start(at);
      o.stop(at + 2.7);
      release(o, [g]);
    }
    bar++;
    nextNote += 8;
  };
  // 쫓길 때 들어오는 낮은 맥박. 늘 돌고 있고 크기만 바뀐다.
  const pulse = context.createGain();
  pulse.gain.value = 0;
  pulse.connect(music);
  const pulseOsc = [55, 58.3].map((f) => {
    const o = context.createOscillator();
    o.type = "sawtooth";
    o.frequency.value = f;
    const l = context.createBiquadFilter();
    l.type = "lowpass";
    l.frequency.value = 210;
    const beat = context.createGain();
    beat.gain.value = 0.5;
    const lfo = context.createOscillator();
    lfo.type = "square";
    lfo.frequency.value = 5.2;
    const depth = context.createGain();
    depth.gain.value = 0.45;
    lfo.connect(depth).connect(beat.gain);
    o.connect(l).connect(beat).connect(pulse);
    o.start();
    lfo.start();
    return [o, lfo] as const;
  });

  const api = {
    context,
    /** 스피커로 나가는 소리의 마지막 자리. 마이크 쪽에서 되돌아온 소리를 뺄 때 본다. */
    tap: limit as AudioNode,
    apply(l: Levels) {
      const now = context.currentTime;
      master.gain.setTargetAtTime(l.muted ? 0 : l.volume, now, 0.03);
      effects.gain.setTargetAtTime(l.effects, now, 0.03);
      bed.gain.setTargetAtTime(l.effects, now, 0.03);
      music.gain.setTargetAtTime(l.music * 1.5, now, 0.05);
    },
    /** 처음 나올 때 끊기지 않게 자주 쓰는 소리를 미리 만든다. */
    async warm() {
      for (const id of ["step1", "step2", "step3", "claw1", "claw2", "claw3", "breath", "hum", "fan", "creak", "shut", "take", "click", "heart", "petals", "croak", "shriek", "drip", "groan"] as const) {
        buffer(id);
        await new Promise((ok) => setTimeout(ok));
        if (closed) return;
      }
    },
    listener(x: number, y: number, h: number, yaw: number, pitch: number, closedDoor: Shut) {
      ear.x = x;
      ear.y = y;
      ear.h = h;
      shut = closedDoor;
      const l = context.listener;
      const [fx, fy, fz] = [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)];
      if (l.positionX) {
        const now = context.currentTime;
        for (const [a, v] of [[l.positionX, x], [l.positionY, h], [l.positionZ, y], [l.forwardX, fx], [l.forwardY, fy], [l.forwardZ, fz], [l.upX, 0], [l.upY, 1], [l.upZ, 0]] as const) a.setTargetAtTime(v, now, 0.015);
      } else {
        // 옛 파이어폭스와 사파리.
        l.setPosition(x, h, y);
        l.setOrientation(fx, fy, fz, 0, 1, 0);
      }
    },
    play(id: ToneId, { x, y, h = 0.9, volume = 0.5, rate: speed = 1, delay = 0, plain = false }: PlayOptions = {}) {
      if (closed) return;
      const source = context.createBufferSource();
      source.buffer = buffer(id);
      source.playbackRate.value = speed;
      if (x === undefined || y === undefined) {
        const g = node(volume, effects);
        source.connect(g);
        release(source, [g]);
      } else {
        const p = path(0.3);
        aim(p, x, y, h, volume, plain, 0);
        source.connect(p.low);
        release(source, [p.low, p.gain, p.pan, p.wet]);
      }
      source.start(context.currentTime + delay);
    },
    loop(id: ToneId, placed: boolean): Loop {
      const source = context.createBufferSource();
      source.buffer = buffer(id);
      source.loop = true;
      const p = placed ? path(0.22) : null;
      const g = p ? null : node(0, bed);
      if (p) p.gain.gain.value = 0;
      source.connect(p ? p.low : g!);
      release(source, p ? [p.low, p.gain, p.pan, p.wet] : [g!]);
      source.start(0, Math.random() * source.buffer.duration);
      return {
        set(volume, x = 0, y = 0, speed = 1) {
          source.playbackRate.setTargetAtTime(speed, context.currentTime, 0.1);
          if (p) aim(p, x, y, 0.9, volume, false, 0.08);
          else g!.gain.setTargetAtTime(volume, context.currentTime, 0.15);
        },
        stop() {
          const now = context.currentTime;
          (p ? p.gain : g!).gain.setTargetAtTime(0, now, 0.06);
          source.stop(now + 0.4);
        },
      };
    },
    /** 프레임마다. tension은 0~1. */
    ambient(dt: number, tension: number, chase: boolean, quiet: boolean) {
      if (context.state !== "running" || closed) return;
      if (nextNote < context.currentTime + 1) {
        nextNote = Math.max(nextNote, context.currentTime + 0.05);
        pad();
      }
      pulse.gain.setTargetAtTime(chase ? 0.34 : 0, context.currentTime, chase ? 0.25 : 1.2);
      if (quiet) return;
      if ((heart -= dt) < 0 && tension > 0.22) {
        heart = 1.15 - tension * 0.62;
        api.play("heart", { volume: Math.min(0.75, tension * 0.85) });
      }
      const around = (d: number) => {
        const a = Math.random() * Math.PI * 2;
        return { x: ear.x + Math.sin(a) * d, y: ear.y - Math.cos(a) * d, h: 1.8, plain: true };
      };
      if ((drip -= dt) < 0) {
        drip = 1.5 + Math.random() * 6;
        api.play("drip", { ...around(4 + Math.random() * 8), volume: 0.22, rate: 0.8 + Math.random() * 0.5 });
      }
      if ((groan -= dt) < 0) {
        groan = 22 + Math.random() * 30;
        api.play("groan", { ...around(12), volume: 0.7, rate: 0.7 + Math.random() * 0.5 });
      }
    },
    resume: () => (context.state === "suspended" ? context.resume() : Promise.resolve()),
    pause: () => (context.state === "running" ? context.suspend() : Promise.resolve()),
    async close() {
      if (closed) return;
      closed = true;
      pulseOsc.flat().forEach((o) => o.stop());
      live.forEach((s) => {
        try {
          s.stop();
        } catch {
          // 아직 시작하지 않은 소리.
        }
      });
      buffers.clear();
      await context.close().catch(() => undefined);
    },
  };
  return api;
}
export type Sound = ReturnType<typeof createSound>;
