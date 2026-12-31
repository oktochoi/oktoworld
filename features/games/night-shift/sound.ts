import type {Theme} from "@/engines/night/themes";
import type { Drone, NoiseOptions, Synth } from "@/engines/audio/synth";
import { CAMERAS, type CameraId, type Room, type SoundId } from "@/engines/night/anomalies";

/** 카메라마다 다른 바탕 소리. [웅웅거림 크기, 높이] */
const HUM: Record<CameraId, [number, number]> = { lobby: [0.03, 1], hallway: [0.042, 1.02], office: [0.026, 0.94], cafeteria: [0.045, 1.12], parking: [0.035, 0.75], laboratory: [0.04, 1.26], storage: [0.02, 0.84], entrance: [0.034, 0.89], unknown: [0.075, 0.5] };

/** 바탕 소리는 사건 소리를 가리지 않게 낮춘다. */
const BED = 0.25;
const LIFT = 6;

/**
 * 관제실에서 들리는 소리. 카메라 번호마다 왼쪽과 오른쪽 자리가 정해져 있어
 * 화면을 보지 않아도 어느 쪽에서 난 소리인지 짐작할 수 있다.
 * 가장 큰 소리도 경보보다 크지 않게 묶어 갑자기 놀라는 소리를 쓰지 않는다.
 */
