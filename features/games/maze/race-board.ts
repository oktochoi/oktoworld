import { EAST, NORTH, SOUTH, WEST, type Maze } from "@/engines/maze/maze";
import { WAITING } from "@/engines/maze/search";
import { ALGORITHM, EXIT, PLAYER, rgba, type Rgb } from "./palette";
import { drawCharacter } from "./draw/characters";
import type { Lane } from "./race";

const FLOOR: Rgb = [16, 21, 36];
const SAND: Rgb = [66, 56, 40];
const SWAMP: Rgb = [30, 62, 58];
const mix = (a: Rgb, b: Rgb, k: number) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k] as const;

/**
 * 경주의 한 판. 칸의 색은 미로 크기만 한 작은 그림에 찍어 한 번에 늘리고,
 * 벽은 크기가 바뀔 때만 다시 그린다. 101×101 네 판을 함께 돌려도 그리는 일이 늘지 않는다.
 */
export class RaceBoard {
  private readonly canvas: HTMLCanvasElement;
  private readonly context: CanvasRenderingContext2D;
  private readonly cells = document.createElement("canvas");
  private readonly walls = document.createElement("canvas");
  private image: ImageData | null = null;
  private maze: Maze | null = null;
  private stale = true;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.context = canvas.getContext("2d")!;
  }
  resize(width: number, height: number, ratio: number) {
    const w = Math.round(width * ratio);
    const h = Math.round(height * ratio);
    if (w === this.canvas.width && h === this.canvas.height) return;
    this.canvas.width = w;
    this.canvas.height = h;
    this.stale = true;
  }

  private build(maze: Maze, s: number) {
    const { width, height, open } = maze;
    this.maze = maze;
    this.stale = false;
    if (this.cells.width !== width || this.cells.height !== height || !this.image) {
      this.cells.width = width;
      this.cells.height = height;
      this.image = new ImageData(width, height);
    }
    const thick = Math.max(1, s * 0.17);
    const pad = Math.ceil(thick);
    this.walls.width = Math.ceil(width * s) + pad * 2;
    this.walls.height = Math.ceil(height * s) + pad * 2;
    const c = this.walls.getContext("2d")!;
    const path = new Path2D();
    const line = (x1: number, y1: number, x2: number, y2: number) => {
      path.moveTo(x1, y1);
      path.lineTo(x2, y2);
    };
    for (let cell = 0; cell < open.length; cell++) {
      const x = pad + (cell % width) * s;
      const y = pad + Math.floor(cell / width) * s;
      const bits = open[cell];
      if (!(bits & NORTH)) line(x, y, x + s, y);
      if (!(bits & WEST)) line(x, y, x, y + s);
      if (cell % width === width - 1 && !(bits & EAST)) line(x + s, y, x + s, y + s);
      if (cell >= open.length - width && !(bits & SOUTH)) line(x, y + s, x + s, y + s);
    }
    c.lineCap = "round";
    if (s > 7) {
      // 벽의 옆면. 한 겹 아래로 내려 그려 높이가 보이게 한다.
      c.save();
      c.translate(0, thick * 0.55);
      c.strokeStyle = "#080B16";
      c.lineWidth = thick * 1.15;
      c.stroke(path);
      c.restore();
    }
    c.strokeStyle = s > 7 ? "#3A476B" : "#46547C";
    c.lineWidth = thick;
    c.stroke(path);
    if (s > 11) {
      c.save();
      c.translate(0, -thick * 0.22);
      c.strokeStyle = "rgba(142,164,222,0.4)";
      c.lineWidth = Math.max(1, thick * 0.22);
      c.stroke(path);
      c.restore();
    }
  }

  draw(maze: Maze, lane: Lane, steps: number, time: number) {
    const { context: c, canvas } = this;
    if (!canvas.width) return;
    const { width, height } = maze;
    const s = Math.min((canvas.width - 8) / (width + 0.4), (canvas.height - 8) / (height + 0.4));
    if (this.stale || this.maze !== maze) this.build(maze, s);
    const { search, order } = lane;
    const { color, look } = ALGORITHM[lane.algorithm];
    const { data } = this.image!;
    // 방금 본 칸은 밝고, 오래전에 본 칸은 가라앉는다.
    const fade = Math.max(14, order.length / 9);
    const old = mix(FLOOR, color, 0.34);
    for (let cell = 0; cell < order.length; cell++) {
      const base = maze.cost[cell] === 2 ? SAND : maze.cost[cell] === 4 ? SWAMP : FLOOR;
      const rgb = order[cell] >= 0 ? mix(maze.cost[cell] > 1 ? mix(old, base, 0.4) : old, color, search.done ? 0.08 : 0.62 * Math.exp(-(steps - order[cell]) / fade)) : search.state[cell] === WAITING ? mix(base, [255, 255, 255], 0.42) : base;
      const i = cell * 4;
      data[i] = rgb[0];
      data[i + 1] = rgb[1];
      data[i + 2] = rgb[2];
      data[i + 3] = 255;
    }
    this.cells.getContext("2d")!.putImageData(this.image!, 0, 0);
    const ox = (canvas.width - width * s) / 2;
    const oy = (canvas.height - height * s) / 2;
    c.clearRect(0, 0, canvas.width, canvas.height);
    c.imageSmoothingEnabled = false;
    c.drawImage(this.cells, ox, oy, width * s, height * s);
    const at = (cell: number) => [ox + ((cell % width) + 0.5) * s, oy + (Math.floor(cell / width) + 0.5) * s] as const;

    // 지금 살펴보는 칸의 빛.
    if (!search.done && search.current >= 0) {
      const [x, y] = at(search.current);
      const r = Math.max(9, s * 2.3);
      const glow = c.createRadialGradient(x, y, 0, x, y, r);
      glow.addColorStop(0, rgba(color, 0.85));
      glow.addColorStop(1, rgba(color, 0));
      c.fillStyle = glow;
      c.fillRect(x - r, y - r, r * 2, r * 2);
    }
    const pad = Math.ceil(Math.max(1, s * 0.17));
    c.drawImage(this.walls, ox - pad, oy - pad);

    const [gx, gy] = at(maze.goal);
    const beat = Math.max(4, s * 0.34) * (1 + 0.12 * Math.sin(time * 4));
    c.lineWidth = Math.max(1.5, s * 0.1);
    c.strokeStyle = rgba(EXIT, 1);
    c.beginPath();
    c.arc(gx, gy, beat, 0, Math.PI * 2);
    c.stroke();
    c.fillStyle = rgba(EXIT, 0.35);
    c.fill();
    const [sx, sy] = at(maze.start);
    c.fillStyle = rgba(PLAYER, 1);
    c.beginPath();
    c.arc(sx, sy, Math.max(2.5, s * 0.18), 0, Math.PI * 2);
    c.fill();

    const { path } = search;
    let head = maze.start;
    let heading = 0;
    let [hx, hy] = [sx, sy];
    if (path.length > 1) {
      const until = Math.min(path.length - 1, lane.walked);
      const whole = Math.floor(until);
      head = path[whole];
      [hx, hy] = at(head);
      if (whole + 1 < path.length) {
        const [nx, ny] = at(path[whole + 1]);
        heading = Math.atan2(ny - hy, nx - hx);
        hx += (nx - hx) * (until - whole);
        hy += (ny - hy) * (until - whole);
      }
      c.lineJoin = c.lineCap = "round";
      c.beginPath();
      c.moveTo(sx, sy);
      for (let i = 1; i <= whole; i++) c.lineTo(...at(path[i]));
      c.lineTo(hx, hy);
      c.strokeStyle = "rgba(8,11,20,0.75)";
      c.lineWidth = Math.max(3.5, s * 0.36);
      c.stroke();
      c.strokeStyle = "#FFFFFF";
      c.lineWidth = Math.max(1.8, s * 0.17);
      c.stroke();
    } else if (lane.algorithm === "dfs" || lane.algorithm === "random") {
      // 한 칸씩 옮겨 다니는 탐색은 캐릭터가 직접 걷는다.
      if (search.current >= 0) [hx, hy] = at(search.current);
    }
    const moving = path.length > 1 && lane.walked < path.length - 1;
    drawCharacter(c, look, color, { x: hx, y: hy, r: Math.max(7 * (devicePixelRatio > 1 ? 1.5 : 1), s * 0.34), heading, speed: moving ? 0.6 : 0, stride: lane.walked % 1, time, mood: search.done ? (path.length ? (moving ? undefined : "happy") : "sad") : "think" });
  }
}
