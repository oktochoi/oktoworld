import { DIRECTIONS, dx, dy, type Maze } from "@/engines/maze/maze";
import { DOOR_A, DOOR_B, GATE, ICE, KEY_A, KEY_B, PORTAL_A, PORTAL_B, oneWay } from "@/engines/maze/world";
import { rgba, type Rgb } from "../palette";

const TAU = Math.PI * 2;
const AMBER: Rgb = [255, 190, 84];
const CYAN: Rgb = [110, 226, 255];
const VIOLET: Rgb = [196, 140, 255];
const GREEN: Rgb = [94, 232, 170];

/** 바닥에 놓인 장치. 색이 아니라 모양으로도 구분된다. keys는 사람이 가진 열쇠, gate는 여닫이 문이 열린 정도(0~1)와 바뀌기까지 남은 비율. */
export function drawGear(c: CanvasRenderingContext2D, kind: number, cell: number, maze: Maze, x: number, y: number, s: number, now: number, keys: number, gate: { open: number; left: number }) {
  c.save();
  c.translate(x, y);
  const u = s / 2;
  if (kind === ICE) {
    const h = u + 0.5;
    c.fillStyle = "rgba(150,216,255,0.34)";
    c.fillRect(-h, -h, h * 2, h * 2);
    c.beginPath();
    for (const [ax, ay, bx, by] of [[-0.62, 0.12, 0.02, -0.6], [-0.3, 0.42, 0.44, -0.4], [0.2, 0.62, 0.62, 0.16]]) {
      c.moveTo(ax * u, ay * u);
      c.lineTo(bx * u, by * u);
    }
    c.strokeStyle = "rgba(226,246,255,0.72)";
    c.lineWidth = Math.max(1, s * 0.05);
    c.lineCap = "round";
    c.stroke();
  } else if (kind === KEY_A || kind === KEY_B) {
    const mine = (keys & (kind === KEY_A ? 1 : 2)) !== 0;
    const color = kind === KEY_A ? AMBER : CYAN;
    c.translate(0, mine ? 0 : Math.sin(now * 3) * s * 0.04);
    c.strokeStyle = rgba(color, mine ? 0.3 : 1);
    c.lineWidth = Math.max(1.6, s * 0.09);
    c.lineCap = c.lineJoin = "round";
    c.beginPath();
    c.arc(-u * 0.32, 0, u * 0.24, 0, TAU);
    c.moveTo(-u * 0.08, 0);
    c.lineTo(u * 0.56, 0);
    c.lineTo(u * 0.56, u * 0.26);
    c.moveTo(u * 0.28, 0);
    c.lineTo(u * 0.28, u * 0.2);
    c.stroke();
  } else if (kind === DOOR_A || kind === DOOR_B) {
    const open = (keys & (kind === DOOR_A ? 1 : 2)) !== 0;
    const color = kind === DOOR_A ? AMBER : CYAN;
    const across = (maze.open[cell] & 10) !== 0 && !(maze.open[cell] & 5);
    if (across) c.rotate(Math.PI / 2);
    // 열리면 양옆으로 물러난다.
    const slide = open ? 0.62 : 0;
    for (const side of [-1, 1]) {
      const left = side < 0 ? -u * 0.98 : u * slide + 1;
      const width = u * (0.98 - slide) - 1;
      c.fillStyle = rgba(color, open ? 0.35 : 0.92);
      c.fillRect(side < 0 ? left : left, -u * 0.24, width, u * 0.48);
    }
    if (!open) {
      c.fillStyle = "#0B0F1C";
      c.beginPath();
      c.arc(0, -u * 0.04, u * 0.11, 0, TAU);
      c.fill();
      c.fillRect(-u * 0.045, 0, u * 0.09, u * 0.17);
    }
  } else if (kind === PORTAL_A || kind === PORTAL_B) {
    const color = kind === PORTAL_A ? VIOLET : GREEN;
    const glow = c.createRadialGradient(0, 0, 0, 0, 0, u * 1.2);
    glow.addColorStop(0, rgba(color, 0.55));
    glow.addColorStop(1, rgba(color, 0));
    c.fillStyle = glow;
    c.fillRect(-u, -u, s, s);
    c.lineWidth = Math.max(1.4, s * 0.07);
    c.lineCap = "round";
    c.strokeStyle = rgba(color, 1);
    for (let arm = 0; arm < 3; arm++) {
      c.beginPath();
      for (let i = 0; i <= 10; i++) {
        const k = i / 10;
        const a = -now * 2.4 + (arm / 3) * TAU + k * 2.6;
        c.lineTo(Math.cos(a) * u * 0.66 * k, Math.sin(a) * u * 0.66 * k);
      }
      c.stroke();
    }
  } else if (kind === GATE) {
    const across = (maze.open[cell] & 10) !== 0 && !(maze.open[cell] & 5);
    if (across) c.rotate(Math.PI / 2);
    c.fillStyle = `rgba(255,82,111,${0.1 + 0.16 * (1 - gate.open)})`;
    c.fillRect(-u, -u, s, s);
    const reach = u * (0.16 + 0.84 * (1 - gate.open));
    // 곧 바뀔 때 깜빡인다.
    const warn = gate.left < 0.28 && Math.sin(now * 26) > 0;
    c.fillStyle = warn ? "#FFFFFF" : rgba(gate.open > 0.5 ? [150, 160, 196] : [255, 82, 111], 1);
    for (const side of [-1, 1])
      for (const row of [-0.34, 0, 0.34]) {
        const w = reach * 0.96;
        c.fillRect(side < 0 ? -u : u - w, row * u - u * 0.075, w, u * 0.15);
      }
  } else {
    const direction = oneWay(kind);
    if (direction && DIRECTIONS.includes(direction)) {
      c.rotate(Math.atan2(dy(direction), dx(direction)));
      c.lineCap = c.lineJoin = "round";
      c.lineWidth = Math.max(1.8, s * 0.1);
      for (let i = 0; i < 3; i++) {
        const k = (now * 0.9 + i / 3) % 1;
        c.strokeStyle = rgba(GREEN, Math.sin(k * Math.PI) * 0.95);
        const at = (k - 0.5) * u * 1.3;
        c.beginPath();
        c.moveTo(at - u * 0.16, -u * 0.36);
        c.lineTo(at + u * 0.16, 0);
        c.lineTo(at - u * 0.16, u * 0.36);
        c.stroke();
      }
    }
  }
  c.restore();
}
