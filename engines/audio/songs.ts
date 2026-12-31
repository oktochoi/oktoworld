type Random = () => number;
type Rows = readonly (readonly number[])[];

/** 0은 차림표의 잔잔함, 1은 시작, 2는 무르익음, 3은 보스. */
export type Heat = 0 | 1 | 2 | 3;
export type Voice = "kick" | "snare" | "hat" | "open" | "bass" | "pluck" | "pad" | "lead" | "riff";
export interface Note {
  /** 한 마디를 16으로 나눈 자리와 길이. */
  step: number;
  length: number;
  voice: Voice;
  /** 음의 높이(MIDI). 북에는 쓰지 않는다. */
  pitch: number;
  /** 0~1. */
  power: number;
}
export interface Song {
  /** pace는 0~1. 판이 어려워질수록 빨라진다. */
  bpm(heat: Heat, pace: number): number;
  /** 다음 한 마디를 짓는다. 부를 때마다 앞으로 나아간다. */
  bar(heat: Heat): Note[];
}

const MINOR = [0, 2, 3, 5, 7, 8, 10];
/** 조의 몇 번째 음을 높이로. 한 바퀴를 넘으면 옥타브가 오른다. */
const pitch = (key: number, degree: number) => key + MINOR[((degree % 7) + 7) % 7] + 12 * Math.floor(degree / 7);
const pick = <T>(random: Random, list: readonly T[]) => list[Math.floor(random() * list.length)];
/** 방금 쓴 것은 이어서 다시 고르지 않는다. */
const other = <T>(random: Random, list: readonly T[], before: T | null) => pick(random, list.filter((one) => one !== before));

/** 두 마디짜리 짧은 가락. 화음의 음에서 시작해 이웃한 음으로 걷는다. */
function motif(random: Random, rhythm: readonly number[]) {
  let at = pick(random, [0, 2, 4]);
  return rhythm.map((step, i) => {
    if (i) at += pick(random, [-2, -1, -1, 1, 1, 2]);
    at = Math.max(-2, Math.min(7, at));
    return { step, degree: at, length: Math.min(8, (rhythm[i + 1] ?? 32) - step) };
  });
}
type Motif = ReturnType<typeof motif>;

/** 여덟 마디마다 화음과 가락, 베이스를 새로 고르는 틀. */
function phrases<T>(make: (before: T | null) => T) {
  let bar = -1;
  let now: T | null = null;
  return () => {
    bar++;
    if (bar % 8 === 0) now = make(now);
    return { bar, in8: bar % 8, phrase: Math.floor(bar / 8), part: now! };
  };
}

