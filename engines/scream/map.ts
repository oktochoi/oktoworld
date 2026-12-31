import type { Random } from "../random.ts";

/** 한 칸이 1.25m쯤인 지하 3층. 벽도 한 칸을 차지한다. y는 남쪽으로 커진다. */
export const W = 40;
export const H = 29;
export type RoomId = "office" | "storage" | "lockers" | "cooling" | "lab" | "generator" | "exit" | "lift" | "west" | "east" | "north" | "south" | "pipes" | "shaft";
export interface Room {
  id: RoomId;
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
  /** 천장 높이. 배관 통로는 낮다. */
  tall: number;
}
const room = (id: RoomId, name: string, x: number, y: number, w: number, h: number, tall = 2.7): Room => ({ id, name, x, y, w, h, tall });
export const ROOMS: readonly Room[] = [
  room("office", "경비실", 2, 2, 9, 7),
  room("storage", "자재 창고", 2, 20, 9, 8, 3.2),
  room("lockers", "탈의실", 15, 11, 7, 7),
  room("cooling", "냉각실", 15, 22, 7, 6, 3),
  room("lab", "청음 연구실", 26, 2, 12, 9, 3),
  room("generator", "발전기실", 26, 19, 12, 9, 3.4),
  room("exit", "승강기 앞", 15, 3, 7, 4, 3),
  room("lift", "승강기", 17, 1, 3, 2, 2.5),
  room("west", "서쪽 복도", 12, 4, 2, 21),
  room("east", "동쪽 복도", 23, 4, 2, 21),
  room("north", "북쪽 복도", 14, 8, 9, 2),
  room("south", "남쪽 복도", 14, 19, 9, 2),
  room("pipes", "서쪽 배관 통로", 5, 10, 2, 9, 2.1),
  room("shaft", "동쪽 배관 통로", 30, 12, 2, 6, 2.1),
];
export const roomOf = (id: RoomId) => ROOMS.find((r) => r.id === id)!;

export type Lock = "none" | "card" | "power" | "lift";
export type DoorId = "office" | "office2" | "storage" | "storage2" | "lockersN" | "lockersS" | "cooling" | "lab" | "lab2" | "generator" | "generator2" | "gate" | "lift";
export interface Door {
  id: DoorId;
  /** 문이 막는 칸. 나란한 칸이 여럿일 수 있다. */
  cells: readonly [number, number][];
  /** x면 문짝이 동서로 놓여 남북으로 지나간다. */
  along: "x" | "y";
  lock: Lock;
  /** 처음에 열려 있는지. */
  open: boolean;
}
const door = (id: DoorId, x: number, y: number, along: "x" | "y", lock: Lock = "none", open = false, wide = 1): Door => ({ id, cells: Array.from({ length: wide }, (_, i): [number, number] => (along === "x" ? [x + i, y] : [x, y + i])), along, lock, open });
export const DOORS: readonly Door[] = [
  door("office", 11, 5, "y"),
  door("office2", 6, 9, "x"),
  door("storage", 11, 22, "y"),
  door("storage2", 6, 19, "x", "none", true),
  door("lockersN", 18, 10, "x"),
  door("lockersS", 17, 18, "x", "none", true),
  door("cooling", 18, 21, "x"),
  door("lab", 25, 6, "y", "card"),
  door("lab2", 31, 11, "x"),
  door("generator", 25, 22, "y", "card"),
  door("generator2", 31, 18, "x"),
  door("gate", 17, 7, "x", "power", false, 3),
  door("lift", 17, 3, "x", "lift", false, 3),
];
// 승강기 문은 방 안쪽 가장자리의 줄에 선다.

export const at = (x: number, y: number) => y * W + x;
export const cellOf = (x: number, y: number) => at(Math.floor(x), Math.floor(y));
export const centerOf = (cell: number): [number, number] => [(cell % W) + 0.5, Math.floor(cell / W) + 0.5];

