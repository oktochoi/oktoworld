import { createRandom } from "../random.ts";
import { box, W, type Level } from "./level.ts";
import { STEP, type Sim } from "./sim.ts";

/** 무한 생존. 잉크는 시간이 지나면 다시 차고, 오래된 획은 마른다. */
export const CHAOS: Level = {
  id: "chaos", name: "끝없는 소동", theme: "storm", aim: "survive", time: 1e9, ink: 9, par: 1e9, strokes: 1e9, inks: ["normal", "rubber", "steel", "ice", "glass"], live: true,
  goal: "무엇이 떨어질지 몰라요. 오래 버텨 보세요", idea: "",
  octos: [{ x: 5, y: 2.42 }],
  items: [box(1.2, -3, W - 2.4, 5), { t: "sea", y: 0.7 }],
  special: { k: "still" },
};
/** 1초마다 차는 잉크와 한 번에 담을 수 있는 양. */
export const REFILL = 0.62;
export const TANK = 9;
/** 획이 마르기까지(초). 살아 있는 획의 수도 막는다. */
export const DRY = 16;
export const KEEP = 9;
export interface Notice {
  text: string;
  tick: number;
}
/** 씨앗과 걸음 수만 보고 다음 소동을 고른다. */
export function director(seed: number) {
  const r = createRandom(seed);
  const wave = { no: 0, next: 2.2, notice: null as Notice | null };
  const queue: { at: number; run: (sim: Sim) => void }[] = [];
  const act = (sim: Sim) => {
    const time = sim.tick * STEP;
    for (const i of sim.alive()) {
      const s = sim.strokes[i];
      if (sim.tick - s.tick > DRY * 60) sim.erase(i);
    }
    const live = sim.alive();
    if (live.length > KEEP) sim.erase(live[0]);
    while (queue.length && queue[0].at <= time) queue.shift()!.run(sim);
    if (time < wave.next) return;
    wave.no++;
    const hard = Math.min(1, wave.no / 16);
    const at = sim.octos[0].thing.body.getPosition().x;
    const say = (text: string) => (wave.notice = { text, tick: sim.tick });
    const plan = (after: number, run: (sim: Sim) => void) => {
      queue.push({ at: time + after, run });
      queue.sort((a, b) => a.at - b.at);
    };
    const near = () => Math.max(1.4, Math.min(W - 1.4, at + (r() - 0.5) * 3));
    const kind = r.int(wave.no < 3 ? 2 : wave.no < 6 ? 5 : 7);
    const [side, n] = [r() < 0.5 ? -1 : 1, Math.round(2 + hard * 4)];
    if (kind === 0) {
      say("소나기");
      for (let i = 0; i < 10 + hard * 16; i++) plan(1 + i * 0.17, (s) => s.fall("drop", near(), 11.2));
    } else if (kind === 1) {
      say("우박");
      for (let i = 0; i < n + 2; i++) plan(1 + i * (0.8 - hard * 0.35), (s) => s.fall("hail", near(), 11.2));
    } else if (kind === 2) {
      say("떨어지는 바위");
      for (let i = 0; i < Math.ceil(n / 2); i++) plan(1.1 + i * 1.3, (s) => s.fall("rock", i ? near() : at, 11.6, 0.34 + r() * 0.16));
    } else if (kind === 3) {
      say(side < 0 ? "왼쪽에서 날아와요" : "오른쪽에서 날아와요");
      for (let i = 0; i < Math.ceil(n / 2); i++) plan(1.1 + i * 1.1, (s) => void s.round("rock", side < 0 ? -0.8 : W + 0.8, 3.4 + r() * 2.4, 0.32, -side * (5.5 + r() * 2 + hard), 1.5));
    } else if (kind === 4) {
      say(side < 0 ? "왼쪽에서 부는 바람" : "오른쪽에서 부는 바람");
      sim.winds.push({ t: "wind", x: 5, y: 5.5, w: 13, h: 11, push: -side * (6 + hard * 2.5), from: time + 1.2, to: time + 3.4 + hard });
    } else if (kind === 5) {
      say("번개");
      sim.bolts.push({ t: "bolt", x: "octo", at: time + 2.2 });
      if (hard > 0.6) sim.bolts.push({ t: "bolt", x: "octo", at: time + 4.4 });
    } else {
      say("한꺼번에");
      for (let i = 0; i < 8; i++) plan(1 + i * 0.3, (s) => s.fall(i % 3 ? "drop" : "hail", near(), 11.2));
      plan(2.4, (s) => s.fall("rock", at, 11.6, 0.4));
    }
    // 몰아친 뒤에는 숨을 돌린다.
    wave.next = time + (wave.no % 4 === 0 ? 7 : 5.2 - hard * 1.4);
  };
  return { act, wave };
}
