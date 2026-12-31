/**
 * Web Audio로 짧은 음을 내는 작은 신시사이저. 음원 파일을 내려받지 않는다.
 * React에 의존하지 않으며, 브라우저 정책 때문에 첫 소리는 사용자가 누른 뒤에만 난다.
 */
export interface ToneOptions {
  /** 지금부터 몇 초 뒤에 낼지. */
  delay?: number;
  duration?: number;
  type?: OscillatorType;
  volume?: number;
  /** 음 높이를 여기까지 미끄러뜨린다. */
  slideTo?: number;
}

export interface NoiseOptions {
  delay?: number;
  duration?: number;
  volume?: number;
  /** 이 높이 근처의 소리만 남긴다. */
  frequency?: number;
  slideTo?: number;
  /** 클수록 좁은 폭만 남아 휘파람처럼 들린다. */
  sharpness?: number;
  /** -1은 왼쪽, 1은 오른쪽. */
  pan?: number;
  /** 소리가 커지는 데 걸리는 시간. */
  attack?: number;
}

export interface Drone {
  /** 몇 초에 걸쳐 크기와 높이를 바꾼다. */
  set(options: { volume: number; pitch?: number; seconds?: number }): void;
}

export function createSynth() {
  let context: AudioContext | null = null;
  let output: GainNode | null = null;
  /** 효과음만 지나는 길. 배경음악과 따로 줄일 수 있다. */
  let effects: GainNode | null = null;
  let effectLevel = 1;
  let noiseBuffer: AudioBuffer | null = null;
  let muted = false;
  /** 소리를 끈 채로 시작했다. 다시 켜는 누르기에서 바로 장치를 연다. */
  let wanted = false;
  let level = 1;

  const apply = () => {
    if (context && output) {
      output.gain.setTargetAtTime(muted ? 0 : level, context.currentTime, 0.02);
    }
  };

  const unlock = () => {
    wanted = true;
    if (muted || typeof AudioContext === "undefined") return;
    if (!context) {
      context = new AudioContext();
      output = context.createGain();
      output.gain.value = level;
      output.connect(context.destination);
      effects = context.createGain();
      effects.gain.value = effectLevel;
      effects.connect(output);
    }
    if (context.state === "suspended") void context.resume();
  };

  return {
    /** 전체 크기 0~1. */
    setVolume(value: number) {
      level = value;
      apply();
    },
    /** 효과음의 크기 0~1. */
    setEffects(value: number) {
      effectLevel = value;
      if (context && effects) effects.gain.setTargetAtTime(value, context.currentTime, 0.02);
    },
    setMuted(value: boolean) {
      muted = value;
      apply();
      if (!muted && wanted) unlock();
    },
    /** 누르기 이벤트 안에서 불러 소리를 켠다. */
    unlock,
    /** 배경음악처럼 따로 소리를 엮는 쪽에 장치를 빌려준다. 켜지기 전이나 꺼 둔 동안에는 없다. */
    channel() {
      return muted || !context || !output || context.state !== "running" ? null : { context, output };
    },
    tone(
      frequency: number,
      {
        delay = 0,
        duration = 0.35,
        type = "sine",
        volume = 0.14,
        slideTo,
      }: ToneOptions = {},
    ) {
      if (muted || !context || !effects) return;
      const start = context.currentTime + delay;
      const end = start + duration;
      const oscillator = context.createOscillator();
      const gain = context.createGain();

      oscillator.type = type;
      oscillator.frequency.setValueAtTime(frequency, start);
      if (slideTo) oscillator.frequency.exponentialRampToValueAtTime(slideTo, end);
      // 갑자기 켜고 끄면 '틱' 소리가 나므로 크기를 부드럽게 바꾼다.
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(volume, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, end);

      oscillator.connect(gain).connect(effects);
      oscillator.start(start);
      oscillator.stop(end);
    },
    /** 숨소리, 발소리, 바람처럼 음높이가 없는 소리. */
    noise({
      delay = 0,
      duration = 0.4,
      volume = 0.2,
      frequency = 800,
      slideTo,
      sharpness = 1,
      pan = 0,
      attack = 0.01,
    }: NoiseOptions = {}) {
      if (muted || !context || !effects) return;
      if (!noiseBuffer) {
        noiseBuffer = context.createBuffer(
          1,
          context.sampleRate * 2,
          context.sampleRate,
        );
        const samples = noiseBuffer.getChannelData(0);
        for (let i = 0; i < samples.length; i++) {
          samples[i] = Math.random() * 2 - 1;
        }
      }
      const start = context.currentTime + delay;
      const end = start + duration;
      const source = context.createBufferSource();
      source.buffer = noiseBuffer;
      source.loop = true;
      const filter = context.createBiquadFilter();
      // 같은 발소리와 충돌음이 되풀이돼도 기계처럼 들리지 않게 높이를 조금씩 흔든다.
      const vary = 0.95 + Math.random() * 0.1;
      filter.type = "bandpass";
      filter.Q.value = sharpness;
      filter.frequency.setValueAtTime(frequency * vary, start);
      if (slideTo) filter.frequency.exponentialRampToValueAtTime(slideTo * vary, end);
      const gain = context.createGain();
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(volume, start + attack);
      gain.gain.exponentialRampToValueAtTime(0.0001, end);
      const panner = context.createStereoPanner();
      panner.pan.value = pan;
      source.connect(filter).connect(gain).connect(panner).connect(effects);
      source.start(start, Math.random());
      source.stop(end);
    },
    /** 끊기지 않고 깔리는 낮은 소리. dispose할 때 함께 멈춘다. */
    drone(frequencies: number[]): Drone | null {
      if (!context || !effects) return null;
      const active = context;
      const gain = active.createGain();
      gain.gain.value = 0;
      const filter = active.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 320;
      filter.connect(gain).connect(effects);
      const oscillators = frequencies.map((frequency) => {
        const oscillator = active.createOscillator();
        oscillator.type = "sawtooth";
        oscillator.frequency.value = frequency;
        oscillator.connect(filter);
        oscillator.start();
        return oscillator;
      });
      return {
        set({ volume, pitch = 1, seconds = 1 }) {
          const now = active.currentTime;
          gain.gain.setTargetAtTime(volume, now, seconds / 3);
          oscillators.forEach((oscillator, index) =>
            oscillator.frequency.setTargetAtTime(
              frequencies[index] * pitch,
              now,
              seconds / 3,
            ),
          );
        },
      };
    },
    /** 페이지를 떠날 때 오디오 장치를 놓아준다. */
    dispose() {
      void context?.close();
      context = null;
      output = null;
      effects = null;
      noiseBuffer = null;
      wanted = false;
    },
  };
}

export type Synth = ReturnType<typeof createSynth>;
