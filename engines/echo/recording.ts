/** 한 걸음마다 적는 표시. */
export const DASHING = 1;

/** 정해진 길이의 움직임. 한 번 만들어 두고 그대로 되풀이한다. */
export class Recording {
  readonly x: Float32Array;
  readonly y: Float32Array;
  readonly flags: Uint8Array;
  readonly length: number;
  /** 첫 표본을 적은 시각(걸음 번호). */
  readonly from: number;
  constructor(length: number, from: number) {
    this.length = length;
    this.from = from;
    this.x = new Float32Array(length);
    this.y = new Float32Array(length);
    this.flags = new Uint8Array(length);
  }
  write(i: number, x: number, y: number, flags: number) {
    this.x[i] = x;
    this.y[i] = y;
    this.flags[i] = flags;
  }
}

export class Echo {
  /** 몇 번째 분신인가. 1부터. */
  readonly id: number;
  readonly tape: Recording;
  /** 지금 읽는 자리. 시간이 느려지면 정수 사이에 놓인다. */
  phase = 0;
  x: number;
  y: number;
  /** 한 걸음 전의 자리. 처음으로 돌아간 걸음에서는 지금 자리와 같다. */
  px: number;
  py: number;
  /** 0이 될 때까지 부딪히지 않는다. */
  protect: number;
  armed = false;
  grace = 0;
  near = false;
  /** 이번에 스치는 동안 가장 가까웠던 틈. */
  gap = 0;
  loops = 0;

  constructor(id: number, tape: Recording, protect: number) {
    this.id = id;
    this.tape = tape;
    this.protect = protect;
    this.x = this.px = tape.x[0];
    this.y = this.py = tape.y[0];
  }

  /** rate만큼 읽는 자리를 옮긴다. 끝에 닿아 처음으로 돌아갔으면 true. 마지막과 처음을 잇지 않는다. */
  advance(rate: number, protect: number) {
    const { tape } = this;
    this.phase += rate;
    if (this.phase >= tape.length) {
      this.phase -= tape.length;
      this.loops++;
      this.protect = protect;
      sample(tape, this.phase, this);
      this.px = this.x;
      this.py = this.y;
      return true;
    }
    this.px = this.x;
    this.py = this.y;
    sample(tape, this.phase, this);
    return false;
  }
  /** ahead 걸음 뒤까지 대시가 시작되는가. */
  tells(ahead: number) {
    const from = Math.floor(this.phase);
    const { flags, length } = this.tape;
    for (let i = from; i < Math.min(length, from + ahead); i++) if (flags[i] & DASHING) return true;
    return false;
  }
  get dashing() {
    return (this.tape.flags[Math.floor(this.phase)] & DASHING) !== 0;
  }
  /** 지금 보이는 모습이 기록된 시각. */
  get recordedAt() {
    return this.tape.from + this.phase;
  }
}

/** 표본 사이를 곧게 잇는다. 양 끝을 넘으면 끝 표본에 머문다. */
export function sample(tape: Recording, phase: number, out: { x: number; y: number }) {
  const last = tape.length - 1;
  const at = phase < 0 ? 0 : phase > last ? last : phase;
  const i = Math.floor(at);
  const t = at - i;
  const j = i < last ? i + 1 : i;
  out.x = tape.x[i] + (tape.x[j] - tape.x[i]) * t;
  out.y = tape.y[i] + (tape.y[j] - tape.y[i]) * t;
  return out;
}
