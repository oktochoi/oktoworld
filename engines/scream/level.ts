/**
 * 마이크 입력을 게임의 위험 게이지로 바꾸는 셈. 소리 장치도 화면도 모른다.
 * 여기서 말하는 dB는 모두 dBFS, 곧 낼 수 있는 가장 큰 디지털 값에 견준 크기다. 실제 음압이 아니다.
 */
export const EPSILON = 1e-6;
export const SILENCE = -120;
/** 재는 단위. 오디오 스레드가 이만큼마다 한 번 숫자를 보낸다(초). 48kHz에서 512표본이다. */
export const HOP = 512;

export function rms(samples: ArrayLike<number>) {
  let sum = 0;
  for (let i = 0; i < samples.length; i++) sum += samples[i] * samples[i];
  return samples.length ? Math.sqrt(sum / samples.length) : 0;
}
export function peak(samples: ArrayLike<number>) {
  let most = 0;
  for (let i = 0; i < samples.length; i++) most = Math.max(most, Math.abs(samples[i]));
  return most;
}
export const toDb = (amplitude: number) => 20 * Math.log10(Math.max(amplitude, EPSILON));
export const fromDb = (db: number) => 10 ** (db / 20);

export interface Summary {
  mean: number;
  median: number;
  deviation: number;
  /** 아래에서 90%의 자리. */
  high: number;
  most: number;
  count: number;
}
export function percentile(sorted: ArrayLike<number>, p: number) {
  if (!sorted.length) return SILENCE;
  const at = (sorted.length - 1) * p;
  const low = Math.floor(at);
  return sorted[low] + (sorted[Math.min(sorted.length - 1, low + 1)] - sorted[low]) * (at - low);
}
export function summarize(values: readonly number[]): Summary {
  const sorted = [...values].sort((a, b) => a - b);
  const mean = values.reduce((s, v) => s + v, 0) / (values.length || 1);
  return {
    mean: values.length ? mean : SILENCE,
    median: percentile(sorted, 0.5),
    deviation: Math.sqrt(values.reduce((s, v) => s + (v - mean) ** 2, 0) / (values.length || 1)),
    high: percentile(sorted, 0.9),
    most: sorted.at(-1) ?? SILENCE,
    count: values.length,
  };
}

/** 사람과 방에 맞춘 값. 저장하는 것은 이 숫자뿐이다. */
export interface Profile {
  /** 가만히 있을 때의 크기. 90%가 이보다 작다. */
  floor: number;
  /** 편하게 말할 때의 크기. */
  voice: number;
  /** 스피커에서 낸 소리가 마이크로 돌아오는 비율(진폭). 이어폰이면 0에 가깝다. */
  leak: number;
  /** 1이 기본. 크면 작은 소리에도 반응한다. */
  sensitivity: number;
}
export const DEFAULT_PROFILE: Profile = { floor: -58, voice: -30, leak: 0, sensitivity: 1 };

export type RoomTrouble = "none" | "silent" | "loud" | "unsteady";
/** 주변 소음을 재고 난 뒤의 진단. */
export function roomTrouble(s: Summary): RoomTrouble {
  if (s.count < 20 || s.most < -95) return "silent";
  if (s.high > -28) return "loud";
  if (s.high - s.median > 14) return "unsteady";
  return "none";
}
export type VoiceTrouble = "none" | "quiet" | "clipped";
/** 말한 부분만 골라 가운데 값을 쓴다. 말 사이의 빈틈을 평균에 넣으면 실제보다 작게 나온다. */
export function readVoice(values: readonly number[], floor: number, top: number): { voice: number; trouble: VoiceTrouble; spoken: number } {
  const loud = values.filter((v) => v > floor + 6);
  const voice = loud.length ? percentile([...loud].sort((a, b) => a - b), 0.6) : floor + 12;
  if (loud.length < 24 || voice < floor + 9) return { voice: Math.max(voice, floor + 12), trouble: "quiet", spoken: loud.length };
  return { voice, trouble: top > 0.985 ? "clipped" : "none", spoken: loud.length };
}