/** LASER ESCAPE. 낮게 깔린 잠입 음악에서 보스의 질주로. */
export function stealth(random: Random): Song {
  const KEY = 57;
  const CHORDS: Rows = [[0, 5, 2, 6], [0, 5, 3, 4], [0, 2, 6, 5], [0, 6, 5, 4], [0, 3, 5, 4]];
  const BASS: Rows = [[0, 3, 6, 8, 11, 14], [0, 2, 3, 6, 8, 10, 11, 14], [0, 4, 7, 8, 12, 15], [0, 3, 4, 7, 10, 12]];
  const ARPS: Rows = [[0, 2, 4, 7, 4, 2], [0, 4, 2, 7, 9, 4], [7, 4, 2, 0, 2, 4], [0, 4, 7, 4, 9, 7]];
  const RHYTHM: Rows = [[0, 6, 12, 16, 22, 28], [2, 4, 10, 16, 20, 26], [0, 3, 6, 14, 19, 22, 28], [4, 8, 14, 20, 24]];
  interface Part { chords: readonly number[]; bass: readonly number[]; arp: readonly number[]; tune: Motif; gap: 2 | 3 }
  const next = phrases<Part>((b) => ({
    chords: other(random, CHORDS, b?.chords ?? null),
    bass: other(random, BASS, b?.bass ?? null),
    arp: other(random, ARPS, b?.arp ?? null),
    tune: motif(random, pick(random, RHYTHM)),
    gap: random() < 0.5 ? 2 : 3,
  }));
  return {
    bpm: (heat, pace) => (heat === 0 ? 96 : heat === 3 ? 126 + pace * 14 : 108 + pace * 18),
    bar(heat) {
      const { in8, phrase, part } = next();
      const root = part.chords[in8 % 4];
      const out: Note[] = [];
      const add = (voice: Voice, step: number, length: number, note: number, power: number) => out.push({ voice, step, length, pitch: note, power });
      for (const d of [0, 2, 4]) add("pad", 0, 16, pitch(KEY, root + d), heat === 0 ? 0.8 : 0.55);
      add("pad", 0, 16, pitch(KEY - 12, root), 0.6);
      const every = heat === 0 ? 4 : part.gap === 3 && heat < 3 ? 3 : 2;
      for (let s = 0, i = 0; s < 16; s += every, i++) add("pluck", s, every, pitch(KEY + (heat === 3 ? 12 : 0), root + part.arp[i % part.arp.length]), (s % 8 === 0 ? 0.8 : 0.5) * (heat === 0 ? 0.7 : 1));
      if (heat === 0) return out;
      const last = in8 === 7;
      const run = heat === 3 ? Array.from({ length: 16 }, (_, i) => i) : part.bass;
      for (const s of run) add("bass", s, heat === 3 ? 1 : 2, pitch(KEY - 24, root) + (s === 14 || (heat === 3 && s % 4 === 2) ? 12 : 0), s % 4 === 0 ? 1 : 0.7);
      for (const s of heat === 1 ? [0, 8] : [0, 4, 8, 12]) add("kick", s, 1, 0, heat === 1 ? 0.75 : 1);
      for (let s = 2; s < 16; s += heat === 1 ? 4 : 2) add(s % 8 === 6 && heat > 1 ? "open" : "hat", s, 1, 0, s % 4 === 2 ? 0.8 : 0.45);
      if (heat > 1) for (const s of [4, 12]) add("snare", s, 1, 0, 0.8);
      if (last) for (const s of heat === 1 ? [14] : [10, 13, 14, 15]) add("snare", s, 1, 0, 0.3 + s * 0.025);
      // 가락은 한 도막 걸러 나와 듣는 사람을 쉬게 한다.
      if (heat === 3 || (heat === 2 && phrase % 2 === 1)) {
        for (const n of part.tune) if (Math.floor(n.step / 16) === in8 % 2) add("lead", n.step % 16, n.length, pitch(KEY + 12, root + n.degree), 0.75);
      }
      return out;
    },
  };
}

