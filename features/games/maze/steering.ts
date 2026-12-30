import { DIRECTIONS, degree, opposite, type Direction, type Maze } from "../../../engines/maze/maze.ts";

/** 누른 방향을 이만큼(초) 기억한다. 갈림길에 닿기 조금 전에 눌러도 먹힌다. */
const BUFFER = 0.32;

/**
 * 손과 캐릭터 사이. 키보드와 방향키, 조이스틱은 누르는 동안 가고(hold),
 * 스와이프는 한 번 밀면 벽이나 갈림길까지 달린다(swipe).
 */
export class Steering {
  /** 누르고 있는 방향. 나중에 누른 것이 뒤에 온다. */
  private held: Direction[] = [];
  private tapped: Direction | 0 = 0;
  private tappedAt = -1;
  private run: Direction | 0 = 0;
  private wanted: Direction | 0 = 0;

  press(direction: Direction, time: number) {
    this.run = this.wanted = 0;
    this.held = [...this.held.filter((item) => item !== direction), direction];
    this.tapped = direction;
    this.tappedAt = time;
  }
  release(direction: Direction) {
    this.held = this.held.filter((item) => item !== direction);
  }
  swipe(direction: Direction) {
    this.held = [];
    this.tapped = 0;
    if (this.run) this.wanted = direction;
    else this.run = direction;
  }
  clear() {
    this.held = [];
    this.tapped = this.run = this.wanted = 0;
  }

  /** 칸 가운데에서 어디로 갈지. 갈 곳이 없으면 0. */
  choose(maze: Maze, cell: number, facing: Direction, time: number, passable: (direction: Direction) => boolean = () => true): Direction | 0 {
    const free = (direction: Direction | 0) => direction !== 0 && (maze.open[cell] & direction) !== 0 && passable(direction);
    if (this.tapped && time - this.tappedAt > BUFFER) this.tapped = 0;
    if (free(this.tapped)) {
      const go = this.tapped;
      this.tapped = 0;
      return go;
    }
    for (let i = this.held.length - 1; i >= 0; i--) if (free(this.held[i])) return this.held[i];
    if (free(this.wanted)) {
      this.run = this.wanted;
      this.wanted = 0;
      return this.run;
    }
    if (!this.run) return 0;
    // 여닫이 문이 닫혀 있으면 열릴 때까지 그 방향을 기억한다.
    if (maze.open[cell] & this.run && !passable(this.run)) return 0;
    if (free(this.run)) return this.run;
    // 외길이 꺾이면 따라 돈다. 갈림길과 막다른 길에서는 멈춰서 사람이 정하게 한다.
    const bits = maze.open[cell];
    if (degree(bits) === 2) {
      const on = DIRECTIONS.find((direction) => bits & direction && direction !== opposite(facing));
      if (on && free(on)) return (this.run = on);
    }
    this.run = this.wanted = 0;
    return 0;
  }

  /** 칸과 칸 사이에서 바로 돌아설지. 갇힌 느낌이 들지 않게 언제나 되돌아갈 수 있다. */
  turnsBack(facing: Direction) {
    const back = opposite(facing);
    if (this.held.length) return this.held[this.held.length - 1] === back && !this.held.includes(facing);
    if (this.wanted === back) {
      this.run = back;
      this.wanted = 0;
      return true;
    }
    return this.run === back;
  }
}
