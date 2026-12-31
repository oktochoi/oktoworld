import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { describe, it } from "node:test";
import { CAMERAS } from "../engines/night/anomalies.ts";
import { catalogs, folder, location, scene, slots, themes } from "../engines/night/themes.ts";
import { makePlan } from "../engines/night/plan.ts";

describe("NIGHT SHIFT 테마 확장", () => {
  it("해무연구소 이름과 두 신규 테마의 9개 공간을 보존한다", () => {
    assert.equal(themes.lab.name, "해무연구소");
    for (const theme of ["school", "park"]) {
      assert.equal(slots.length, 9);
      for (const slot of slots) {
        const room = location(theme, slot);
        assert.ok(room.name && room.en, `${theme}/${slot}`);
        assert.ok(existsSync(`public/games/night-shift/${folder(theme, slot)}/base.webp`), `${theme}/${slot} base`);
        assert.ok(scene(theme, slot).bytes > 0, `${theme}/${slot} scene`);
      }
    }
    assert.equal(Object.keys(CAMERAS).length, 9);
  });

  it("모든 신규 공간은 8개 이상의 독립 이상현상과 자산을 갖는다", () => {
    for (const theme of ["school", "park"]) {
      const rooms = new Map();
      for (const event of catalogs[theme].events) {
        if (event.id.startsWith("any/")) continue;
        const room = event.id.split("/")[1];
        rooms.set(room, (rooms.get(room) ?? 0) + 1);
        for (const stage of event.progressionStages) {
          const camera = stage.camera ?? event.cameraId;
          if (camera === "any") continue;
          assert.ok(existsSync(`public/games/night-shift/${folder(theme, camera)}/${stage.frame}.webp`), `${theme}/${stage.frame}`);
        }
      }
      assert.equal(rooms.size, 9);
      for (const [room, count] of rooms) assert.ok(count >= 8, `${theme}/${room} has ${count}`);
      assert.ok(catalogs[theme].stories.length >= 3);
    }
  });

  it("테마별 같은 씨앗은 같은 사건표를 만들고 유효한 카메라만 쓴다", () => {
    for (const theme of ["school", "park"]) {
      const first = makePlan(2026, "normal", 0, theme);
      assert.deepEqual(first, makePlan(2026, "normal", 0, theme));
      assert.ok(first.entries.length > 8);
      for (const entry of first.entries) assert.ok(slots.includes(entry.camera), `${theme}/${entry.camera}`);
    }
  });
});