/** 가구. 발자리(칸 단위, 소수 가능)와 도는 방향. 모양은 화면 쪽에서 같은 이름으로 만든다. */
export type PropId = "desk" | "console" | "chair" | "cabinet" | "shelf" | "crates" | "locker" | "bench" | "bed" | "tank" | "hood" | "cart" | "engine" | "panel" | "barrel" | "pump" | "coil" | "counter" | "sofa" | "rubble" | "pallet" | "duct" | "sink";
export interface Prop {
  id: PropId;
  x: number;
  y: number;
  w: number;
  h: number;
  /** 0 남쪽을 봄, 1 서쪽, 2 북쪽, 3 동쪽. */
  turn: 0 | 1 | 2 | 3;
  /** 넘어 볼 수 있는 높이. */
  tall: number;
  /** 사라졌다 나타나는 연출에 쓸 수 있는 가구. */
  loose?: boolean;
}
const prop = (id: PropId, x: number, y: number, w: number, h: number, turn: 0 | 1 | 2 | 3, tall: number, loose = false): Prop => ({ id, x, y, w, h, turn, tall, loose });
export const PROPS: readonly Prop[] = [
  // 경비실
  prop("console", 3, 2, 4, 1, 0, 1.3), prop("desk", 2, 5.4, 1.1, 2.2, 3, 0.8), prop("cabinet", 8.4, 2, 0.8, 0.7, 0, 1.6), prop("cabinet", 9.25, 2, 0.8, 0.7, 0, 1.6), prop("sofa", 7.6, 7.9, 2.4, 1, 2, 0.8), prop("chair", 4.6, 3.3, 0.7, 0.7, 2, 0.9, true),
  // 자재 창고
  prop("shelf", 2, 20.2, 0.9, 3.4, 3, 2.4), prop("shelf", 2, 24.2, 0.9, 3.4, 3, 2.4), prop("shelf", 4.7, 23.2, 0.9, 3.2, 3, 2.4), prop("shelf", 7.4, 23.6, 0.9, 3.2, 1, 2.4), prop("crates", 8.9, 26.3, 1.8, 1.5, 2, 1.5), prop("pallet", 8.3, 20.1, 1.8, 1.2, 0, 1), prop("barrel", 10.1, 24, 0.75, 0.75, 0, 1), prop("cart", 4, 21.2, 1.4, 0.8, 0, 1, true),
  // 탈의실
  prop("locker", 15, 11.2, 0.8, 2.6, 3, 1.9), prop("locker", 15, 14.6, 0.8, 2.6, 3, 1.9), prop("locker", 21.2, 11.4, 0.8, 2.6, 1, 1.9), prop("bench", 17.9, 13, 0.6, 2.8, 0, 0.5), prop("sink", 20.2, 17.2, 1.7, 0.7, 2, 1),
  // 냉각실
  prop("pump", 15, 25.4, 2.2, 2.3, 0, 1.6), prop("coil", 19.6, 25.5, 2.3, 2.2, 0, 2.2), prop("barrel", 15.1, 22.2, 0.75, 0.75, 0, 1), prop("barrel", 15.9, 22.1, 0.75, 0.75, 0, 1), prop("rubble", 20.5, 22, 1.4, 1, 0, 0.6),
  // 연구실
  prop("counter", 26.6, 2, 5, 0.9, 0, 1), prop("hood", 32, 2, 2.4, 1.1, 0, 2.3), prop("tank", 35.6, 3, 1.7, 1.7, 0, 2.5), prop("tank", 35.6, 6.2, 1.7, 1.7, 0, 2.5), prop("bed", 28.2, 5.5, 1.1, 2.4, 0, 0.9), prop("counter", 31.6, 5.6, 1.1, 2.6, 0, 1), prop("cabinet", 37.2, 9.6, 0.8, 1.2, 1, 1.9), prop("chair", 30.3, 4, 0.7, 0.7, 1, 0.9, true), prop("locker", 26, 8.3, 0.8, 2.6, 3, 1.9),
  // 발전기실
  prop("engine", 29.6, 22, 4.4, 2.3, 0, 2.1), prop("panel", 26.4, 19, 2.8, 0.7, 0, 2), prop("panel", 37.3, 21, 0.7, 2.8, 1, 2), prop("barrel", 36.9, 26.9, 0.75, 0.75, 0, 1), prop("barrel", 36.1, 27.1, 0.75, 0.75, 0, 1), prop("crates", 26.1, 26.3, 1.8, 1.5, 2, 1.5), prop("locker", 32.4, 27.2, 2.6, 0.8, 2, 1.9), prop("cart", 34.6, 20, 1.4, 0.8, 0, 1, true),
  // 승강기 앞과 복도
  prop("sofa", 15, 4.6, 0.9, 2, 3, 0.8), prop("cabinet", 21.3, 5.6, 0.7, 0.9, 1, 1.2),
  prop("duct", 12, 13.2, 0.7, 1.1, 0, 0.7), prop("crates", 24.05, 14.1, 0.95, 1.3, 1, 1.2), prop("barrel", 12.1, 24.1, 0.75, 0.75, 0, 1), prop("cart", 14.4, 8.05, 1.4, 0.7, 0, 1, true), prop("rubble", 23, 24, 1.1, 1, 0, 0.5), prop("locker", 24.2, 17, 0.8, 1.7, 1, 1.9), prop("bench", 19.8, 20.35, 1.9, 0.55, 0, 0.5),
];

