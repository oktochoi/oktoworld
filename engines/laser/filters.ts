/** 떨리는 좌표를 고르게 하는 네 가지 방법. 게임은 One Euro를 쓰고 나머지는 글과 실험에서 견준다. */
export interface Filter {
  /** 값 하나와 그 값을 잰 시각(초)을 넣고 고른 값을 받는다. */
  push(value: number, at: number): number;
  reset(): void;
}

export class MovingAverage implements Filter {
  private list: number[] = [];
  readonly size: number;
  constructor(size = 5) {
    this.size = size;
  }
  push(value: number) {
    this.list.push(value);
    if (this.list.length > this.size) this.list.shift();
    return this.list.reduce((a, b) => a + b, 0) / this.list.length;
  }
  reset() {
    this.list = [];
  }
}

/** 차단 주파수(Hz)와 간격(초)으로 새 값을 얼마나 받을지 정한다. */
export const smoothing = (cutoff: number, dt: number) => {
  const r = 2 * Math.PI * cutoff * dt;
  return r / (r + 1);
};

export class Ema implements Filter {
  private last = NaN;
  readonly alpha: number;
  constructor(alpha = 0.4) {
    this.alpha = alpha;
  }
  push(value: number) {
    this.last = Number.isNaN(this.last) ? value : this.last + this.alpha * (value - this.last);
    return this.last;
  }
  reset() {
    this.last = NaN;
  }
}

/** 느릴 때는 세게, 빠를 때는 약하게 거른다. Casiez, Roussel, Vogel 2012. */
export class OneEuro implements Filter {
  private value = NaN;
  private raw = 0;
  private at = 0;
  /** 고른 빠르기(1초에 얼마). 화면에서 조금 앞을 그릴 때도 쓴다. */
  speed = 0;
  readonly min: number;
  readonly beta: number;
  readonly slow: number;
  constructor(min = 1.2, beta = 0.6, slow = 1) {
    this.min = min;
    this.beta = beta;
    this.slow = slow;
  }
  push(value: number, at: number) {
    const dt = at - this.at;
    if (Number.isNaN(this.value) || dt > 0.5) {
      this.value = this.raw = value;
      this.speed = 0;
      this.at = at;
      return value;
    }
    if (dt <= 0) return this.value;
    this.at = at;
    this.speed += smoothing(this.slow, dt) * ((value - this.raw) / dt - this.speed);
    this.raw = value;
    this.value += smoothing(this.min + this.beta * Math.abs(this.speed), dt) * (value - this.value);
    return this.value;
  }
  reset() {
    this.value = NaN;
    this.speed = 0;
  }
}

/** 자리와 빠르기를 함께 짐작하는 칼만 필터. 가속도를 모르는 흔들림으로 본다. */
export class Kalman implements Filter {
  private x = NaN;
  private v = 0;
  private at = 0;
  /** 짐작의 불확실함. [자리, 함께, 빠르기] */
  private p = [1, 0, 1];
  readonly q: number;
  readonly r: number;
  constructor(q = 20, r = 0.0004) {
    this.q = q;
    this.r = r;
  }
  push(value: number, at: number) {
    if (Number.isNaN(this.x)) {
      this.x = value;
      this.at = at;
      return value;
    }
    const dt = Math.max(1e-4, at - this.at);
    this.at = at;
    const [a, b, c] = this.p;
    // 예측
    this.x += this.v * dt;
    const pa = a + 2 * dt * b + dt * dt * c + (this.q * dt ** 3) / 3;
    const pb = b + dt * c + (this.q * dt * dt) / 2;
    const pc = c + this.q * dt;
    // 고치기
    const k = pa / (pa + this.r);
    const l = pb / (pa + this.r);
    const miss = value - this.x;
    this.x += k * miss;
    this.v += l * miss;
    this.p = [(1 - k) * pa, (1 - k) * pb, pc - l * pb];
    return this.x;
  }
  reset() {
    this.x = NaN;
    this.v = 0;
    this.p = [1, 0, 1];
  }
}
