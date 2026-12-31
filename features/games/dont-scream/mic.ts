import { Gauge, HOP, type Hop, type Profile } from "@/engines/scream/level";

/** 마이크를 못 쓰는 까닭. 화면은 이 말로 다음에 할 일을 고른다. */
export type MicTrouble = "unsupported" | "denied" | "missing" | "busy" | "failed";
export class MicError extends Error {
  readonly kind: MicTrouble;
  constructor(kind: MicTrouble) {
    super(kind);
    this.kind = kind;
  }
}
/** 브라우저가 실제로 걸어 준 설정. 부탁한 값과 다를 수 있다. */
export interface Applied {
  echo: boolean | null;
  noise: boolean | null;
  gain: boolean | null;
  rate: number;
  delay: number | null;
}
/**
 * 오디오 스레드에서 도는 코드. 512표본마다 숫자 셋만 보낸다. 표본은 이 안에서 버려진다.
 * 첫 입력은 마이크, 둘째 입력은 게임이 스피커로 내는 소리다.
 */
const WORKLET = `registerProcessor("okto-level", class extends AudioWorkletProcessor {
  constructor() { super(); this.n = 0; this.sum = 0; this.top = 0; this.out = 0; this.on = true; this.port.onmessage = () => { this.on = false; }; }
  process(inputs) {
    const mic = inputs[0][0], game = inputs[1] && inputs[1][0], size = (mic || game || { length: 128 }).length;
    for (let i = 0; i < size; i++) {
      const x = mic ? mic[i] : 0, a = x < 0 ? -x : x, g = game ? game[i] : 0;
      this.sum += x * x; this.out += g * g; if (a > this.top) this.top = a;
      if (++this.n === ${HOP}) {
        this.port.postMessage([Math.sqrt(this.sum / ${HOP}), this.top, Math.sqrt(this.out / ${HOP})]);
        this.n = this.sum = this.top = this.out = 0;
      }
    }
    return this.on;
  }
});`;

export const supported = () => typeof AudioWorkletNode !== "undefined" && !!navigator.mediaDevices?.getUserMedia;

export interface Mic {
  readonly gauge: Gauge;
  readonly applied: Applied;
  readonly context: AudioContext;
  /** 최근 0.25초 동안 게임이 낸 가장 큰 소리. */
  output(): number;
  /** 파형을 그릴 때만 부른다. */
  wave(into: Float32Array<ArrayBuffer>): void;
  spectrum(into: Uint8Array<ArrayBuffer>): void;
  /** 조각이 올 때마다 불린다. */
  listen(run: ((hop: Hop, output: number) => void) | null): void;
  profile(p: Profile): void;
  readonly live: boolean;
  /** 지금까지 받은 조각 수. */
  readonly hops: number;
  close(): void;
}

/** 반드시 사람이 누른 다음에 부른다. */
export async function openMic(context: AudioContext, tap: AudioNode, speaker: boolean, profile: Profile, onLost: () => void): Promise<Mic> {
  if (!supported()) throw new MicError("unsupported");
  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      // 자동 보정은 조용할 때 소리를 키워 버려서 끈다. 메아리 지우기는 스피커로 들을 때만 켠다.
      audio: { echoCancellation: speaker, noiseSuppression: false, autoGainControl: false, channelCount: 1 },
    });
  } catch (error) {
    const name = error instanceof DOMException ? error.name : "";
    throw new MicError(name === "NotAllowedError" || name === "SecurityError" ? "denied" : name === "NotFoundError" || name === "OverconstrainedError" ? "missing" : name === "NotReadableError" || name === "AbortError" ? "busy" : "failed");
  }
  const track = stream.getAudioTracks()[0];
  const stop = () => stream.getTracks().forEach((t) => t.stop());
  let node: AudioWorkletNode;
  try {
    const url = URL.createObjectURL(new Blob([WORKLET], { type: "text/javascript" }));
    try {
      await context.audioWorklet.addModule(url);
    } catch (error) {
      // 두 번째로 열 때는 같은 이름이 이미 올라가 있다.
      if (!(error instanceof DOMException && error.name === "NotSupportedError")) throw error;
    } finally {
      URL.revokeObjectURL(url);
    }
    node = new AudioWorkletNode(context, "okto-level", { numberOfInputs: 2, numberOfOutputs: 1, channelCount: 1, channelCountMode: "explicit" });
  } catch {
    stop();
    throw new MicError("failed");
  }
  const source = context.createMediaStreamSource(stream);
  // 책상의 울림과 바람은 80Hz 아래에 몰려 있다.
  const high = context.createBiquadFilter();
  high.type = "highpass";
  high.frequency.value = 80;
  const analyser = context.createAnalyser();
  analyser.fftSize = 1024;
  analyser.smoothingTimeConstant = 0.6;
  source.connect(high).connect(node, 0, 0);
  high.connect(analyser);
  tap.connect(node, 0, 1);
  // 어디에도 잇지 않은 마디는 돌지 않는 브라우저가 있어 소리 없는 길로 잇는다.
  const mute = context.createGain();
  mute.gain.value = 0;
  node.connect(mute).connect(context.destination);

  const gauge = new Gauge(profile);
  const seconds = HOP / context.sampleRate;
  const outs = new Float32Array(Math.ceil(0.25 / seconds));
  let at = 0;
  let most = 0;
  let hops = 0;
  let live = true;
  let hear: ((hop: Hop, output: number) => void) | null = null;
  const hop: Hop = { rms: 0, peak: 0, seconds };
  node.port.onmessage = ({ data }: MessageEvent<[number, number, number]>) => {
    if (!live) return;
    [hop.rms, hop.peak] = data;
    outs[at++ % outs.length] = data[2];
    most = 0;
    for (const v of outs) most = Math.max(most, v);
    hops++;
    gauge.push(hop, most);
    hear?.(hop, most);
  };
  const ended = () => {
    if (!live) return;
    live = false;
    onLost();
  };
  track.addEventListener("ended", ended);
  const got = track.getSettings() as MediaTrackSettings & { latency?: number };
  const flag = (v: unknown) => (typeof v === "boolean" ? v : null);
  return {
    gauge,
    context,
    applied: { echo: flag(got.echoCancellation), noise: flag(got.noiseSuppression), gain: flag(got.autoGainControl), rate: got.sampleRate ?? context.sampleRate, delay: typeof got.latency === "number" ? got.latency : null },
    output: () => most,
    wave: (into) => analyser.getFloatTimeDomainData(into),
    spectrum: (into) => analyser.getByteFrequencyData(into),
    listen(run) {
      hear = run;
    },
    profile(p) {
      gauge.profile = p;
      gauge.floor = p.floor;
      gauge.reset();
    },
    get live() {
      return live && track.readyState === "live";
    },
    get hops() {
      return hops;
    },
    close() {
      live = false;
      hear = null;
      track.removeEventListener("ended", ended);
      stop();
      node.port.onmessage = null;
      node.port.postMessage("stop");
      node.port.close();
      try {
        tap.disconnect(node);
      } catch {
        // 장치가 이미 닫혔다.
      }
      for (const n of [source, high, analyser, node, mute]) n.disconnect();
    },
  };
}