/** NEMESIS. 일그러진 낮은 줄과 부서진 북. 싸움이 깊어질수록 북이 촘촘해진다. */
export function duel(random: Random): Song {
  const KEY = 52;
  const CHORDS: Rows = [[0, 0, 5, 6], [0, 5, 3, 4], [0, 0, 1, 6], [0, 6, 5, 6], [0, 3, 5, 1]];
  const RIFFS: Rows = [[0, 3, 6, 10, 12], [0, 2, 6, 8, 11, 14], [0, 3, 4, 8, 11, 12, 14], [0, 6, 7, 10, 12, 15]];
  const KICKS: Rows = [[0, 6, 10], [0, 3, 10], [0, 7, 10, 14], [0, 2, 10, 11]];
  const RHYTHM: Rows = [[0, 4, 6, 12, 16, 20, 22, 26], [0, 3, 6, 8, 14, 16, 22, 28], [2, 6, 8, 12, 18, 22, 24, 30], [0, 8, 11, 14, 16, 24, 27]];
  interface Part { chords: readonly number[]; riff: readonly number[]; kick: readonly number[]; tune: Motif; up: number }
  const next = phrases<Part>((b) => ({
    chords: other(random, CHORDS, b?.chords ?? null),
    riff: other(random, RIFFS, b?.riff ?? null),
    kick: other(random, KICKS, b?.kick ?? null),
    tune: motif(random, pick(random, RHYTHM)),
    up: pick(random, [2, 4, 7]),
  }));
  return {
    bpm: (heat, pace) => (heat === 0 ? 100 : heat === 3 ? 148 + pace * 14 : 134 + pace * 14),
    bar(heat) {
      const { in8, phrase, part } = next();
      const root = part.chords[in8 % 4];
      const out: Note[] = [];
      const add = (voice: Voice, step: number, length: number, note: number, power: number) => out.push({ voice, step, length, pitch: note, power });
      for (const d of [0, 2, 4]) add("pad", 0, 16, pitch(KEY + 12, root + d), heat === 0 ? 0.75 : 0.4);
      if (heat === 0) {
        for (const s of [0, 3, 8, 11]) add("bass", s, 2, pitch(KEY - 12, root), s % 8 ? 0.45 : 0.8);
        for (const [i, s] of [4, 10, 14].entries()) add("pluck", s, 2, pitch(KEY + 12, root + [4, 2, part.up][i]), 0.5);
        return out;
      }
      const chug = heat === 1 ? part.riff : Array.from({ length: 16 }, (_, i) => i).filter((s) => part.riff.includes(s) || s % 2 === 0);
      for (const s of chug) add("riff", s, part.riff.includes(s) ? 2 : 1, pitch(KEY - 12, root), part.riff.includes(s) ? 1 : 0.5);
      for (let s = 0; s < 16; s += 2) add("bass", s, 2, pitch(KEY - 24, root) + (s === 14 ? 12 : 0), s % 4 === 0 ? 0.9 : 0.6);
      for (const s of heat === 3 ? [...new Set([...part.kick, 0, 8])] : part.kick) add("kick", s, 1, 0, s === 0 ? 1 : 0.85);
      for (const s of [4, 12]) add("snare", s, 1, 0, 1);
      if (heat > 1) for (const s of [7, 9]) add("snare", s, 1, 0, 0.22);
      for (let s = 0; s < 16; s += heat === 1 ? 2 : 1) add(s === 14 ? "open" : "hat", s, 1, 0, s % 4 === 2 ? 0.8 : s % 2 ? 0.25 : 0.5);
      if (in8 === 7) for (const s of [8, 10, 11, 13, 14, 15]) add("snare", s, 1, 0, 0.35 + s * 0.03);
      if (heat > 1) for (let s = 0; s < 16; s += 2) add("pluck", s, 2, pitch(KEY + 12, root + [0, 4, part.up, 4][(s / 2) % 4]), s % 8 ? 0.4 : 0.65);
      if (heat === 3 || phrase % 2 === 1) {
        for (const n of part.tune) if (Math.floor(n.step / 16) === in8 % 2) add("lead", n.step % 16, n.length, pitch(KEY + 24, root + n.degree), 0.7);
      }
      return out;
    },
  };
}

