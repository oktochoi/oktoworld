import type { Random } from "../random.ts";
import { DOORS, HIDES, ROOMS, SPOTS, facility, cellOf, pick, type DoorId, type RoomId, type Spot } from "./map.ts";

export type ItemId = "light" | "card" | "part" | "key" | "battery" | "lure" | "bottle" | "jammer" | "flare" | "map" | "detector" | "note";
export const ITEMS: Record<ItemId, { name: string; use: string; kind: "goal" | "gear" | "tool" }> = {
  light: { name: "손전등", use: "F로 켜고 꺼요", kind: "goal" },
  card: { name: "보안 카드", use: "연구실, 발전기실, 승강기 앞의 문을 열어요", kind: "goal" },
  part: { name: "발전기 부품", use: "세 개를 모아 발전기에 끼워요", kind: "goal" },
  key: { name: "비상 열쇠", use: "경비실의 잠긴 보관함을 열어요", kind: "gear" },
  battery: { name: "건전지", use: "손전등을 절반 채워요", kind: "tool" },
  lure: { name: "소음 유인기", use: "던지면 10초 동안 울려요", kind: "tool" },
  bottle: { name: "빈 병", use: "던지면 깨지는 소리가 나요", kind: "tool" },
  jammer: { name: "신호 방해기", use: "12초 동안 녀석의 귀를 막아요", kind: "tool" },
  flare: { name: "비상 조명", use: "내려놓으면 오래 빛나요", kind: "tool" },
  map: { name: "시설 지도", use: "Tab으로 펼쳐요", kind: "gear" },
  detector: { name: "휴대용 감지기", use: "녀석이 가까우면 깜빡여요", kind: "gear" },
  note: { name: "연구 기록", use: "펼쳐 읽어요", kind: "gear" },
};
export const TOOLS: readonly ItemId[] = ["bottle", "lure", "jammer", "flare", "battery"];
export const NOTES: readonly { title: string; text: string }[] = [
  { title: "근무 일지 3월 2일", text: "지하 3층 청음 연구실에 새 표본이 들어왔다. 눈이 없다. 머리가 있어야 할 자리에 꽃처럼 접힌 귀가 있다. 연구원들은 '귀꽃'이라고 부른다." },
  { title: "실험 기록 11", text: "조명을 켜고 끄는 것에는 반응이 없다. 42dB의 종소리에는 1초 안에 귀를 돌렸다. 소리가 멈추면 마지막으로 들린 자리에 가서 기다린다." },
  { title: "실험 기록 19", text: "벽 너머의 속삭임은 듣지 못한다. 문이 열려 있으면 듣는다. 문을 닫는 습관을 들일 것." },
  { title: "청소 담당의 쪽지", text: "복도에서 마주쳤어요. 벽에 붙어서 숨도 안 쉬었더니 그냥 지나갔어요. 뛰었으면 저는 이걸 못 썼겠죠." },
  { title: "정비 요청서", text: "발전기 부품 세 개가 또 없어졌습니다. 누가 자꾸 다른 방에 두는지 모르겠습니다. 발전기를 돌릴 때는 귀마개 말고 도망칠 길을 준비하십시오." },
  { title: "실험 기록 27", text: "유인기 시험 성공. 울리는 동안에는 다른 소리에 거의 관심을 두지 않는다. 다 울린 유인기는 납작해져 있었다." },
  { title: "찢어진 종이", text: "승강기를 부르면 내려올 때까지 온 층이 울린다. 부르고 나서 승강기 앞에 서 있지 마라. 숨었다가 도착음이 나면 가라." },
  { title: "마지막 기록", text: "내가 비명을 지른 자리를 기억하고 있다. 몇 시간째 그 자리에 돌아온다. 나는 그 자리에 없다. 조용히 있으면 살 수 있다." },
];

export interface Loot {
  id: number;
  item: ItemId;
  spot: string;
  x: number;
  y: number;
  z: number;
  /** 기록의 번호. */
  note?: number;
  taken: boolean;
}
/** 문이 잠겨 있어도 갈 수 있는 방들. card가 있으면 카드 문도 지난다. */
export function reachable(card: boolean, power = false): Set<RoomId> {
  const seen = new Set<number>([ROOMS.findIndex((r) => r.id === "office")]);
  const link: [number, number][] = [];
  DOORS.forEach((d) => {
    if ((d.lock === "card" && !card) || (d.lock === "power" && !(card && power)) || d.lock === "lift") return;
    const [x, y] = d.cells[0];
    const [a, b] = d.along === "x" ? [facility.room[cellOf(x, y - 1)], facility.room[cellOf(x, y + 1)]] : [facility.room[cellOf(x - 1, y)], facility.room[cellOf(x + 1, y)]];
    link.push([a, b]);
  });
  const touch = (a: (typeof ROOMS)[number], b: (typeof ROOMS)[number]) => a.x <= b.x + b.w && b.x <= a.x + a.w && a.y <= b.y + b.h && b.y <= a.y + a.h && (Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > 0 || Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > 0);
  const halls = ["west", "east", "north", "south"];
  ROOMS.forEach((a, i) => ROOMS.forEach((b, j) => i < j && halls.includes(a.id) && halls.includes(b.id) && touch(a, b) && link.push([i, j])));
  for (let grew = true; grew; ) {
    grew = false;
    for (const [a, b] of link)
      if (seen.has(a) !== seen.has(b)) {
        seen.add(a).add(b);
        grew = true;
      }
  }
  return new Set([...seen].map((i) => ROOMS[i].id));
}
/**
 * 물건을 흩뿌린다. 카드는 카드 없이 갈 수 있는 방에, 부품은 카드까지로 갈 수 있는 방에만 둔다.
 * 손전등은 늘 처음 방에 있다. 부품은 서로 다른 방에 둔다.
 */
export function scatter(random: Random, floor: number): Loot[] {
  const out: Loot[] = [];
  const used = new Set<string>();
  const place = (item: ItemId, from: (s: Spot) => boolean, note?: number) => {
    const open = SPOTS.filter((s) => !used.has(s.id) && from(s));
    if (!open.length) return;
    const s = pick(random, open);
    used.add(s.id);
    out.push({ id: out.length, item, spot: s.id, x: s.x, y: s.y, z: s.z, note, taken: false });
  };
  const [early, late] = [reachable(false), reachable(true)];
  place("light", (s) => s.id === "office-desk");
  place("card", (s) => early.has(s.room) && s.room !== "office" && !["west", "north"].includes(s.room));
  const rooms = new Set<RoomId>();
  for (let i = 0; i < 3; i++) {
    place("part", (s) => late.has(s.room) && s.room !== "office" && !rooms.has(s.room) && s.room !== "generator");
    rooms.add(SPOTS.find((s) => s.id === out.at(-1)!.spot)!.room);
  }
  place("map", (s) => s.room === "office");
  place("key", (s) => late.has(s.room) && s.room !== "office");
  for (const item of ["bottle", "bottle", "battery", "battery", "lure", "flare"] as const) place(item, (s) => late.has(s.room));
  if (floor > 1 || random() < 0.5) place("jammer", (s) => late.has(s.room));
  const notes = NOTES.map((_, i) => i).sort(() => random() - 0.5).slice(0, 4);
  for (const n of notes) place("note", (s) => late.has(s.room), n);
  return out;
}
/** 비상 열쇠로 여는 경비실 보관함에 든 것. */
export const STASH: readonly ItemId[] = ["detector", "lure", "jammer"];
export type { DoorId };
export { HIDES };
