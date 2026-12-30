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

export function createSynth() {
  let context: AudioContext | null = null;
  let muted = false;

  return {
    setMuted(value: boolean) {
      muted = value;
    },
    /** 누르기 이벤트 안에서 불러 소리를 켠다. */
    unlock() {
      if (muted || typeof AudioContext === "undefined") return;
      context ??= new AudioContext();
      if (context.state === "suspended") void context.resume();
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
      if (muted || !context) return;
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

      oscillator.connect(gain).connect(context.destination);
      oscillator.start(start);
      oscillator.stop(end);
    },
    /** 페이지를 떠날 때 오디오 장치를 놓아준다. */
    dispose() {
      void context?.close();
      context = null;
    },
  };
}

export type Synth = ReturnType<typeof createSynth>;