const MAJOR = [0, 2, 4, 5, 7, 9, 11];
/** AIRPORT SECURITY. 대합실에 흐르는 가벼운 라운지. 줄이 길어지면 박자가 조금씩 빨라진다. */
export function lounge(random: Random): Song {
  const KEY = 60;
  const tone = (key: number, degree: number) => key + MAJOR[((degree % 7) + 7) % 7] + 12 * Math.floor(degree / 7);
  const CHORDS: Rows = [[0, 5, 1, 4], [0, 2, 3, 4], [3, 2, 1, 4], [0, 3, 1, 4], [5, 1, 4, 0]];
  // 엇박에 얹는 화음. 앞으로 살짝 당겨져 흔들린다.
  const COMPS: Rows = [[0, 6, 10], [3, 6, 12], [2, 6, 11, 14], [0, 3, 10]];
  const RHYTHM: Rows = [[0, 3, 6, 12, 18, 22], [2, 6, 10, 16, 19, 24], [4, 6, 11, 16, 22, 26], [0, 6, 14, 20, 24]];
  interface Part { chords: readonly number[]; comp: readonly number[]; tune: Motif; walk: boolean }
  const next = phrases<Part>((b) => ({
    chords: other(random, CHORDS, b?.chords ?? null),
    comp: other(random, COMPS, b?.comp ?? null),
    tune: motif(random, pick(random, RHYTHM)),
    walk: random() < 0.5,
  }));
  return {
    bpm: (heat, pace) => (heat === 0 ? 92 : 104 + pace * 16 + (heat === 3 ? 8 : 0)),
    bar(heat) {
      const { in8, phrase, part } = next();
      const root = part.chords[in8 % 4];
      const out: Note[] = [];
      const add = (voice: Voice, step: number, length: number, note: number, power: number) => out.push({ voice, step, length, pitch: note, power });
      for (const d of [0, 2, 4, 6]) add("pad", 0, 16, tone(KEY, root + d), heat === 0 ? 0.6 : 0.4);
      // 낮은 줄은 으뜸음과 다섯째 음을 오간다
      const bass: [number, number][] = part.walk && heat > 1 ? [[0, 0], [4, 2], [8, 4], [12, 5]] : [[0, 0], [6, 4], [8, 4], [14, 0]];
      for (const [s, d] of bass) add("bass", s, s % 8 === 0 ? 4 : 2, tone(KEY - 24, root + d), s % 8 === 0 ? 0.62 : 0.4);
      for (const s of part.comp) for (const d of [2, 4, 6]) add("pluck", s, 2, tone(KEY + 12, root + d), 0.34);
      if (heat === 0) return out;
      for (const s of [0, 8]) add("kick", s, 1, 0, 0.42);
      for (let s = 0; s < 16; s += 2) add("hat", s, 1, 0, s % 4 === 2 ? 0.5 : 0.24);
      for (const s of heat > 1 ? [3, 6, 10, 12] : [4, 12]) add("snare", s, 1, 0, 0.16);
      if (in8 === 7) for (const s of [13, 14, 15]) add("snare", s, 1, 0, 0.2);
      if (phrase % 2 === 1 || heat === 3) for (const n of part.tune) if (Math.floor(n.step / 16) === in8 % 2) add("lead", n.step % 16, n.length, tone(KEY + 12, root + n.degree), 0.34);
      return out;
    },
  };
}

/** TIME THIEF. 시곗바늘처럼 또박거리는 줄과 발끝으로 걷는 베이스. 들키면 북이 붙는다. */
export function caper(random: Random): Song {
  const KEY = 50;
  const CHORDS: Rows = [[0, 3, 4, 0], [0, 5, 3, 4], [0, 0, 3, 4], [0, 2, 5, 4], [0, 6, 5, 4]];
  const WALK: Rows = [[0, 2, 4, 6], [0, 4, 7, 4], [0, 1, 2, 4], [7, 6, 4, 2], [0, 2, 4, 3]];
  const TICK: Rows = [[7, 9, 11, 9], [11, 9, 7, 9], [7, 11, 14, 11], [9, 7, 11, 7]];
  const RHYTHM: Rows = [[0, 3, 6, 12, 18, 22], [2, 6, 8, 16, 19, 22, 28], [0, 6, 11, 16, 22, 27], [4, 7, 10, 20, 23, 26]];
  interface Part { chords: readonly number[]; walk: readonly number[]; tick: readonly number[]; tune: Motif }
  const next = phrases<Part>((b) => ({
    chords: other(random, CHORDS, b?.chords ?? null),
    walk: other(random, WALK, b?.walk ?? null),
    tick: other(random, TICK, b?.tick ?? null),
    tune: motif(random, pick(random, RHYTHM)),
  }));
  return {
    bpm: (heat, pace) => (heat === 0 ? 84 : heat === 3 ? 124 + pace * 12 : 98 + pace * 12),
    bar(heat) {
      const { in8, phrase, part } = next();
      const root = part.chords[in8 % 4];
      const out: Note[] = [];
      const add = (voice: Voice, step: number, length: number, note: number, power: number) => out.push({ voice, step, length, pitch: note, power });
      for (const d of [0, 2, 4]) add("pad", 0, 16, pitch(KEY + 12, root + d), heat === 0 ? 0.7 : 0.42);
      // 초침. 센박과 여린박의 높이가 달라 똑딱으로 들린다.
      for (let s = 0; s < 16; s += 4) add("pluck", s, 2, pitch(KEY + 12, root + part.tick[s / 4]), s % 8 ? 0.42 : 0.62);
      for (let s = 2; s < 16; s += 4) add("hat", s, 1, 0, heat === 0 ? 0.25 : 0.45);
      for (let i = 0; i < 4; i++) add("bass", i * 4, 3, pitch(KEY - 12, root + part.walk[i]), i ? 0.6 : 0.85);
      if (heat === 0) return out;
      if (heat > 1) for (const s of [7, 15]) add("bass", s, 1, pitch(KEY - 12, root), 0.45);
      for (const s of heat === 1 ? [0, 10] : [0, 6, 8, 14]) add("kick", s, 1, 0, heat === 1 ? 0.6 : 0.95);
      for (const s of heat === 1 ? [12] : [4, 12]) add("snare", s, 1, 0, heat === 1 ? 0.32 : 0.75);
      if (heat > 1) for (let s = 0; s < 16; s++) if (s % 4 !== 2) add("hat", s, 1, 0, s % 2 ? 0.2 : 0.4);
      if (in8 === 7) for (const s of [13, 14, 15]) add("snare", s, 1, 0, 0.25 + (s - 12) * 0.08);
      if (heat === 3) for (const s of [0, 3, 6, 10, 12]) add("riff", s, 2, pitch(KEY - 12, root), 0.6);
      if (heat === 3 || phrase % 2 === 1) for (const n of part.tune) if (Math.floor(n.step / 16) === in8 % 2) add("lead", n.step % 16, n.length, pitch(KEY + 24, root + n.degree), heat === 1 ? 0.42 : 0.6);
      return out;
    },
  };
}

