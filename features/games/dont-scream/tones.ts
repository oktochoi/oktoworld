import { createRandom } from "../../../engines/random.ts";

/** 모든 효과음은 여기 있는 셈으로 만든다. 녹음한 소리도 내려받는 파일도 없다. */
export type ToneId =
  | "step1" | "step2" | "step3" | "claw1" | "claw2" | "claw3" | "breath" | "croak" | "shriek" | "petals" | "grab"
  | "creak" | "shut" | "locked" | "gate" | "locker" | "drip" | "groan" | "knock" | "vent" | "glass" | "lure" | "phone" | "static" | "announce" | "slam"
  | "power" | "ratchet" | "bell" | "motor" | "fan" | "engine" | "click" | "take" | "heart" | "waltz" | "hum" | "chime" | "boing" | "quack" | "slide" | "honk" | "rim" | "fizz" | "down";
const TAU = Math.PI * 2;

export function renderTone(id: ToneId, rate: number): Float32Array<ArrayBuffer> {
  const random = createRandom(id.split("").reduce((s, c) => s * 31 + c.charCodeAt(0), 7) >>> 0);
  const noise = () => random() * 2 - 1;
  const low = (hz: number) => {
    let y = 0;
    const k = 1 - Math.exp((-TAU * hz) / rate);
    return (x: number) => (y += (x - y) * k);
  };
  /** 울림통. 높이와 줄어드는 시간으로 만든다. */
  const mode = (hz: number, decay: number) => {
    const r = Math.exp(-1 / (decay * rate));
    const c = 2 * r * Math.cos((TAU * hz) / rate);
    let [a, b] = [0, 0];
    const g = Math.sin((TAU * hz) / rate);
    return (x: number) => {
      const y = x * g + c * a - r * r * b;
      b = a;
      a = y;
      return y;
    };
  };
  const band = (hz: number, q: number) => mode(hz, q / (Math.PI * hz));
  const make = (seconds: number, run: (t: number, i: number) => number, level = 0.8, edge = 0.004) => {
    const out = new Float32Array(Math.floor(seconds * rate));
    let top = 1e-6;
    for (let i = 0; i < out.length; i++) {
      out[i] = run(i / rate, i);
      top = Math.max(top, Math.abs(out[i]));
    }
    const n = Math.floor(edge * rate);
    for (let i = 0; i < out.length; i++) out[i] *= (level / top) * Math.min(1, i / n, (out.length - 1 - i) / n);
    return out;
  };
  /** 끝과 처음이 이어지게 겹친다. */
  const loop = (seconds: number, run: (t: number, i: number) => number, level = 0.6) => {
    const over = Math.floor(0.4 * rate);
    const raw = make(seconds + 0.4, run, level, 0.0001);
    const out = raw.slice(0, raw.length - over);
    for (let i = 0; i < over; i++) out[i] = out[i] * Math.sqrt(i / over) + raw[out.length + i] * Math.sqrt(1 - i / over);
    return out;
  };
  const hit = (t: number, at: number, decay: number) => (t < at ? 0 : Math.exp(-(t - at) / decay));
  const tap = (i: number, at: number) => (i === Math.floor(at * rate) ? 1 : 0);
  switch (id) {
    case "step1":
    case "step2":
    case "step3": {
      const [a, b, m] = [low(150 + random() * 60), band(900 + random() * 500, 1.2), mode(72 + random() * 16, 0.05)];
      const n = Number(id[4]) * 0.004;
      return make(0.26, (t, i) => a(noise()) * hit(t, 0, 0.028) * 5 + m(tap(i, 0.002)) * 1.6 + b(noise()) * (hit(t, 0.012, 0.018) + hit(t, 0.07 + n, 0.03) * 0.6) * 0.5);
    }
    case "claw1":
    case "claw2":
    case "claw3": {
      // 젖은 손바닥과 손톱.
      const [wet, body, c1, c2] = [band(620 + random() * 200, 1.4), low(120), mode(2600 + random() * 900, 0.006), mode(3900 + random() * 700, 0.004)];
      const at = [0, 1, 2, 3].map(() => 0.02 + random() * 0.05);
      return make(0.32, (t, i) => body(noise()) * hit(t, 0, 0.035) * 7 + wet(noise()) * (hit(t, 0.004, 0.03) + 0.5 * hit(t, 0.09, 0.05) * (0.5 + 0.5 * Math.sin(t * 380))) * 0.7 + at.reduce((s, q) => s + c1(tap(i, q)) * 0.25 + c2(tap(i, q * 1.2)) * 0.2, 0));
    }
    case "breath": {
      const [a, b, c] = [band(520, 2), band(1250, 2.6), band(210, 3)];
      return loop(4, (t) => {
        const p = t % 4;
        const into = Math.sin(Math.PI * Math.min(1, p / 1.7)) ** 2 * (p < 1.7 ? 1 : 0);
        const out = p > 1.95 ? Math.sin((Math.PI * (p - 1.95)) / 2.05) ** 1.4 : 0;
        const flap = 0.55 + 0.45 * Math.sin(t * TAU * (23 + 5 * Math.sin(t * 2)));
        const x = noise();
        return b(x) * into * 0.8 + a(x) * (into * 0.4 + out) + c(x) * out * flap * 1.7;
      });
    }
    case "croak": {
      const [a, b, c] = [mode(310, 0.012), mode(720, 0.008), mode(1480, 0.004)];
      let wait = 0;
      return make(1.3, (t) => {
        wait -= 1 / rate;
        let x = 0;
        if (wait <= 0) {
          x = 1;
          wait = 1 / (16 + 34 * Math.sin((Math.PI * t) / 1.3) + random() * 9);
        }
        return (a(x) + b(x) * 0.7 + c(x) * 0.5) * Math.sin((Math.PI * t) / 1.3);
      });
    }
    case "shriek": {
      const [a, b, c, d] = [band(760, 5), band(1340, 6), band(2650, 7), low(5200)];
      let phase = 0;
      return make(1.5, (t) => {
        const f = 170 + 210 * Math.sin(Math.min(1, t / 0.9) * 1.7) - 90 * Math.max(0, t - 0.9) + Math.sin(t * 61) * 26 + Math.sin(t * 143) * 13;
        phase += f / rate;
        const saw = 2 * (phase % 1) - 1;
        const x = saw * (0.55 + 0.45 * Math.sin(t * TAU * 37)) + noise() * 0.65;
        return d(a(x) + b(x) * 0.85 + c(x) * 0.6) * Math.min(1, t / 0.16) * Math.min(1, (1.5 - t) / 0.5);
      });
    }
    case "petals": {
      const [a, b] = [band(1700, 1.6), band(480, 2)];
      let g = 0;
      return make(0.9, (t) => {
        if (random() < 55 / rate) g = 0.4 + random();
        g *= Math.exp(-1 / (0.007 * rate));
        const x = noise() * g;
        return (a(x) + b(x) * 1.2) * Math.sin((Math.PI * t) / 0.9);
      });
    }
    case "grab": {
      const [a, b, c] = [band(430, 3), band(980, 4), low(90)];
      let phase = 0;
      return make(2, (t) => {
        phase += (150 - 45 * t + Math.sin(t * 47) * 18) / rate;
        const x = (2 * (phase % 1) - 1) * (0.5 + 0.5 * Math.sin(t * TAU * 29)) + noise() * 0.7;
        return (a(x) + b(x) * 0.8) * Math.min(1, t / 0.1) * Math.exp(-t * 1.3) + c(noise()) * hit(t, 0.02, 0.4) * 9;
      });
    }
    case "creak": {
      const [a, b, c] = [mode(410, 0.02), mode(870, 0.016), mode(1730, 0.01)];
      let wait = 0;
      return make(0.95, (t) => {
        wait -= 1 / rate;
        let x = noise() * 0.004;
        if (wait <= 0) {
          x += 0.6 + random() * 0.4;
          wait = 1 / (42 + 85 * Math.sin(Math.PI * Math.min(1, t / 0.8)) ** 2 + random() * 12);
        }
        return (a(x) + b(x) * 0.8 + c(x) * 0.5) * Math.sin((Math.PI * t) / 0.95) ** 0.7;
      });
    }
    case "shut":
    case "slam": {
      const hard = id === "slam";
      const [a, m1, m2, m3] = [low(hard ? 210 : 260), mode(94, hard ? 0.22 : 0.1), mode(233, hard ? 0.3 : 0.12), mode(611, hard ? 0.34 : 0.09)];
      return make(hard ? 1.4 : 0.6, (t, i) => {
        const x = noise() * hit(t, 0.004, 0.012) + noise() * hit(t, 0.07, 0.006) * 0.35;
        return a(x) * 6 + m1(x + tap(i, 0.004)) * 0.5 + m2(x) * 0.4 + m3(x) * (hard ? 0.3 : 0.12);
      });
    }
    case "locked": {
      const [a, b] = [mode(540, 0.018), mode(1900, 0.012)];
      return make(0.42, (t) => {
        const x = noise() * (hit(t, 0.01, 0.004) + hit(t, 0.12, 0.004) + hit(t, 0.21, 0.003) * 0.6);
        return a(x) + b(x) * 0.6;
      });
    }
    case "gate": {
      const [a, b, m1, m2] = [low(420), band(1650, 6), mode(143, 0.3), mode(389, 0.24)];
      return make(1.9, (t) => {
        const x = noise();
        const run = Math.min(1, t / 0.18) * (t < 1.45 ? 1 : Math.exp(-(t - 1.45) * 14));
        const clank = noise() * (hit(t, 0.02, 0.008) + hit(t, 1.46, 0.014) * 1.7);
        return a(x) * 1.1 * run + Math.sin(TAU * 96 * t) * 0.09 * run + b(x) * run * 0.05 + (m1(clank) + m2(clank)) * 0.5;
      });
    }
    case "locker": {
      const [a, b, c] = [mode(310, 0.06), mode(830, 0.05), mode(2240, 0.03)];
      return make(0.7, (t) => {
        const x = noise() * (hit(t, 0.004, 0.006) + 0.5 * hit(t, 0.05, 0.02) + 0.8 * hit(t, 0.34, 0.007));
        return a(x) + b(x) * 0.7 + c(x) * 0.35;
      });
    }
    case "drip":
      return make(0.24, (t) => Math.sin(TAU * (900 + 5200 * t) * t) * hit(t, 0, 0.022) + Math.sin(TAU * (620 + 1500 * t) * t) * hit(t, 0.045, 0.03) * 0.5, 0.6);
    case "groan": {
      const m = [58, 87.5, 141, 206, 331].map((f) => band(f, 26));
      return make(4.2, (t) => {
        const x = noise() * (0.3 + 0.7 * Math.sin(t * 2.6 + Math.sin(t * 5.1)) ** 2);
        return m.reduce((s, f, i) => s + f(x) / (1 + i * 0.35), 0) * Math.sin((Math.PI * t) / 4.2) ** 1.5;
      });
    }
    case "knock": {
      const [a, b] = [mode(178, 0.045), mode(437, 0.025)];
      return make(1.2, (t) => {
        const x = noise() * (hit(t, 0.01, 0.005) + hit(t, 0.32, 0.005) + hit(t, 0.63, 0.005) * 1.2);
        return a(x) + b(x) * 0.6;
      });
    }
    case "vent": {
      const m = [287, 613, 1090, 1840, 2710].map((f) => mode(f, 0.09 + random() * 0.1));
      const at = [0.01, 0.24, 0.39, 0.49, 0.57, 0.63];
      return make(1.4, (t) => {
        const x = noise() * at.reduce((s, q, i) => s + hit(t, q, 0.004) * 0.72 ** i, 0);
        return m.reduce((s, f, i) => s + f(x) / (1 + i * 0.4), 0);
      });
    }
    case "glass": {
      const m = Array.from({ length: 16 }, () => ({ f: mode(1500 + random() * 7000, 0.03 + random() * 0.09), at: random() ** 2 * 0.3 }));
      const body = low(700);
      return make(0.9, (t) => m.reduce((s, q) => s + q.f(noise() * hit(t, q.at, 0.0018)), 0) + body(noise()) * hit(t, 0, 0.01) * 2);
    }
    case "lure":
      return make(0.36, (t) => (Math.sin(TAU * 1480 * t) + 0.4 * Math.sin(TAU * 2960 * t)) * (t < 0.12 ? 1 : 0) + (t > 0.16 && t < 0.3 ? Math.sin(TAU * 1110 * t) + 0.4 * Math.sin(TAU * 2220 * t) : 0), 0.5);
    case "phone": {
      const [a, b, c] = [mode(1180, 0.2), mode(1490, 0.2), mode(3020, 0.08)];
      return make(1.9, (t, i) => {
        const x = t < 1.3 && i % Math.floor(rate / 23) === 0 ? 1 : 0;
        return a(x) + b(x) * 0.8 + c(x) * 0.5;
      }, 0.5);
    }
    case "static":
    case "announce": {
      // 말이 되지 않는 목소리. 모음의 울림만 흉내 낸다.
      const long = id === "announce" ? 4.6 : 2.4;
      const start = id === "announce" ? 1.5 : 0.35;
      const [f1, f2, hiss, cut] = [band(560, 5), band(1450, 7), band(2600, 1), low(3000)];
      let [phase, vowel, g, pitch] = [0, 0, 0, 120];
      const [d1, d2] = [mode(523, 0.5), mode(392, 0.6)];
      return make(long, (t, i) => {
        if (i % Math.floor(rate * 0.13) === 0) {
          vowel = random();
          g = random() < 0.76 ? 0.5 + random() * 0.5 : 0;
          pitch = 104 + random() * 26 - t * 3;
        }
        phase += pitch / rate;
        const talk = t > start && t < long - 0.3 ? g : 0;
        const x = ((phase % 1) - 0.5) * talk + noise() * 0.05 * talk;
        const bell = id === "announce" ? d1(tap(i, 0.05)) * 26 + d2(tap(i, 0.55)) * 26 : 0;
        const crackle = random() < 14 / rate ? noise() * 3 : 0;
        return cut(f1(x) * (0.4 + vowel) + f2(x) * (1.3 - vowel)) * 1.4 + hiss(noise()) * (0.05 + 0.03 * Math.sin(t * 9)) + crackle * 0.2 + bell * 0.01;
      }, 0.55, 0.03);
    }
    case "power": {
      const a = low(300);
      let phase = 0;
      return make(3.2, (t) => {
        phase += (18 + 42 * Math.min(1, t / 2.4) ** 1.4) / rate;
        const p = phase % 1;
        return (Math.exp(-p * 7) - 0.14) * Math.min(1, t / 0.3) * Math.min(1, 3.2 - t) + a(noise()) * 0.7 * hit(t, 0.02, 0.1) * 4;
      });
    }
    case "ratchet": {
      const [a, b] = [mode(720, 0.014), mode(2300, 0.007)];
      return make(0.62, (t) => {
        const x = noise() * [0.02, 0.1, 0.18, 0.26, 0.34, 0.5].reduce((s, q) => s + hit(t, q, 0.0022), 0);
        return a(x) + b(x) * 0.7;
      });
    }
    case "bell": {
      const m = [659, 1318, 1977, 2700].map((f, i) => mode(f, 0.9 / (1 + i)));
      return make(2.4, (_t, i) => m.reduce((s, f, k) => s + f(tap(i, 0.003)) / (1 + k * 1.6), 0), 0.6);
    }
    case "motor": {
      const [a, b] = [low(260), band(1180, 9)];
      return loop(3, (t) => Math.sin(TAU * 50 * t) * 0.5 + Math.sin(TAU * 100 * t) * 0.35 + Math.sin(TAU * 151 * t) * 0.16 + a(noise()) * 1.3 * (0.7 + 0.3 * Math.sin(t * TAU * 5)) + b(noise()) * 0.09 * (Math.sin(t * TAU * 5) > 0.6 ? 1 : 0.2));
    }
    case "fan": {
      const [a, b] = [low(240), band(620, 1.2)];
      return loop(4, (t) => (a(noise()) * 1.7 + b(noise()) * 0.16) * (0.82 + 0.18 * Math.sin(t * TAU * 6.5)) + Math.sin(TAU * 58 * t) * 0.05);
    }
    case "engine": {
      const [a, b] = [low(520), mode(86, 0.05)];
      return loop(2, (t, i) => {
        const p = (t * 16) % 1;
        return b(i % Math.floor(rate / 16) === 0 ? 1 : 0) * 0.5 + a(noise()) * Math.exp(-p * 6) * 1.1 + Math.sin(TAU * 60 * t) * 0.2;
      });
    }
    case "click": {
      const a = mode(2400, 0.004);
      return make(0.08, (t) => a(noise() * (hit(t, 0.002, 0.001) + hit(t, 0.022, 0.001) * 0.6)), 0.5);
    }
    case "take": {
      const [a, b] = [band(2100, 1), mode(980, 0.05)];
      return make(0.3, (t, i) => a(noise()) * (hit(t, 0.004, 0.02) + 0.6 * hit(t, 0.07, 0.03)) + b(tap(i, 0.05)) * 0.14, 0.5);
    }
    case "heart": {
      const a = low(95);
      return make(0.62, (t) => a(Math.sin(TAU * 54 * t) * (hit(t, 0.01, 0.06) * Math.min(1, t / 0.02) + 0.72 * hit(t, 0.24, 0.055))), 0.9, 0.012);
    }
    case "waltz": {
      // 낡은 라디오에서 나오는 짧은 왈츠. 직접 지은 가락이다.
      const tune = [69, 72, 76, 77, 76, 72, 74, 71, 67, 69, 64, 69, 65, 69, 72, 74, 72, 69, 71, 68, 64, 69, 69, 0];
      const bass = [45, 45, 43, 45, 41, 38, 40, 45];
      const beat = 0.34;
      const [a, b, hiss] = [band(900, 0.8), band(1700, 1.1), band(3000, 0.8)];
      const note = (m: number) => 440 * 2 ** ((m - 69) / 12);
      return loop(24 * beat, (t) => {
        const s = (t / beat) % 24;
        const k = Math.floor(s);
        const age = (s - k) * beat;
        const wow = 1 + 0.004 * Math.sin(t * 4.1);
        const lead = tune[k] ? (Math.sin(TAU * note(tune[k]) * wow * t) + 0.5 * Math.sin(TAU * note(tune[k]) * 2 * wow * t)) * Math.exp(-age * 3) : 0;
        const root = bass[Math.floor(k / 3)];
        const chord = k % 3 ? [12, 15, 19].reduce((q, i) => q + Math.sin(TAU * note(root + i) * wow * t), 0) * Math.exp(-age * 9) * 0.3 : Math.sin(TAU * note(root + 12) * t) * Math.exp(-age * 5) * 0.7;
        const x = Math.tanh((lead + chord) * 1.5);
        return a(x) + b(x) * 0.7 + hiss(noise()) * 0.06 + (random() < 9 / rate ? noise() * 0.5 : 0);
      }, 0.5);
    }
    case "hum": {
      const a = low(150);
      return loop(5, (t) => a(noise()) * 1.4 + Math.sin(TAU * 41.2 * t) * 0.3 * (0.8 + 0.2 * Math.sin(t * TAU * 0.4)) + Math.sin(TAU * 61.8 * t) * 0.14);
    }
    case "chime":
      return make(1, (t) => [784, 988, 1175].reduce((s, f, i) => s + (t > i * 0.08 ? Math.sin(TAU * f * t) * hit(t, i * 0.08, 0.2) : 0), 0), 0.4);
    // ── 웃긴 장면
    case "boing": {
      let p = 0;
      return make(0.9, (t) => {
        p += (190 + 130 * Math.sin(t * 46) * Math.exp(-t * 4) + 110 * t) / rate;
        return (Math.sin(TAU * p) + 0.4 * Math.sin(TAU * p * 2)) * Math.exp(-t * 3.6);
      }, 0.5);
    }
    case "quack": {
      const [a, b] = [band(1080, 5), band(1900, 6)];
      let p = 0;
      return make(0.3, (t) => {
        p += (330 - 280 * t) / rate;
        const x = (p % 1) * 2 - 1 + noise() * 0.12;
        return (a(x) + b(x) * 0.7) * Math.min(1, t / 0.012) * Math.exp(-t * 7);
      }, 0.5);
    }
    case "slide": {
      let p = 0;
      return make(1, (t) => {
        p += (420 + 900 * Math.sin((Math.PI / 2) * t) + Math.sin(t * 38) * 14) / rate;
        return Math.sin(TAU * p) * Math.sin(Math.PI * Math.min(1, t)) ** 0.5 + noise() * 0.02;
      }, 0.35);
    }
    case "down": {
      let p = 0;
      return make(1.1, (t) => {
        p += (1250 * Math.exp(-t * 1.6) + Math.sin(t * 34) * 12) / rate;
        return Math.sin(TAU * p) * Math.min(1, t / 0.04) * Math.min(1, (1.1 - t) / 0.3);
      }, 0.35);
    }
    case "honk": {
      const [a, b] = [band(520, 4), band(1210, 5)];
      return make(0.55, (t) => {
        const f = t < 0.25 ? 233 : 196;
        const x = ((f * t) % 1) * 2 - 1;
        return (a(x) + b(x) * 0.6) * (t > 0.22 && t < 0.27 ? 0.05 : 1) * Math.min(1, t / 0.02) * Math.min(1, (0.55 - t) / 0.06);
      }, 0.5);
    }
    case "rim": {
      // 농담 뒤의 북 두 번과 심벌.
      const [a, b, h] = [mode(196, 0.05), mode(147, 0.07), band(6200, 0.8)];
      return make(1.5, (t) => {
        const x = noise();
        return a(x * hit(t, 0.01, 0.006)) + a(x * hit(t, 0.15, 0.006)) + b(x * hit(t, 0.3, 0.008)) * 1.2 + h(x) * hit(t, 0.52, 0.24) * 0.9;
      }, 0.5);
    }
    case "fizz": {
      const a = band(4200, 0.7);
      return make(1.6, (t) => a(noise()) * Math.min(1, t / 0.05) * Math.exp(-t * 2) * (0.7 + 0.3 * Math.sin(t * 90)), 0.35);
    }
  }
}
/** 콘크리트 지하의 울림. 이른 반사 몇 개와 점점 어두워지는 꼬리. */
export function renderRoom(rate: number, seconds = 2.3): [Float32Array<ArrayBuffer>, Float32Array<ArrayBuffer>] {
  const side = (seed: number) => {
    const random = createRandom(seed);
    const out = new Float32Array(Math.floor(rate * seconds));
    let y = 0;
    for (let i = 0; i < out.length; i++) {
      const t = i / rate;
      const k = 0.62 * Math.exp(-t * 1.5) + 0.05;
      y += ((random() * 2 - 1) * Math.exp(-t * (6.9 / seconds)) - y) * k;
      out[i] = t < 0.014 ? 0 : y * 0.6;
    }
    for (const at of [0.011, 0.017, 0.023, 0.031, 0.043, 0.059]) out[Math.floor((at + random() * 0.004) * rate)] += (random() < 0.5 ? -1 : 1) * 0.55 * Math.exp(-at * 22);
    return out;
  };
  return [side(41), side(97)];
}
