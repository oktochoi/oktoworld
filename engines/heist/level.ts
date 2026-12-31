/** 층의 글자 지도를 읽는다. 한 칸이 1이고, x는 오른쪽 아래, y는 왼쪽 아래로 보인다(아이소메트릭). */
export type GuardKind = "watcher" | "seeker" | "sentinel" | "mirror" | "chronos";
/** 동쪽부터 45도씩. 0 → +x, 2 → +y. */
export type Way = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;
/** 켜져야 할 장치의 글자들. "ab"는 둘 다, "a|b"는 하나라도. 앞에 !를 붙이면 거꾸로다. */
export type Need = string;

export type Thing =
  | { type: "gem"; big?: boolean }
  | { type: "relic"; id: string }
  | { type: "crystal" }
  | { type: "key" }
  | { type: "check" }
  | { type: "plate"; echo?: true }
  /** secs가 있으면 그만큼 켜졌다 꺼지고, 없으면 켤 때마다 뒤집힌다. once는 한 번만. */
  | { type: "switch"; secs?: number; echo?: true; once?: true; clock?: true }
  | { type: "door"; need?: Need; latch?: true; lock?: true; secret?: true }
  | { type: "laser"; dir: number; on?: number; off?: number; phase?: number; spin?: number; need?: Need; light?: true; reach?: number; floor?: true }
  | { type: "mirror"; dir: Way; fixed?: true }
  | { type: "receiver" }
  | { type: "platform"; to: string; secs: number; wait?: number; need?: Need }
  | { type: "crate" }
  | { type: "barrier" }
  | { type: "core"; need?: Need; shield?: "beam" }
  | { type: "tip"; text: string }
  | { type: "mark" };
export interface GuardSpec {
  kind: GuardKind;
  /** 도는 자리의 글자들. 하나면 그 자리를 지킨다. */
  path: string;
  pause?: number;
  /** 서 있을 때 보는 쪽. */
  face?: Way;
  /** 서서 좌우로 돌아보는 폭(도). */
  scan?: number;
  zone?: number;
}
export interface Level {
  id: string;
  name: string;
  /** 지금 해야 할 일 한 줄. */
  goal: string;
  map: readonly string[];
  things: Readonly<Record<string, Thing>>;
  guards?: readonly GuardSpec[];
  slots: number;
  energy: number;
  /** 별 하나가 걸린 시간(초). */
  par: number;
  /** 이 이하로 되감으면 받는 표시. */
  rewinds: number;
  theme?: "gallery" | "hall" | "clock" | "vault";
  dash?: boolean;
  /** 되감을 수 없는 자리의 글자. 그 둘레 1.5칸. */
  still?: string;
}

export const WALL = 1;
export const COLUMN = 2;
export const STATUE = 3;
export const LOW = 4;
export const PIT = 5;
export const VOID = 6;
const SOLID: Record<string, number> = { "#": WALL, o: COLUMN, S: STATUE, "=": LOW, "%": LOW, "~": PIT, " ": VOID };
export interface Device {
  key: string;
  thing: Thing;
  x: number;
  y: number;
}
export interface Plan {
  level: Level;
  w: number;
  h: number;
  /** 칸마다 막는 것의 종류. 0이면 바닥. */
  cells: Uint8Array;
  /** 글자 그대로. 그리는 쪽이 카펫과 커튼, 화분을 가린다. */
  look: string[];
  devices: Device[];
  index: Map<string, number>;
  marks: Map<string, [number, number]>;
  start: [number, number];
  exit: [number, number];
  gems: number;
}
export function plan(level: Level): Plan {
  const h = level.map.length;
  const w = Math.max(...level.map.map((r) => r.length));
  const cells = new Uint8Array(w * h);
  const look: string[] = [];
  const devices: Device[] = [];
  const index = new Map<string, number>();
  const marks = new Map<string, [number, number]>();
  let start: [number, number] = [1.5, 1.5];
  let exit: [number, number] = [1.5, 1.5];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const c = level.map[y][x] ?? " ";
      const at: [number, number] = [x + 0.5, y + 0.5];
      cells[y * w + x] = SOLID[c] ?? 0;
      look.push(c);
      if (c === "@") start = at;
      else if (c === "X") exit = at;
      else if (level.things[c]) {
        const thing = level.things[c];
        marks.set(c, at);
        // 둘레가 구멍이면 구멍 위의 자리다. 움직이는 바닥의 끝점이 그렇다.
        if (thing.type === "platform" || (thing.type === "mark" && near(level.map, x, y))) {
          cells[y * w + x] = PIT;
          look[y * w + x] = "~";
        }
        // 레이저는 벽에 박혀 있다. 돌거나 바닥에 선 것만 빼고.
        else if (thing.type === "laser" && !thing.spin && !thing.floor) {
          cells[y * w + x] = WALL;
          look[y * w + x] = "#";
        }
        // 카펫 위의 장치는 카펫 위에 놓인 것으로 그린다.
        else if ([[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([i, j]) => level.map[y + j]?.[x + i] === ",").length > 1) look[y * w + x] = ",";
        if (thing.type === "mark") continue;
        index.set(c, devices.length);
        devices.push({ key: c, thing, x: at[0], y: at[1] });
      }
    }
  return { level, w, h, cells, look, devices, index, marks, start, exit, gems: devices.filter((d) => d.thing.type === "gem").length };
}
const near = (map: readonly string[], x: number, y: number) => [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([i, j]) => map[y + j]?.[x + i] === "~").length > 1;