/** ECHO. 방금 지나간 가락이 한 겹씩 뒤따라온다. 분신이 늘수록 겹이 두꺼워진다. */
export function afterimage(random: Random): Song {
  const KEY = 57;
  const CHORDS: Rows = [[0, 5, 2, 6], [0, 2, 5, 6], [5, 6, 0, 2], [0, 4, 5, 2], [3, 5, 0, 6]];
  const RHYTHM: Rows = [[0, 3, 6, 10, 16, 19, 22, 28], [0, 4, 6, 12, 16, 22, 26], [2, 6, 8, 14, 18, 22, 24], [0, 6, 8, 11, 16, 20, 27]];
  const BASS: Rows = [[0, 6, 8, 14], [0, 3, 8, 11], [0, 7, 10, 14], [0, 4, 6, 12]];
  interface Part { chords: readonly number[]; bass: readonly number[]; tune: Motif }
  let past: Motif | null = null;
  const next = phrases<Part>((b) => {
    past = b?.tune ?? null;
    return { chords: other(random, CHORDS, b?.chords ?? null), bass: other(random, BASS, b?.bass ?? null), tune: motif(random, pick(random, RHYTHM)) };
  });
  return {
    bpm: (heat, pace) => (heat === 0 ? 92 : heat === 3 ? 122 + pace * 14 : 110 + pace * 12),
    bar(heat) {
      const { in8, part } = next();
      const root = part.chords[in8 % 4];
      const out: Note[] = [];
      const add = (voice: Voice, step: number, length: number, note: number, power: number) => out.push({ voice, step, length, pitch: note, power });
      const sing = (voice: Voice, tune: Motif, up: number, power: number) => {
        for (const n of tune) if (Math.floor(n.step / 16) === in8 % 2) add(voice, n.step % 16, n.length, pitch(KEY + up, root + n.degree), power);
      };
      for (const d of [0, 2, 4]) add("pad", 0, 16, pitch(KEY, root + d), heat === 0 ? 0.75 : 0.45);
      sing("pluck", part.tune, 12, heat === 0 ? 0.5 : 0.72);
      if (heat === 0) return out;
      for (const s of part.bass) add("bass", s, 2, pitch(KEY - 24, root), s ? 0.6 : 0.9);
      for (const s of heat === 1 ? [0, 8] : [0, 4, 8, 12]) add("kick", s, 1, 0, heat === 1 ? 0.6 : 0.85);
      for (let s = 2; s < 16; s += 4) add("hat", s, 1, 0, 0.5);
      if (heat > 1) {
        for (const s of [4, 12]) add("snare", s, 1, 0, 0.55);
        for (let s = 0; s < 16; s += 4) add("hat", s, 1, 0, 0.25);
        // 앞 도막의 가락이 낮은 옥타브에서 따라온다.
        if (past) sing("pluck", past, 0, 0.42);
      }
      if (heat === 3) {
        sing("lead", part.tune, 12, 0.5);
        for (let s = 1; s < 16; s += 2) add("hat", s, 1, 0, 0.2);
      }
      if (in8 === 7) for (const s of [12, 14, 15]) add("snare", s, 1, 0, 0.3);
      return out;
    },
  };
}

