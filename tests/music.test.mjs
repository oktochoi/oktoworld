import assert from "node:assert/strict";
import { test } from "node:test";
import { createRandom } from "../engines/random.ts";
import { afterimage, caper, circuit, doodle, duel, orbit, stealth, stroll } from "../engines/audio/songs.ts";

const DRUMS = ["kick", "snare", "hat", "open"];
for (const [name, make, key, scale = [0, 2, 3, 5, 7, 8, 10]] of [["stealth", stealth, 57], ["duel", duel, 52], ["caper", caper, 50], ["afterimage", afterimage, 57], ["circuit", circuit, 55], ["orbit", orbit, 50], ["stroll", stroll, 53], ["doodle", doodle, 60, [0, 2, 4, 5, 7, 9, 11]]]) {
  const bars = (heat, count, seed = 1) => {
    const song = make(createRandom(seed));
    return Array.from({ length: count }, () => song.bar(heat));
  };
  test(`${name}: 음은 마디 안에 있고 조를 벗어나지 않는다`, () => {
    for (const heat of [0, 1, 2, 3])
      for (const note of bars(heat, 64).flat()) {
        assert.ok(Number.isInteger(note.step) && note.step >= 0 && note.step < 16 && note.length > 0);
        assert.ok(note.power > 0 && note.power <= 1.01, `${note.voice} ${note.power}`);
        if (!DRUMS.includes(note.voice)) {
          assert.ok(note.pitch >= 24 && note.pitch <= 100, `${note.voice} ${note.pitch}`);
          assert.ok(scale.includes((((note.pitch - key) % 12) + 12) % 12));
        }
      }
  });
  test(`${name}: 거세질수록 음이 많아지고 빨라진다`, () => {
    const count = [0, 1, 2, 3].map((heat) => bars(heat, 64).flat().length);
    assert.deepEqual(count, [...count].sort((a, b) => a - b));
    const song = make(createRandom(1));
    assert.ok(song.bpm(1, 0) < song.bpm(1, 1) && song.bpm(1, 1) <= song.bpm(3, 1));
  });
  test(`${name}: 여덟 마디 뒤에는 다른 도막이 이어진다`, () => {
    const all = bars(2, 160);
    const parts = Array.from({ length: 20 }, (_, i) => JSON.stringify(all.slice(i * 8, i * 8 + 8)));
    for (let i = 1; i < parts.length; i++) assert.notEqual(parts[i], parts[i - 1]);
    assert.ok(new Set(parts).size >= 19);
  });
}
