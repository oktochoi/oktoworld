/** 작은 체험의 기록과 설정. 이 브라우저에만 남기고, 읽을 때 숫자와 참거짓만 믿는다. */
export function readKept<T extends Record<string, number | boolean>>(name: string, base: T): T {
  const out: Record<string, number | boolean> = { ...base };
  try {
    const raw = JSON.parse(localStorage.getItem(`okto:${name}`) ?? "null");
    for (const key of Object.keys(base)) {
      const value = raw?.[key];
      if (typeof value === typeof base[key] && (typeof value !== "number" || (Number.isFinite(value) && value >= 0))) out[key] = value;
    }
  } catch {
    // 막혔거나 깨진 저장값은 없는 것으로 본다.
  }
  return out as T;
}
export function keep<T extends Record<string, number | boolean>>(name: string, value: T) {
  try {
    localStorage.setItem(`okto:${name}`, JSON.stringify(value));
  } catch {
    // 저장할 수 없어도 놀이는 이어진다.
  }
}