/** MAZE. 짧게 끊기는 전자음이 갈림길처럼 오르내린다. */
export function circuit(random: Random): Song {
  const KEY = 55;
  const CHORDS: Rows = [[0, 0, 5, 6], [0, 3, 5, 6], [0, 5, 6, 4], [0, 2, 3, 6], [5, 6, 0, 0]];
  const ARPS: Rows = [[0, 4, 7, 4], [0, 2, 4, 7], [7, 4, 2, 4], [0, 7, 4, 9], [4, 0, 7, 2]];
  const BASS: Rows = [[0, 4, 8, 12], [0, 3, 8, 11], [0, 6, 8, 14], [0, 2, 8, 10]];
  const RHYTHM: Rows = [[0, 4, 7, 12, 16, 20, 26], [2, 6, 12, 16, 22, 28], [0, 3, 8, 14, 19, 24], [4, 8, 10, 16, 24, 27]];
  interface Part { chords: readonly number[]; arp: readonly number[]; bass: readonly number[]; tune: Motif }
  const next = phrases<Part>((b) => ({
    chords: other(random, CHORDS, b?.chords ?? null),
    arp: other(random, ARPS, b?.arp ?? null),
    bass: other(random, BASS, b?.bass ?? null),
    tune: motif(random, pick(random, RHYTHM)),
  }));
  return {
    bpm: (heat, pace) => (heat === 0 ? 96 : heat === 3 ? 128 + pace * 12 : 112 + pace * 12),
    bar(heat) {
      const { in8, phrase, part } = next();
      const root = part.chords[in8 % 4];
      const out: Note[] = [];
      const add = (voice: Voice, step: number, length: number, note: number, power: number) => out.push({ voice, step, length, pitch: note, power });
      for (const d of [0, 4]) add("pad", 0, 16, pitch(KEY, root + d), 0.42);
      for (let s = 0, i = 0; s < 16; s += heat === 0 ? 4 : 2, i++) add("pluck", s, 1, pitch(KEY + 12, root + part.arp[(i + in8) % 4]), s % 8 ? 0.36 : 0.6);
      if (heat === 0) return out;
      for (const s of part.bass) add("bass", s, 2, pitch(KEY - 24, root), s % 8 ? 0.6 : 0.85);
      for (const s of heat === 1 ? [0, 8] : [0, 6, 8, 14]) add("kick", s, 1, 0, 0.7);
      for (let s = 2; s < 16; s += 4) add("hat", s, 1, 0, 0.42);
      if (heat > 1) for (const s of [4, 12]) add("snare", s, 1, 0, 0.55);
      if (heat === 3) for (let s = 0; s < 16; s += 2) add("riff", s, 1, pitch(KEY - 12, root), s % 4 ? 0.35 : 0.55);
      if (heat > 1 && phrase % 2 === 1) for (const n of part.tune) if (Math.floor(n.step / 16) === in8 % 2) add("lead", n.step % 16, n.length, pitch(KEY + 12, root + n.degree), 0.42);
      return out;
    },
  };
}