/** 물건이 놓일 수 있는 자리. 모두 손이 닿는 가구 위나 바닥이다. */
export interface Spot {
  id: string;
  room: RoomId;
  x: number;
  y: number;
  z: number;
}
const spot = (id: string, room: RoomId, x: number, y: number, z: number): Spot => ({ id, room, x, y, z });
export const SPOTS: readonly Spot[] = [
  spot("office-desk", "office", 2.75, 6.1, 0.82), spot("office-console", "office", 6.6, 2.75, 0.84), spot("office-sofa", "office", 9.3, 8, 0.46), spot("office-floor", "office", 9.6, 3.4, 0.03),
  spot("storage-a", "storage", 2.6, 21.4, 0.95), spot("storage-b", "storage", 5.3, 24.8, 0.95), spot("storage-c", "storage", 7.8, 25.4, 0.95), spot("storage-d", "storage", 8.9, 20.8, 0.78), spot("storage-e", "storage", 2.6, 26.4, 0.95),
  spot("lockers-a", "lockers", 18.2, 13.8, 0.5), spot("lockers-b", "lockers", 20.7, 17.4, 0.9), spot("lockers-c", "lockers", 20.6, 15, 0.03), spot("lockers-d", "lockers", 18.2, 15.2, 0.5),
  spot("cooling-a", "cooling", 18.3, 26.8, 0.03), spot("cooling-b", "cooling", 16.3, 22.5, 0.98), spot("cooling-c", "cooling", 20, 23.5, 0.03),
  spot("lab-a", "lab", 27.6, 2.6, 0.96), spot("lab-b", "lab", 30.6, 2.6, 0.96), spot("lab-c", "lab", 32.1, 6.4, 0.96), spot("lab-d", "lab", 28.7, 6.6, 0.82), spot("lab-e", "lab", 34.4, 8.8, 0.03), spot("lab-f", "lab", 36.6, 9, 0.03),
  spot("generator-a", "generator", 35.2, 20.5, 0.82), spot("generator-b", "generator", 27, 25.6, 0.03), spot("generator-c", "generator", 36, 25.4, 0.03),
  spot("west-a", "west", 12.4, 11.6, 0.03), spot("north-a", "north", 15.1, 8.4, 0.82), spot("south-a", "south", 20.6, 20.6, 0.5), spot("east-a", "east", 24.5, 10.4, 0.03), spot("pipes-a", "pipes", 5.6, 14.6, 0.03), spot("shaft-a", "shaft", 30.6, 15, 0.03),
];
/** 숨는 자리. 문 앞에 서서 들어간다. */
export interface Hide {
  id: number;
  x: number;
  y: number;
  /** 밖을 내다보는 방향(라디안, 북쪽이 0이고 동쪽으로 커진다). */
  face: number;
}
export const HIDES: readonly Hide[] = PROPS.filter((p) => p.id === "locker").map((p, id) => {
  const [cx, cy] = [p.x + p.w / 2, p.y + p.h / 2];
  const face = [Math.PI, -Math.PI / 2, 0, Math.PI / 2][p.turn];
  return { id, x: cx, y: cy, face };
});

export interface Facility {
  /** 1이면 벽. */
  wall: Uint8Array;
  /** 칸마다 방의 번호. 벽은 -1. */
  room: Int8Array;
  /** 칸마다 문의 번호. 없으면 -1. */
  door: Int8Array;
  /** 가구 때문에 괴물이 지나갈 수 없는 칸. */
  blocked: Uint8Array;
}
export function buildFacility(): Facility {
  const wall = new Uint8Array(W * H).fill(1);
  const rooms = new Int8Array(W * H).fill(-1);
  const doors = new Int8Array(W * H).fill(-1);
  const blocked = new Uint8Array(W * H);
  ROOMS.forEach((r, i) => {
    for (let y = r.y; y < r.y + r.h; y++)
      for (let x = r.x; x < r.x + r.w; x++) {
        wall[at(x, y)] = 0;
        rooms[at(x, y)] = i;
      }
  });
  DOORS.forEach((d, i) => {
    for (const [x, y] of d.cells) {
      wall[at(x, y)] = 0;
      doors[at(x, y)] = i;
      if (rooms[at(x, y)] < 0) rooms[at(x, y)] = ROOMS.findIndex((r) => (d.along === "x" ? x >= r.x && x < r.x + r.w && (y === r.y - 1 || y === r.y + r.h) : y >= r.y && y < r.y + r.h && (x === r.x - 1 || x === r.x + r.w)));
    }
  });
  // 칸의 가운데에 몸이 들어갈 수 없으면 막힌 칸이다.
  for (let cell = 0; cell < W * H; cell++) {
    const [x, y] = centerOf(cell);
    if (PROPS.some((p) => x > p.x - 0.3 && x < p.x + p.w + 0.3 && y > p.y - 0.3 && y < p.y + p.h + 0.3)) blocked[cell] = 1;
  }
  return { wall, room: rooms, door: doors, blocked };
}
export const facility = buildFacility();
export const roomAt = (x: number, y: number): Room | null => {
  const i = facility.room[cellOf(x, y)] ?? -1;
  return i < 0 ? null : ROOMS[i];
};
export const pick = <T>(random: Random, list: readonly T[]) => list[Math.floor(random() * list.length)];