export function createSound(synth: Synth,theme:Theme="lab") {
  /** 좁은 띠만 남긴 소음은 적은 크기보다 훨씬 작게 들린다. 만들어 잰 값(scripts/night-lab/browser.mjs)에 맞춰 키운다. */
  const noise = (options: NoiseOptions) => synth.noise({ ...options, volume: (options.volume ?? 0.2) * LIFT });
  let hum: Drone | null = null;
  let low: Drone | null = null;
  let nextDrip = 0;
  const away = (camera: CameraId, viewing: CameraId) => (camera === viewing ? 1 : 0.42);
  const knock = (pan = 0) => {
    for (const [i, delay] of [0, 0.34, 0.68].entries()) {
      noise({ delay, duration: 0.13, frequency: 170, slideTo: 85, sharpness: 2.2, volume: 0.62 - i * 0.06, pan });
      noise({ delay, duration: 0.03, frequency: 1400, sharpness: 0.8, volume: 0.07, pan });
    }
  };
  const play: Record<SoundId, (pan: number, v: number) => void> = {
    none: () => {},
    drag: (pan, v) => {
      for (let i = 0; i < 4; i++) noise({ delay: i * 0.16, duration: 0.22, frequency: 420 + (i % 2) * 90, slideTo: 300, sharpness: 5, volume: 0.2 * v, pan, attack: 0.05 });
    },
    door: (pan, v) => {
      noise({ duration: 0.8, frequency: 640, slideTo: 930, sharpness: 16, volume: 0.12 * v, pan, attack: 0.25 });
      noise({ delay: 0.85, duration: 0.18, frequency: 150, sharpness: 1.6, volume: 0.28 * v, pan });
    },
    "hum-off": (pan, v) => noise({ duration: 0.09, frequency: 2300, sharpness: 3, volume: 0.13 * v, pan }),
    steps: (pan, v) => {
      for (let i = 0; i < 4; i++) noise({ delay: i * 0.62, duration: 0.12, frequency: 210, slideTo: 120, sharpness: 1.8, volume: (0.17 + i * 0.04) * v, pan });
    },
    static: (pan, v) => noise({ duration: 0.7, frequency: 3200, sharpness: 0.5, volume: 0.028 * v, pan }),
    drip: (pan, v) => {
      for (const delay of [0, 0.5, 0.8]) noise({ delay, duration: 0.07, frequency: 1500, slideTo: 2600, sharpness: 14, volume: 0.22 * v, pan });
    },
    knock: (pan) => knock(pan),
    whisper: (pan, v) => noise({ duration: 1.6, frequency: 2400, slideTo: 1500, sharpness: 2.4, volume: 0.035 * v, pan, attack: 0.6 }),
    glass: (pan, v) => {
      for (const [delay, f] of [[0, 3900], [0.09, 5100], [0.2, 4400]]) noise({ delay, duration: 0.2, frequency: f, sharpness: 30, volume: 0.24 * v, pan });
    },
    paper: (pan, v) => {
      for (let i = 0; i < 3; i++) noise({ delay: i * 0.13, duration: 0.17, frequency: 4300 - i * 500, sharpness: 0.9, volume: 0.05 * v, pan });
    },
  };
  return {
    start() {
      synth.unlock();
      hum ??= synth.drone(theme==="lab"?[60, 120.6, 180.2]:theme==="school"?[58,116.7,232]:[47,92.6,139]);
      low ??= synth.drone([41, 43.3]);
    },
    /** 화면을 바꿀 때마다 그 방의 바탕 소리로 옮긴다. */
    room(camera: CameraId, tension: number) {
      const [volume, pitch] = HUM[camera];
      hum?.set({ volume: volume * BED, pitch, seconds: 0.5 });
      low?.set({ volume: (0.015 + tension * 0.075) * BED, pitch: 1 + tension * 0.1, seconds: 2 });
    },
    hush() {
      hum?.set({ volume: 0, seconds: 0.4 });
      low?.set({ volume: 0, seconds: 0.4 });
    },
    switch() {
      noise({ duration: 0.09, frequency: 2600, sharpness: 0.6, volume: 0.018 });
      synth.tone(1180, { duration: 0.05, type: "square", volume: 0.012 });
    },
    happen(id: SoundId, camera: Room, viewing: CameraId) {
      play[id](CAMERAS[camera].pan, away(camera, viewing));
      if(theme==="school"&&camera==="office")synth.tone(146.83,{duration:1.4,volume:.043*away(camera,viewing),type:"triangle"});
      if(theme==="park"&&camera==="hallway") noise({duration:.92,frequency:671,slideTo:177,volume:.072*away(camera,viewing),pan:CAMERAS[camera].pan,sharpness:9});
    },
    step(camera: Room, viewing: CameraId) {
      play.steps(CAMERAS[camera].pan, away(camera, viewing));
    },
    knock: () => knock(0),
    /** 가끔 어디선가 물방울이 떨어진다. */
    idle(time: number, camera: CameraId) {
      if (time < nextDrip) return;
      nextDrip = time + 7 + Math.random() * 11;
      if (camera === "parking" || camera === "storage" || camera === "unknown") play.drip(CAMERAS[camera].pan, 0.4);
      else if (Math.random() < 0.25) play.whisper(Math.random() * 2 - 1, 0.35);
    },
    sent() {
      synth.tone(740, { duration: 0.08, type: "triangle", volume: 0.06 });
      synth.tone(740, { delay: 0.14, duration: 0.08, type: "triangle", volume: 0.05 });
    },
    found() {
      synth.tone(520, { duration: 0.16, type: "triangle", volume: 0.09 });
      synth.tone(784, { delay: 0.12, duration: 0.3, type: "triangle", volume: 0.09 });
    },
    wrong() {
      synth.tone(210, { duration: 0.24, type: "square", volume: 0.045, slideTo: 150 });
    },
    missed() {
      synth.tone(130, { duration: 0.9, volume: 0.07, slideTo: 82 });
    },
    alarm() {
      for (let i = 0; i < 3; i++) synth.tone(i % 2 ? 620 : 780, { delay: i * 0.22, duration: 0.2, type: "triangle", volume: 0.13 });
    },
    lock() {
      noise({ duration: 0.08, frequency: 320, sharpness: 3, volume: 0.4 });
      noise({ delay: 0.1, duration: 0.14, frequency: 130, sharpness: 2, volume: 0.5 });
    },
    cut() {
      noise({ duration: 0.12, frequency: 900, sharpness: 0.7, volume: 0.05 });
      synth.tone(330, { duration: 0.6, volume: 0.06, slideTo: 60 });
    },
    hour() {
      synth.tone(392, { duration: 1.3, volume: 0.06 });
      synth.tone(588, { delay: 0.02, duration: 0.9, volume: 0.025 });
    },
    end(good: boolean) {
      if (good) [392, 494, 587].forEach((f, i) => synth.tone(f, { delay: i * 0.22, duration: 1.4, type: "triangle", volume: 0.08 }));
      else {
        synth.tone(74, { duration: 2.6, volume: 0.11, slideTo: 48 });
        noise({ duration: 1.8, frequency: 700, slideTo: 160, sharpness: 0.8, volume: 0.03, attack: 0.3 });
      }
    },
  };
}
export type Sound = ReturnType<typeof createSound>;