/** GRAVITY. 북 없이 긴 화음 위에 별이 하나씩 켜지듯 음이 떨어진다. */
export function orbit(random: Random): Song {
  const KEY = 50;
  const CHORDS: Rows = [[0, 5, 2, 6], [0, 3, 5, 6], [5, 2, 0, 6], [0, 2, 5, 3]];
  const STARS: Rows = [[0, 6, 12, 20, 26], [2, 10, 16, 24], [0, 8, 14, 22, 28], [4, 12, 18, 28]];
  interface Part { chords: readonly number[]; tune: Motif }
  const next = phrases<Part>((b) => ({ chords: other(random, CHORDS, b?.chords ?? null), tune: motif(random, pick(random, STARS)) }));
  return {
    bpm: (heat, pace) => (heat === 0 ? 58 : 66 + pace * 8),
    bar(heat) {
      const { in8, phrase, part } = next();
      const root = part.chords[Math.floor(in8 / 2)];
      const out: Note[] = [];
      const add = (voice: Voice, step: number, length: number, note: number, power: number) => out.push({ voice, step, length, pitch: note, power });
      for (const d of [0, 2, 4]) add("pad", 0, 16, pitch(KEY, root + d), 0.36);
      for (const n of part.tune) if (Math.floor(n.step / 16) === in8 % 2) add("pluck", n.step % 16, 3, pitch(KEY + 24, root + n.degree), 0.4);
      if (heat === 0) return out;
      add("bass", 0, 12, pitch(KEY - 12, root), 0.4);
      if (heat > 1) for (const s of [0, 4, 8, 12]) add("pluck", s, 1, pitch(KEY + 12, root + (s % 8 ? 4 : 0)), 0.24);
      if (heat > 1 && phrase % 2) add("lead", 8, 8, pitch(KEY + 12, root + 4), 0.26);
      if (heat === 3) for (const s of [0, 8]) add("kick", s, 1, 0, 0.3);
      return out;
    },
  };
}

/** EVOLUTION. 뒤뚱거리는 걸음에 맞춘 가벼운 산책. */
export function stroll(random: Random): Song {
  const KEY = 53;
  const CHORDS: Rows = [[2, 6, 0, 5], [2, 5, 3, 6], [0, 2, 5, 6], [2, 0, 5, 6]];
  const STEPS: Rows = [[0, 3, 6, 10, 16, 19, 24], [0, 4, 6, 12, 18, 22, 28], [2, 6, 8, 14, 16, 22, 26], [0, 6, 10, 12, 20, 26]];
  const BASS: Rows = [[0, 8], [0, 6, 8], [0, 8, 14]];
  interface Part { chords: readonly number[]; bass: readonly number[]; tune: Motif }
  const next = phrases<Part>((b) => ({ chords: other(random, CHORDS, b?.chords ?? null), bass: other(random, BASS, b?.bass ?? null), tune: motif(random, pick(random, STEPS)) }));
  return {
    bpm: (heat, pace) => (heat === 0 ? 84 : 96 + pace * 14),
    bar(heat) {
      const { in8, phrase, part } = next();
      const root = part.chords[in8 % 4];
      const out: Note[] = [];
      const add = (voice: Voice, step: number, length: number, note: number, power: number) => out.push({ voice, step, length, pitch: note, power });
      for (const s of part.bass) add("bass", s, 2, pitch(KEY - 24, root + (s === 8 ? 4 : 0)), 0.55);
      for (const s of [4, 12]) for (const d of [2, 4]) add("pluck", s, 1, pitch(KEY, root + d), 0.3);
      // 네 마디 부르고 네 마디 쉰다.
      if (in8 < 4 || phrase % 2) for (const n of part.tune) if (Math.floor(n.step / 16) === in8 % 2) add("pluck", n.step % 16, 2, pitch(KEY + 12, root + n.degree), 0.42);
      if (heat === 0) return out;
      for (const s of [0, 8]) add("kick", s, 1, 0, 0.4);
      for (const s of [4, 12]) add("hat", s, 1, 0, 0.3);
      if (heat > 1) for (const s of [2, 6, 10, 14]) add("hat", s, 1, 0, 0.2);
      if (heat === 3) for (const s of [4, 12]) add("snare", s, 1, 0, 0.35);
      return out;
    },
  };
}