/** 말할 때의 게이지. 편하게 말하면 괴물이 달려오는 구간의 문턱에 닿는다. */
const TALK = 62;
/** 말하는 크기보다 이만큼 크면 100이다. */
const SHOUT = 12;
/** 크기를 0~100으로. 문을 넘기 전에는 0이다. */
export function danger(db: number, p: Profile, floor = p.floor) {
  const open = floor + GATE;
  const span = Math.max(8, p.voice - open) / p.sensitivity;
  const x = (db - open) / span;
  if (x <= 0) return 0;
  // 속삭임은 귀에 들리는 것보다 조금 더 봐준다.
  if (x <= 1) return TALK * x ** 1.25;
  return Math.min(100, TALK + ((x - 1) * span * (100 - TALK)) / SHOUT);
}
/** 문은 이만큼 커야 열리고, SHUT만큼 작아져야 닫힌다. */
export const GATE = 5;
const SHUT = 2.5;
/** 게이지가 오르고 내리는 빠르기(초). */
export const ATTACK = 0.05;
export const RELEASE = 0.55;
/** 최근 이만큼의 조각에서 가운데 값을 쓴다. 딸깍 소리는 절반을 못 채워 사라진다. */
const WINDOW = 7;

/** 오디오 스레드가 보내는 한 조각의 숫자. */
export interface Hop {
  rms: number;
  peak: number;
  /** 이 조각의 길이(초). */
  seconds: number;
}
/**
 * 게이지. 조각이 올 때마다 push한다. 화면이 몇 번 그려지는지와 관계없이 같은 소리에는 같은 값이 나온다.
 */
export class Gauge {
  profile: Profile;
  /** 게임의 판정에 쓰는 0~100. */
  value = 0;
  /** 거르기 전의 크기. */
  db = SILENCE;
  peak = 0;
  /** 문이 열려 있는가. */
  open = false;
  /** 열린 뒤로 흐른 시간. */
  held = 0;
  /** 조용할 때마다 천천히 따라가는 바닥. */
  floor: number;
  /** 이 조각에서 스피커의 몫으로 뺀 크기. */
  spill = 0;
  private readonly recent = new Float64Array(WINDOW).fill(SILENCE);
  private readonly sorted = new Float64Array(WINDOW);
  private at = 0;
  private quiet: number[] = [];

  constructor(profile: Profile) {
    this.profile = profile;
    this.floor = profile.floor;
  }
  /** output은 같은 때 게임이 스피커로 낸 소리의 RMS다. */
  push(hop: Hop, output = 0) {
    const { profile } = this;
    this.peak = hop.peak;
    this.db = toDb(hop.rms);
    // 서로 다른 소리의 힘은 더해지므로 제곱에서 뺀다. 어림이 모자랄 때를 위해 넉넉히 1.5배를 뺀다.
    this.spill = profile.leak * output * 1.5;
    const mine = toDb(Math.sqrt(Math.max(0, hop.rms ** 2 - this.spill ** 2)));
    this.recent[this.at++ % WINDOW] = mine;
    this.sorted.set(this.recent);
    this.sorted.sort();
    const steady = this.sorted[WINDOW >> 1];

    this.open = steady > this.floor + (this.open ? SHUT : GATE);
    this.held = this.open ? this.held + hop.seconds : 0;
    const goal = this.open ? danger(steady, profile, this.floor) : 0;
    const tau = goal > this.value ? ATTACK : RELEASE;
    this.value += (goal - this.value) * (1 - Math.exp(-hop.seconds / tau));
    if (this.value < 0.05) this.value = 0;
    this.follow(mine, hop.seconds);
    return this.value;
  }
  /** 에어컨이 켜지는 것 같은 변화를 따라간다. 말소리를 바닥으로 배우지 않게 위로는 느리고 끝이 있다. */
  private follow(db: number, seconds: number) {
    this.quiet.push(db);
    if (this.quiet.length < Math.round(1.5 / seconds)) return;
    const low = percentile(this.quiet.sort((a, b) => a - b), 0.5);
    const span = this.quiet.length * seconds;
    this.quiet = [];
    const goal = Math.max(SILENCE, Math.min(this.profile.voice - 12, low + 1.5));
    const most = (goal > this.floor ? 0.5 : 2.5) * span;
    this.floor += Math.max(-most, Math.min(most, goal - this.floor));
  }
  reset() {
    this.value = this.held = 0;
    this.open = false;
    this.recent.fill(SILENCE);
    this.quiet = [];
  }
}
/** 스피커 시험. 아는 크기의 소리를 냈을 때 마이크가 얼마나 커졌는지로 돌아오는 비율을 구한다. */
export function measureLeak(before: number, during: number, played: number) {
  return played > 0 ? Math.min(2, Math.sqrt(Math.max(0, during ** 2 - before ** 2)) / played) : 0;
}
