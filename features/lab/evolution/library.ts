import type { Creature } from "../../../engines/evolution/creature.ts";
import { readCreature, readExperiment, type Experiment } from "./experiment-file.ts";

/** 이 브라우저에만 남는 저장 목록. */
export interface Saved {
  id: string;
  savedAt: number;
  experiment: Experiment;
}
const KEY = "okto-evolution-experiments";
const CREATURES_KEY = "okto-evolution-creatures";
const LEVELS_KEY = "okto-evolution-levels";
export const MAX_SAVES = 20;

const load = (key: string): unknown => {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null");
  } catch {
    return null;
  }
};
const store = (key: string, value: unknown) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
};
const items = (key: string): Record<string, unknown>[] => {
  const raw = load(key);
  return Array.isArray(raw) ? raw.filter((item) => typeof item === "object" && item !== null) : [];
};
const newId = () => `${Date.now().toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`;

export const listSaves = (): Saved[] =>
  items(KEY).flatMap((item) => {
    const result = readExperiment(item.experiment);
    return result.ok && typeof item.id === "string" ? [{ id: item.id, savedAt: Number(item.savedAt) || 0, experiment: result.experiment }] : [];
  });
export function addSave(experiment: Experiment): "full" | "storage" | null {
  const saves = listSaves();
  if (saves.length >= MAX_SAVES) return "full";
  return store(KEY, [{ id: newId(), savedAt: Date.now(), experiment }, ...saves]) ? null : "storage";
}
export const removeSave = (id: string) => store(KEY, listSaves().filter((save) => save.id !== id));

export interface SavedCreature {
  id: string;
  creature: Creature;
}
/** 직접 만든 생명체. */
export const listCreatures = (): SavedCreature[] =>
  items(CREATURES_KEY).flatMap((item) => {
    try {
      return typeof item.id === "string" ? [{ id: item.id, creature: readCreature(item.creature) }] : [];
    } catch {
      return [];
    }
  });
export function saveCreature(creature: Creature): "full" | "storage" | null {
  const all = listCreatures();
  if (all.length >= MAX_SAVES) return "full";
  return store(CREATURES_KEY, [{ id: newId(), creature }, ...all]) ? null : "storage";
}
export const removeCreature = (id: string) => store(CREATURES_KEY, listCreatures().filter((item) => item.id !== id));

/** 챌린지마다 깬 단계. */
export function readLevels(): Record<string, number> {
  const raw = load(LEVELS_KEY);
  if (typeof raw !== "object" || raw === null) return {};
  return Object.fromEntries(Object.entries(raw).filter((entry): entry is [string, number] => Number.isInteger(entry[1]) && entry[1] > 0));
}
export function saveLevel(id: string, level: number) {
  const levels = readLevels();
  if ((levels[id] ?? 0) >= level) return levels;
  const next = { ...levels, [id]: level };
  store(LEVELS_KEY, next);
  return next;
}
