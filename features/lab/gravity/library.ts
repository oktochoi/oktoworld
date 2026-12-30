import { readUniverse, type Universe } from "./universe-file.ts";

/** 이 브라우저에만 남는 저장 목록. */
export interface SavedUniverse {
  id: string;
  savedAt: number;
  /** 작은 미리보기 그림(data URL). */
  picture: string;
  universe: Universe;
}

const KEY = "okto-gravity-universes";
const MAX_SAVES = 24;

export function listSaves(): SavedUniverse[] {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    if (!Array.isArray(raw)) return [];
    return raw.flatMap((item) => {
      const result = readUniverse(item?.universe);
      if (!result.ok || typeof item.id !== "string") return [];
      const picture = typeof item.picture === "string" && item.picture.startsWith("data:image/") ? item.picture : "";
      return [{ id: item.id, savedAt: Number(item.savedAt) || 0, picture, universe: result.universe }];
    });
  } catch {
    return [];
  }
}

function write(saves: SavedUniverse[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(saves));
    return true;
  } catch {
    return false;
  }
}

export type SaveError = "full" | "storage";

export function addSave(universe: Universe, picture: string): SaveError | null {
  const saves = listSaves();
  if (saves.length >= MAX_SAVES) return "full";
  const id = `${Date.now().toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`;
  return write([{ id, savedAt: Date.now(), picture, universe }, ...saves]) ? null : "storage";
}

export function renameSave(id: string, name: string) {
  return write(listSaves().map((save) => (save.id === id ? { ...save, universe: { ...save.universe, name } } : save)));
}

export function removeSave(id: string) {
  return write(listSaves().filter((save) => save.id !== id));
}

const LEVELS_KEY = "okto-gravity-levels";

/** 챌린지마다 깬 단계. */
export function readLevels(): Record<string, number> {
  try {
    const raw = JSON.parse(localStorage.getItem(LEVELS_KEY) ?? "{}");
    return Object.fromEntries(
      Object.entries(raw ?? {}).filter((entry): entry is [string, number] => Number.isInteger(entry[1]) && (entry[1] as number) > 0),
    );
  } catch {
    return {};
  }
}

export function saveLevel(id: string, level: number) {
  const levels = readLevels();
  if ((levels[id] ?? 0) >= level) return levels;
  const next = { ...levels, [id]: level };
  try {
    localStorage.setItem(LEVELS_KEY, JSON.stringify(next));
  } catch {
    // 저장 공간을 쓸 수 없으면 이번 방문 동안만 기억한다.
  }
  return next;
}
