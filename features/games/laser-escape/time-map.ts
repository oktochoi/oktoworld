/**
 * 실제 시각과 판의 시각을 잇는 표. 느린 시간과 정지 때문에 두 시계는 빠르기가 다르다.
 * 카메라가 찍은 실제 시각을 넣으면 그때 판의 시각이 몇이었는지 돌려준다.
 */
export class TimeMap {
  private readonly real: number[] = [];
  private readonly play: number[] = [];
  push(real: number, play: number) {
    this.real.push(real);
    this.play.push(play);
    if (this.real.length > 90) {
      this.real.shift();
      this.play.shift();
    }
  }
  clear() {
    this.real.length = this.play.length = 0;
  }
  /** 표보다 앞선 시각이면 null이다. 표보다 뒤면 마지막 값에 머문다. */
  at(real: number): number | null {
    const n = this.real.length;
    if (!n || real < this.real[0]) return null;
    for (let i = n - 1; i >= 0; i--) {
      if (this.real[i] > real) continue;
      if (i === n - 1) return this.play[i];
      const t = (real - this.real[i]) / (this.real[i + 1] - this.real[i] || 1);
      return this.play[i] + (this.play[i + 1] - this.play[i]) * t;
    }
    return null;
  }
}
