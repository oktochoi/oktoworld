import type { Heat, Note, Song } from "./songs.ts";
import type { Synth } from "./synth.ts";

/** 이만큼 앞의 음까지 미리 걸어 둔다. 화면이 잠깐 버벅여도 박자는 밀리지 않는다. */
const AHEAD = 0.25;
/** 효과음이 묻히지 않는 크기. */
const LOUD = 0.6;
const hz = (pitch: number) => 440 * 2 ** ((pitch - 69) / 12);

/** 악기와 울림. 소리 장치 하나에 하나씩 만든다. */
export function createBand(context: BaseAudioContext, output: AudioNode) {
  const gain = (value: number, to: AudioNode) => {
    const node = context.createGain();
    node.gain.value = value;
    node.connect(to);
    return node;
  };
  const filter = (type: BiquadFilterType, frequency: number, to: AudioNode, q = 0.7) => {
    const node = context.createBiquadFilter();
    node.type = type;
    // 표본마다 계수를 다시 구하지 않게 한다. 휴대폰에서 가장 크게 드는 셈이다.
    node.frequency.automationRate = node.Q.automationRate = "k-rate";
    node.frequency.value = frequency;
    node.Q.value = q;
    node.connect(to);
    return node;
  };
  const press = context.createDynamicsCompressor();
  press.threshold.value = -20;
  press.ratio.value = 4;
  press.connect(output);
  const volume = gain(0, press);
  /** 멈추면 문 밖에서 들리듯 먹먹해진다. */
  const door = filter("lowpass", 16000, volume);
  /** 북이 울릴 때마다 살짝 비켜 주는 길. */
  const pump = gain(1, door);
  const echo = context.createDelay(1);
  echo.delayTime.value = 0.33;
  const back = gain(0.34, echo);
  const dark = filter("lowpass", 2600, back);
  echo.connect(dark);
  dark.connect(gain(0.5, pump));
  const wet = gain(0.4, echo);
  // 낮은 줄을 일그러뜨리는 곡선
  const bend = context.createWaveShaper();
  bend.curve = Float32Array.from({ length: 257 }, (_, i) => Math.tanh(((i - 128) / 128) * 5));
  const amp = filter("lowpass", 3000, gain(0.17, pump));
  bend.connect(filter("highpass", 70, amp));

  const hiss = context.createBuffer(1, context.sampleRate, context.sampleRate);
  const data = hiss.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

  // 음마다 거르개를 만들지 않고 같은 것을 함께 쓴다.
  const tick = filter("highpass", 7800, door);
  const click = filter("highpass", 3000, door);
  const clap = filter("bandpass", 2100, door);
  const haze = filter("lowpass", 1150, pump);
  const reed = filter("lowpass", 2800, pump);
  reed.connect(wet);

  /** 커졌다가 사그라지는 크기. */
  const shape = (at: number, attack: number, length: number, power: number, to: AudioNode) => {
    const node = context.createGain();
    node.gain.setValueAtTime(0.0001, at);
    node.gain.linearRampToValueAtTime(power, at + attack);
    node.gain.setTargetAtTime(0.0001, at + Math.max(attack, length * 0.55), length * 0.2);
    node.connect(to);
    return node;
  };
  const wave = (type: OscillatorType, frequency: number, at: number, end: number, to: AudioNode, detune = 0) => {
    const node = context.createOscillator();
    node.type = type;
    node.frequency.setValueAtTime(frequency, at);
    node.detune.value = detune;
    node.connect(to);
    node.start(at);
    node.stop(end);
    return node;
  };
  const rustle = (at: number, length: number, power: number, to: AudioNode) => {
    const node = context.createBufferSource();
    node.buffer = hiss;
    node.connect(shape(at, 0.001, length, power, to));
    node.start(at, Math.random() * 0.6, length * 1.6);
  };

  return {
    /** 한 음. seconds는 길이다. */
    play({ voice, pitch, power }: Note, at: number, seconds: number) {
      const f = hz(pitch);
      switch (voice) {
        case "kick": {
          const body = wave("sine", 150, at, at + 0.32, shape(at, 0.002, 0.22, 0.5 * power, door));
          body.frequency.exponentialRampToValueAtTime(46, at + 0.09);
          rustle(at, 0.012, 0.3 * power, click);
          pump.gain.setTargetAtTime(0.5, at, 0.006);
          pump.gain.setTargetAtTime(1, at + 0.07, 0.07);
          break;
        }
        case "snare":
          rustle(at, 0.15, 0.42 * power, clap);
          wave("triangle", 210, at, at + 0.2, shape(at, 0.002, 0.09, 0.26 * power, door)).frequency.exponentialRampToValueAtTime(150, at + 0.08);
          break;
        case "hat":
          rustle(at, 0.035, 0.2 * power, tick);
          break;
        case "open":
          rustle(at, 0.16, 0.16 * power, tick);
          break;
        case "bass": {
          const end = at + seconds * 1.35;
          const tone = filter("lowpass", 180, shape(at, 0.006, seconds, 0.2 * power, pump), 5);
          tone.frequency.setValueAtTime(380 + 900 * power, at);
          tone.frequency.setTargetAtTime(240, at + 0.01, seconds * 0.35);
          wave("sawtooth", f, at, end, tone);
          break;
        }
        case "riff": {
          const end = at + seconds * 1.25;
          const one = shape(at, 0.004, seconds * 0.8, 0.3 * power, bend);
          wave("sawtooth", f, at, end, one, -6);
          wave("sawtooth", f * 1.4983, at, end, one, 6);
          break;
        }
        case "pluck": {
          const one = shape(at, 0.003, Math.min(seconds, 0.2), 0.15 * power, pump);
          one.connect(wet);
          const tone = filter("lowpass", 3200, one, 2);
          tone.frequency.setTargetAtTime(700, at, 0.07);
          wave("square", f, at, at + 0.3, tone);
          break;
        }
        case "pad": {
          const one = shape(at, seconds * 0.25, seconds, 0.06 * power, haze);
          for (const detune of [-9, 9]) wave("sawtooth", f, at, at + seconds * 1.35, one, detune);
          break;
        }
        case "lead": {
          const one = shape(at, 0.012, seconds, 0.12 * power, reed);
          for (const detune of [-7, 7]) wave("sawtooth", f, at, at + seconds * 1.35, one, detune);
          break;
        }
      }
    },
    /** 박자에 맞춘 메아리의 사이(초). */
    space(seconds: number) {
      echo.delayTime.setTargetAtTime(Math.min(0.9, seconds), context.currentTime, 0.1);
    },
    set(level: number, muffled: boolean, seconds = 0.12) {
      volume.gain.setTargetAtTime(level * LOUD * (muffled ? 0.55 : 1), context.currentTime, seconds);
      door.frequency.setTargetAtTime(muffled ? 480 : 16000, context.currentTime, seconds);
    },
    dispose: () => press.disconnect(),
  };
}

