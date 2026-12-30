import assert from "node:assert/strict";
import { it } from "node:test";
import { safeInternalPath } from "../lib/auth/safe-path.ts";

it("내부 경로는 그대로 둔다", () => {
  assert.equal(safeInternalPath("/auth/update-password?a=1#b"), "/auth/update-password?a=1#b");
});

it("외부로 나가는 값은 기본 경로로 바꾼다", () => {
  const blocked = [
    null,
    "",
    "https://evil.example",
    "//evil.example",
    "/\\evil.example",
    "/\t/evil.example",
    "/.//evil.example",
    "javascript:alert(1)",
  ];
  for (const value of blocked) assert.equal(safeInternalPath(value), "/", String(value));
});
