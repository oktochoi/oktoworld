/** 인증 후 이동 경로를 사이트 내부로 한정한다. 외부 주소는 기본 경로로 바꾼다. */
export function safeInternalPath(value: string | null, fallback = "/"): string {
  if (!value || !value.startsWith("/")) return fallback;

  try {
    const base = "http://internal.invalid";
    const url = new URL(value, base);
    if (url.origin !== base) return fallback;
    const path = url.pathname + url.search + url.hash;
    // "/.//evil.com"처럼 정규화 뒤에 프로토콜 상대 주소가 되는 경우도 막는다.
    return path.startsWith("//") ? fallback : path;
  } catch {
    return fallback;
  }
}