/** 판의 흐름에 맞춰 끝없이 이어지는 배경음악. 그리는 틀마다 tick을 부른다. */
export function createMusic(synth: Synth, song: Song) {
  let band: ReturnType<typeof createBand> | null = null;
  let home: AudioContext | null = null;
  let on = false;
  let level = 0.6;
  let heat: Heat = 0;
  let pace = 0;
  let muffled = false;
  let at = 0;
  let step = 16;
  let beat = 0.12;
  let notes: Note[] = [];
  const apply = () => band?.set(on ? level : 0, muffled);
  return {
    play() {
      on = true;
      apply();
    },
    /** 0~1. */
    setVolume(value: number) {
      level = value;
      apply();
    },
    /** 다음 마디부터 바뀐다. */
    mood(next: Heat, speed = 0) {
      heat = next;
      pace = Math.max(0, Math.min(1, speed));
    },
    muffle(value: boolean) {
      if (value === muffled) return;
      muffled = value;
      apply();
    },
    tick() {
      if (!on || level === 0) return;
      const channel = synth.channel();
      if (!channel) return;
      const { context, output } = channel;
      if (home !== context) {
        band?.dispose();
        band = createBand(context, output);
        home = context;
        apply();
      }
      const now = context.currentTime;
      // 소리를 껐다 켜거나 다른 창에 다녀오면 밀린 음을 쏟아 내지 않고 새 마디부터 잇는다.
      if (at < now - 0.05) {
        at = now + 0.06;
        step = 16;
      }
      while (at < now + AHEAD) {
        if (step >= 16) {
          step = 0;
          beat = 15 / song.bpm(heat, pace);
          notes = song.bar(heat);
          band!.space(beat * 3);
        }
        for (const note of notes) if (note.step === step) band!.play(note, at, note.length * beat);
        at += beat;
        step++;
      }
    },
  };
}
export type Music = ReturnType<typeof createMusic>;
