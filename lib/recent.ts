/** 최근에 실제로 시작한 체험. 이 브라우저에만 남는다. */
const KEY = "okto:recent";
const MOST = 6;

export function readRecent(): string[] {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(raw) ? raw.filter((key): key is string => typeof key === "string").slice(0, MOST) : [];
  } catch {
    return [];
  }
}
export function noteRecent(id: string) {
  try {
    localStorage.setItem(KEY, JSON.stringify([id, ...readRecent().filter((key) => key !== id)].slice(0, MOST)));
  } catch {
    // 남기지 못해도 놀이는 그대로다.
  }
}
