/** 경기장을 칸으로 나누어 머문 시간을 쌓는 지도. 시간이 지나면 옛 자리는 옅어진다. */
export class Heat {
  static readonly COLS = 16;
  static readonly ROWS = 10;
  readonly cells = new Float32Array(Heat.COLS * Heat.ROWS);
  readonly halfLife: number;
  constructor(halfLife = 40) {
    this.halfLife = halfLife;
  }
  static index(x: number, y: number) {
    const col = Math.min(Heat.COLS - 1, Math.max(0, Math.floor(x * Heat.COLS)));
    const row = Math.min(Heat.ROWS - 1, Math.max(0, Math.floor(y * Heat.ROWS)));
    return row * Heat.COLS + col;
  }
  /** x, y는 0~1. seconds 동안 그 칸에 있었다. */
  add(x: number, y: number, seconds: number) {
    const keep = 0.5 ** (seconds / this.halfLife);
    for (let i = 0; i < this.cells.length; i++) this.cells[i] *= keep;
    this.cells[Heat.index(x, y)] += seconds;
  }
  get total() {
    return this.cells.reduce((a, b) => a + b, 0);
  }
  /** 가장 오래 머문 자리의 가운데와 그곳의 비율. */
  hottest() {
    let best = 0;
    this.cells.forEach((v, i) => v > this.cells[best] && (best = i));
    const total = this.total;
    return { x: ((best % Heat.COLS) + 0.5) / Heat.COLS, y: (Math.floor(best / Heat.COLS) + 0.5) / Heat.ROWS, share: total ? this.cells[best] / total : 0 };
  }
  fade(share: number, most: number) {
    const total = this.total;
    const scale = Math.min(share, total ? most / total : 0);
    for (let i = 0; i < this.cells.length; i++) this.cells[i] *= scale;
  }
}
