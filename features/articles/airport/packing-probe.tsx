"use client";

import { useState } from "react";
import { ITEMS } from "@/engines/airport/items";
import { guillotine, maxRects, pack1d, shelf, type Line } from "@/engines/airport/packing";
import { createRandom } from "@/engines/random";
import { Slider } from "../face-match/slider";
import { Action, Lab } from "../gravity/plot";
import { Choice } from "../motion/controls";

const [W, H] = [13, 9];
const WAYS = [{ id: "shelf", label: "선반" }, { id: "guillotine", label: "기요틴" }, { id: "maxRects", label: "MaxRects" }] as const;
type Way = (typeof WAYS)[number]["id"];
const PACK = { shelf, guillotine, maxRects };
const FILL = { daily: "#A9CDF5", electronic: "#5B7BF0", food: "#F2B98C", special: "#D7F264", box: "#C9C9D6" };
const goods = ITEMS.filter((i) => i.category !== "box");

/** 게임의 물건을 가방에 넣는다. 세 방법이 같은 물건을 받는다. */
export function PackProbe() {
  const [way, setWay] = useState<Way>("maxRects");
  const [density, setDensity] = useState(80);
  const [seed, setSeed] = useState(4);
  const [step, setStep] = useState(99);
  const random = createRandom(seed * 97 + density);
  const list: (typeof goods)[number][] = [];
  let area = 0;
  for (let tries = 0; tries < 400 && area < (density / 100) * W * H; tries++) {
    const item = goods[random.int(goods.length)];
    if (area + item.w * item.h > (density / 100 + 0.05) * W * H) continue;
    area += item.w * item.h;
    list.push(item);
  }
  const pieces = list.map(({ w, h }) => ({ w, h, turn: true }));
  const results = WAYS.map(({ id, label }) => ({ id, label, ...PACK[id](W, H, pieces) }));
  const now = results.find((r) => r.id === way)!;
  const shown = now.placed.slice(0, step);
  return (
    <Lab title="같은 물건을 세 방법으로 넣어 보세요" note="가로 13칸, 세로 9칸짜리 중간 크기 가방이에요. 적힌 번호는 넣은 차례예요.">
      <Choice label="넣는 방법" options={WAYS} value={way} onChange={(id) => { setWay(id); setStep(99); }} />
      <svg viewBox={`-0.15 -0.15 ${W + 0.3} ${H + 0.3}`} role="img" aria-label={`${now.label}: 물건 ${list.length}개 가운데 ${now.placed.length}개를 넣음`} className="mt-3 block w-full rounded-control bg-paper">
        {Array.from({ length: W * H }, (_, i) => <circle key={i} cx={(i % W) + 0.5} cy={Math.floor(i / W) + 0.5} r="0.05" fill="#151723" opacity="0.3" />)}
        {shown.map((p, i) => (
          <g key={p.index}>
            <rect x={p.x + 0.06} y={p.y + 0.06} width={p.w - 0.12} height={p.h - 0.12} rx="0.2" fill={FILL[list[p.index].category]} stroke="#151723" strokeWidth="0.06" />
            {p.h > 1 && <text x={p.x + 0.25} y={p.y + 0.68} fontSize="0.52" fontWeight="700" fill="#151723">{i + 1}</text>}
            <text x={p.x + p.w / 2} y={p.y + p.h / 2 + 0.24} fontSize={Math.min(0.62, (p.w - 0.3) / list[p.index].name.length)} textAnchor="middle" fill="#151723">{list[p.index].name}</text>
          </g>
        ))}
        <rect x="0" y="0" width={W} height={H} rx="0.25" fill="none" stroke="#151723" strokeWidth="0.12" />
      </svg>
      <div className="mt-2 grid gap-x-6 sm:grid-cols-2">
        <Slider label={`물건의 넓이를 모두 더하면 가방의 약 ${density}%`} value={density} min={50} max={95} step={5} onChange={(v) => { setDensity(v); setStep(99); }} />
        <Slider label={`${Math.min(step, now.placed.length)}번째까지 보기`} value={Math.min(step, now.placed.length)} min={0} max={now.placed.length} onChange={setStep} />
      </div>
      <Action onClick={() => { setSeed(seed + 1); setStep(99); }}>물건 다시 고르기</Action>
      <div role="status"><ul className="mt-3 grid gap-2 text-[15px] tabular-nums sm:grid-cols-3">
        {results.map((r) => (
          <li key={r.id} className="border-t border-ink pt-1.5">
            <b>{r.label}</b> {r.placed.length}/{list.length}개
            <span className="block text-[14px]">{r.missed.length ? `못 넣음: ${r.missed.map((i) => list[i].name).join(", ")}` : "모두 넣었어요"}</span>
          </li>
        ))}
      </ul></div>
    </Lab>
  );
}

const LINES = [{ id: "next", label: "Next Fit" }, { id: "first", label: "First Fit" }, { id: "best", label: "Best Fit" }] as const;
/** 무게만 있는 문제. 가방 하나에 10kg까지 담는다. */
export function BinProbe() {
  const [how, setHow] = useState<Line>("first");
  const [sorted, setSorted] = useState<"given" | "big">("given");
  const [seed, setSeed] = useState(0);
  const random = createRandom(seed * 13 + 5);
  const sizes = seed ? Array.from({ length: 14 }, () => 1 + random.int(7)) : [3, 3, 4, 3, 3, 4];
  const bins = pack1d(sizes, 10, how, sorted === "big");
  const least = Math.ceil(sizes.reduce((a, b) => a + b, 0) / 10);
  return (
    <Lab title="10kg까지 담는 가방, 몇 개가 필요할까요" note="짐은 적힌 차례대로 하나씩 도착해요. 가방 하나가 막대 하나예요.">
      <div className="flex flex-wrap gap-x-5 gap-y-2">
        <Choice label="고르는 법" options={LINES} value={how} onChange={setHow} />
        <Choice label="차례" options={[{ id: "given", label: "온 차례대로" }, { id: "big", label: "큰 것부터" }]} value={sorted} onChange={setSorted} />
      </div>
      <p className="mt-3 text-[15px] tabular-nums">도착한 짐: {sizes.join(", ")}</p>
      <ol className="mt-2 space-y-1.5">
        {bins.map((bin, i) => (
          <li key={i} className="flex h-9 overflow-hidden rounded-lg border border-ink bg-paper" aria-label={`가방 ${i + 1}: ${bin.join(", ")}kg`}>
            {bin.map((size, k) => (
              <span key={k} aria-hidden="true" style={{ width: `${size * 10}%` }} className={`flex items-center justify-center border-r border-ink text-[14px] font-bold ${k % 2 ? "bg-apricot" : "bg-lime"}`}>{size}</span>
            ))}
          </li>
        ))}
      </ol>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <Action onClick={() => setSeed(seed + 1)}>짐 바꾸기</Action>
        {seed > 0 && <Action onClick={() => setSeed(0)}>처음의 짐</Action>}
        <p role="status" className="text-[15px] tabular-nums">가방 <b>{bins.length}개</b>. 무게로만 따진 하한은 {least}개예요.</p>
      </div>
    </Lab>
  );
}
