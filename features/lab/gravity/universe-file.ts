import { KINDS, World, type BodyInput, type BodyKind } from "../../../engines/gravity/world.ts";
import type { View } from "./presets.ts";

/** 저장 파일의 형식. 모양이 바뀌면 VERSION을 올리고 예전 것을 읽는 길을 남긴다. */
export const VERSION = 1;
export const MAX_BODIES = 1000;
export const MAX_FILE_BYTES = 600_000;
/** 주소에 담을 수 있는 천체 수. 넘으면 파일로 나눈다. */
export const MAX_SHARED = 32;
const LIMIT = 1e6;
const MAX_NAME = 24;

export interface Universe {
  version: number;
  name: string;
  time: number;
  view: View;
  bodies: BodyInput[];
}

export type ReadResult = { ok: true; universe: Universe } | { ok: false; reason: string };

const round = (value: number, digits = 5) => Number(value.toPrecision(digits + 3));

export function toUniverse(world: World, view: View, name: string): Universe {
  const bodies: BodyInput[] = [];
  for (let i = 0; i < world.count; i++) {
    const { kind, mass, radius, x, y, vx, vy, name: label, seed, hue, spin, angle, ring } = world.read(i);
    bodies.push({
      kind,
      mass: round(mass),
      radius: round(radius),
      x: round(x),
      y: round(y),
      vx: round(vx),
      vy: round(vy),
      seed: round(seed, 2),
      hue: round(hue, 2),
      spin: round(spin, 2),
      angle: round(angle % (Math.PI * 2), 2),
      ...(label && { name: label }),
      ...(ring && { ring }),
    });
  }
  return { version: VERSION, name: name.slice(0, MAX_NAME), time: round(world.time), view, bodies };
}

export const cleanName = (value: unknown, fallback: string) => {
  if (typeof value !== "string") return fallback;
  // 제어 문자를 빼고 길이를 줄인다. 화면에는 React가 글자로만 넣는다.
  const text = value.replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, MAX_NAME);
  return text || fallback;
};

const isNumber = (value: unknown, min: number, max: number): value is number =>
  typeof value === "number" && Number.isFinite(value) && value >= min && value <= max;

function readBody(value: unknown): BodyInput | null {
  if (typeof value !== "object" || value === null) return null;
  const body = value as Record<string, unknown>;
  if (!KINDS.includes(body.kind as BodyKind)) return null;
  if (!isNumber(body.mass, 1e-6, 1e6) || !isNumber(body.radius, 0.05, 2000)) return null;
  for (const key of ["x", "y"]) if (!isNumber(body[key], -LIMIT, LIMIT)) return null;
  const optional = (key: string, min: number, max: number, fallback: number) =>
    isNumber(body[key], min, max) ? (body[key] as number) : fallback;
  const name = cleanName(body.name, "");
  return {
    kind: body.kind as BodyKind,
    mass: body.mass,
    radius: body.radius,
    x: body.x as number,
    y: body.y as number,
    vx: optional("vx", -1e5, 1e5, 0),
    vy: optional("vy", -1e5, 1e5, 0),
    seed: optional("seed", 0, 1, 0.5),
    hue: optional("hue", -1, 1, 0),
    spin: optional("spin", -50, 50, 0.3),
    angle: optional("angle", -100, 100, 0),
    ...(name && { name }),
    ...(body.ring === true && { ring: true }),
  };
}

/** 밖에서 들어온 값은 무엇이든 될 수 있다고 보고 하나씩 확인한다. */
export function readUniverse(value: unknown): ReadResult {
  if (typeof value !== "object" || value === null) return { ok: false, reason: "우주 파일이 아니에요." };
  const data = value as Record<string, unknown>;
  if (typeof data.version !== "number" || !Array.isArray(data.bodies)) {
    return { ok: false, reason: "우주 파일이 아니에요." };
  }
  if (data.version > VERSION) return { ok: false, reason: "더 새로운 버전에서 만든 파일이에요." };
  if (data.bodies.length > MAX_BODIES) {
    return { ok: false, reason: `천체가 ${MAX_BODIES.toLocaleString("ko-KR")}개를 넘어요.` };
  }
  const bodies: BodyInput[] = [];
  for (const item of data.bodies) {
    const body = readBody(item);
    if (!body) return { ok: false, reason: "천체의 값이 올바르지 않아요." };
    bodies.push(body);
  }
  const view = (typeof data.view === "object" && data.view !== null ? data.view : {}) as Record<string, unknown>;
  return {
    ok: true,
    universe: {
      version: VERSION,
      name: cleanName(data.name, "이름 없는 우주"),
      time: isNumber(data.time, 0, 1e9) ? data.time : 0,
      view: {
        x: isNumber(view.x, -LIMIT, LIMIT) ? view.x : 0,
        y: isNumber(view.y, -LIMIT, LIMIT) ? view.y : 0,
        span: isNumber(view.span, 1, 1e5) ? view.span : 420,
      },
      bodies,
    },
  };
}

export function parseUniverse(text: string): ReadResult {
  if (text.length > MAX_FILE_BYTES) return { ok: false, reason: "파일이 너무 커요." };
  try {
    return readUniverse(JSON.parse(text));
  } catch {
    return { ok: false, reason: "JSON 파일을 읽지 못했어요." };
  }
}

/** 작은 우주를 주소 뒤(#u=)에 담는다. #뒤의 글자는 서버로 가지 않는다. */
export function encodeShared(universe: Universe): string | null {
  if (universe.bodies.length === 0 || universe.bodies.length > MAX_SHARED) return null;
  const { name, time, view, bodies } = universe;
  const short = (value: number | undefined) => Number((value ?? 0).toPrecision(5));
  const packed = [
    VERSION,
    name,
    short(time),
    [view.x, view.y, view.span].map(short),
    bodies.map((b) => [
      KINDS.indexOf(b.kind),
      ...[b.mass, b.radius, b.x, b.y, b.vx, b.vy, b.seed, b.hue, b.spin].map(short),
      b.ring ? 1 : 0,
      b.name ?? "",
    ]),
  ];
  const bytes = new TextEncoder().encode(JSON.stringify(packed));
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function decodeShared(code: string): ReadResult {
  const broken: ReadResult = { ok: false, reason: "공유 주소가 잘렸거나 올바르지 않아요." };
  if (code.length > 12_000 || !/^[\w-]+$/.test(code)) return broken;
  try {
    const binary = atob(code.replace(/-/g, "+").replace(/_/g, "/"));
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    const [version, name, time, view, bodies] = JSON.parse(new TextDecoder().decode(bytes));
    return readUniverse({
      version,
      name,
      time,
      view: { x: view[0], y: view[1], span: view[2] },
      bodies: bodies.map((b: unknown[]) => ({
        kind: KINDS[b[0] as number],
        mass: b[1],
        radius: b[2],
        x: b[3],
        y: b[4],
        vx: b[5],
        vy: b[6],
        seed: b[7],
        hue: b[8],
        spin: b[9],
        ring: b[10] === 1,
        name: b[11],
      })),
    });
  } catch {
    return broken;
  }
}