/** INK HERO. 장난감 실로폰과 통통 튀는 베이스. 유일하게 밝은 장조다. */
export function doodle(random: Random): Song {
  const KEY = 60;
  const MAJOR = [0, 2, 4, 5, 7, 9, 11];
  const at = (key: number, degree: number) => key + MAJOR[((degree % 7) + 7) % 7] + 12 * Math.floor(degree / 7);
  const CHORDS: Rows = [[0, 5, 3, 4], [0, 3, 0, 4], [0, 4, 5, 3], [0, 2, 3, 4], [3, 4, 0, 5], [5, 3, 0, 4], [0, 1, 3, 4], [3, 0, 1, 4]];
  const BASS: Rows = [[0, 6, 8, 14], [0, 4, 8, 12], [0, 3, 8, 11], [0, 6, 10, 12]];
  const BELLS: Rows = [[7, 9, 11, 9, 7, 9], [11, 9, 7, 9, 11, 14], [7, 11, 9, 11, 14, 11], [9, 7, 4, 7, 9, 11], [7, 4, 7, 11, 9, 7], [14, 11, 9, 11, 7, 9], [4, 7, 9, 11, 9, 14]];
  const RHYTHM: Rows = [[0, 4, 6, 8, 16, 20, 22, 24], [0, 3, 6, 8, 12, 16, 19, 22], [2, 4, 6, 12, 18, 20, 22, 28], [0, 6, 8, 14, 16, 22, 24]];
  interface Part { chords: readonly number[]; bass: readonly number[]; bells: readonly number[]; tune: Motif }
  const next = phrases<Part>((b) => ({
    chords: other(random, CHORDS, b?.chords ?? null),
    bass: other(random, BASS, b?.bass ?? null),
    bells: other(random, BELLS, b?.bells ?? null),
    tune: motif(random, pick(random, RHYTHM)),
  }));
  return {
    bpm: (heat, pace) => (heat === 0 ? 92 : heat === 3 ? 126 + pace * 12 : 104 + pace * 12),
    bar(heat) {
      const { in8, phrase, part } = next();
      const root = part.chords[in8 % 4];
      const out: Note[] = [];
      const add = (voice: Voice, step: number, length: number, note: number, power: number) => out.push({ voice, step, length, pitch: note, power });
      for (const d of [0, 2, 4]) add("pad", 0, 16, at(KEY, root + d), heat === 0 ? 0.55 : 0.36);
      part.bells.forEach((d, i) => add("pluck", [0, 3, 6, 8, 11, 14][i], 2, at(KEY, root + d), i % 3 ? 0.42 : 0.6));
      for (const s of part.bass) add("bass", s, 2, at(KEY - 24, root + (s % 8 ? 4 : 0)), s ? 0.55 : 0.75);
      if (heat === 0) return out;
      for (const s of heat === 1 ? [0, 8] : [0, 8, 10]) add("kick", s, 1, 0, heat === 1 ? 0.45 : 0.8);
      for (const s of [4, 12]) add("snare", s, 1, 0, heat === 1 ? 0.18 : 0.5);
      for (let s = 2; s < 16; s += 4) add("hat", s, 1, 0, 0.3);
      if (heat > 1) for (let s = 0; s < 16; s += 2) if (s % 4 !== 2) add("hat", s, 1, 0, 0.2);
      if (heat === 3) for (const s of [0, 3, 6, 11]) add("riff", s, 2, at(KEY - 24, root), 0.4);
      if (heat === 3 || phrase % 2 === 1) for (const n of part.tune) if (Math.floor(n.step / 16) === in8 % 2) add("lead", n.step % 16, n.length, at(KEY + 12, root + n.degree), heat === 1 ? 0.3 : 0.45);
      return out;
    },
  };
}
