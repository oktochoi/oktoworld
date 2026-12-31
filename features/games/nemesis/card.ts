import { EVOLUTIONS, byId } from "@/engines/nemesis/upgrades";
import { CAUSE_NAME } from "@/engines/nemesis/world";
import { SIDE, cover, paintCard } from "../card-kit";
import type { Result } from "./session";

/** 마지막 싸움 장면 위에 내가 고른 성장 조합을 적는다. scene은 지금 화면에 그려져 있는 경기장이다. */
export function nemesisCard({ world, practice }: Result, scene: HTMLCanvasElement, learned: string[]): Promise<Blob> {
  const picks = Object.entries(world.build).sort(([, a], [, b]) => (b ?? 0) - (a ?? 0)).slice(0, 4).map(([id, level]) => `${byId(id)?.name ?? id} ${level}`);
  const evolved = world.evolved.map((id) => EVOLUTIONS.find((e) => e.id === id)!.name);
  return paintCard([...picks, ...evolved, ...learned].join(""), (c, write) => {
    c.fillStyle = "#080B16";
    c.fillRect(0, 0, SIDE, SIDE);
    cover(c, scene, 0, 0, SIDE, 640);
    const shade = c.createLinearGradient(0, 320, 0, 640);
    shade.addColorStop(0, "rgba(8,11,22,0)");
    shade.addColorStop(1, "#080B16");
    c.fillStyle = shade;
    c.fillRect(0, 320, SIDE, 322);
    c.fillStyle = "rgba(8,11,22,.72)";
    c.fillRect(0, 0, SIDE, 110);
    write("NEMESIS", 56, 76, 48, { weight: 900 });
    write(practice ? "훈련" : "나를 학습하는 적", SIDE - 56, 74, 32, { fill: "#FF9DB1", align: "right" });
    write(`STAGE ${world.stage}`, 56, 680, 108, { weight: 900 });
    write(world.status === "dead" && world.lastCause ? `${CAUSE_NAME[world.lastCause]}에 쓰러짐` : "스스로 물러남", 60, 734, 36, { fill: "#FF9DB1" });
    const chips = [...evolved.map((name) => ({ name, gold: true })), ...picks.map((name) => ({ name, gold: false }))].slice(0, 5);
    let [x, y] = [56, 772];
    c.font = '700 30px "Pretendard Variable", sans-serif';
    for (const { name, gold } of chips) {
      c.font = '700 30px "Pretendard Variable", sans-serif';
      const w = c.measureText(name).width + 40;
      if (x + w > SIDE - 56) [x, y] = [56, y + 66];
      c.fillStyle = gold ? "#FFD469" : "#1B2340";
      c.beginPath();
      c.roundRect(x, y, w, 54, 14);
      c.fill();
      write(name, x + 20, y + 38, 30, { fill: gold ? "#171923" : "#DDE4FA", most: w });
      x += w + 12;
    }
    if (!chips.length) write("고른 능력 없이 싸웠어요", 60, 810, 30, { fill: "#A9B4D6" });
    learned.slice(0, y > 800 ? 1 : 2).forEach((line, i) => write(line, 60, y + 106 + i * 42, 29, { fill: "#C9D2F0" }));
    write("OKTO WORLD", 56, 1030, 28, { weight: 900, fill: "#A9B4D6" });
    write(`${location.host}/games/nemesis`, SIDE - 56, 1030, 26, { fill: "#A9B4D6", align: "right", most: 600 });
  });
}
