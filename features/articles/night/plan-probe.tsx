"use client";

import { useMemo, useState } from "react";
import { ANOMALIES, BY_ID, CAMERAS, KINDS, type Room } from "@/engines/night/anomalies";
import { LEVELS } from "@/engines/night/levels";
import { makePlan } from "@/engines/night/plan";
import { createRandom } from "@/engines/random";
import { Slider } from "@/features/articles/face-match/slider";
import { Action, BLUE, INK, Lab, ORANGE } from "@/features/articles/gravity/plot";
import { Choice } from "@/features/articles/motion/controls";

type Level = "easy" | "normal" | "hard";
interface Item {
  at: number;
  camera: Room;
  id: string;
}
/** 규칙 없이 고르게 뽑은 밤. 사건의 수만 진짜 밤에 맞춘다. */
function loose(seed: number, level: Level): Item[] {
  const random = createRandom(seed ^ 0x5bd1e995);
  const { night, quiet, cameras } = LEVELS[level];
  const pool = ANOMALIES.filter((a) => a.cameraId === "any" || cameras.includes(a.cameraId));
  return makePlan(seed, level)
    .entries.map(() => {
      const a = pool[random.int(pool.length)];
      return { at: quiet + random() * (night - 14 - quiet), camera: a.cameraId === "any" ? cameras[random.int(cameras.length)] : a.cameraId, id: a.id };
    })
    .sort((a, b) => a.at - b.at);
}
const clock = (hour: number) => `${String(Math.floor(hour)).padStart(2, "0")}:${String(Math.floor((hour % 1) * 60)).padStart(2, "0")}`;

/** 2번 글: 씨앗을 바꾸며 하룻밤의 사건표를 본다. */
export function PlanProbe() {
  const [seed, setSeed] = useState(7);
  const [level, setLevel] = useState<Level>("hard");
  const [way, setWay] = useState<"rules" | "loose">("rules");
  const [chosen, setChosen] = useState(0);
  const items = useMemo<Item[]>(() => (way === "rules" ? makePlan(seed, level).entries : loose(seed, level)), [seed, level, way]);
  const { night, cameras } = LEVELS[level];
  const x = (at: number) => 84 + (at / night) * 500;
  const y = (camera: Room) => 22 + cameras.indexOf(camera) * 30;
  const bottom = 22 + cameras.length * 30;
  const crowd = (item: Item) => items.filter((o) => Math.abs(o.at - item.at) < 20).length;
  const same = items.filter((e, i) => i && items[i - 1].camera === e.camera).length;
  const packed = Math.max(...items.map((e) => items.filter((o) => o.at >= e.at && o.at < e.at + 40).length));
  const now = items[Math.min(chosen, items.length - 1)];
  const a = BY_ID.get(now.id)!;
  return (
    <Lab title="씨앗 하나가 하룻밤이 됩니다" note="줄은 카메라, 점은 이상현상이 일어나는 때입니다. 주황 점은 앞뒤 20초 안에 셋 이상 몰린 곳입니다. 첫 번째 막대로 사건을 넘겨 볼 수 있습니다.">
      <div className="overflow-hidden rounded-control bg-paper p-2">
        <svg viewBox={`0 0 600 ${bottom + 20}`} role="img" aria-label={`씨앗 ${seed}, 사건 ${items.length}개의 시간표`} className="block w-full">
          {cameras.map((c) => (
            <g key={c}>
              <path d={`M84 ${y(c)}H584`} stroke={INK} strokeOpacity="0.2" />
              <text x="0" y={y(c) + 5} fontSize="15" fill={INK}>
                {CAMERAS[c].name}
              </text>
            </g>
          ))}
          {[0, 1, 2, 3, 4, 5, 6].map((h) => (
            <text key={h} x={84 + (h / 6) * 500} y={bottom + 14} textAnchor={h === 6 ? "end" : "middle"} fontSize="15" fill={INK}>
              {h}시
            </text>
          ))}
          <path d={`M${x(now.at)} 8V${bottom - 8}`} stroke={INK} strokeDasharray="3 4" />
          {items.map((e, i) => (
            <circle key={i} cx={x(e.at)} cy={y(e.camera)} r={e === now ? 10 : 7} fill={crowd(e) > 2 ? ORANGE : BLUE} stroke={e === now ? INK : "#fff"} strokeWidth="2" onClick={() => setChosen(i)} className="cursor-pointer" />
          ))}
        </svg>
      </div>
      <p role="status" className="mt-3 leading-normal">
        <strong className="tabular-nums">{clock((6 * now.at) / night)}</strong> {CAMERAS[now.camera].name}, {a.name} <span className="text-muted-foreground">({KINDS[a.category].name})</span>
      </p>
      <p className="font-semibold tabular-nums">
        사건 {items.length}개. 바로 앞과 같은 카메라 {same}번, 40초 동안 가장 많이 몰린 수 {packed}개.
      </p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <Slider label={`사건 ${Math.min(chosen, items.length - 1) + 1}번째`} min={0} max={items.length - 1} value={Math.min(chosen, items.length - 1)} onChange={setChosen} />
        <Slider label={`씨앗 ${seed}`} min={1} max={500} value={seed} onChange={(v) => { setSeed(v); setChosen(0); }} />
        <Choice label="뽑는 방법" options={[{ id: "rules", label: "게임의 규칙" }, { id: "loose", label: "규칙 없이" }]} value={way} onChange={setWay} />
        <Choice label="난이도" options={[{ id: "easy", label: "수습" }, { id: "normal", label: "정식" }, { id: "hard", label: "단독" }]} value={level} onChange={setLevel} />
      </div>
      <div className="mt-3">
        <Action onClick={() => { setSeed(1 + Math.floor(Math.random() * 500)); setChosen(0); }}>다른 밤 뽑기</Action>
      </div>
    </Lab>
  );
}

const CARDS = [
  { id: "chair", name: "돌아앉는 의자", weight: 1 },
  { id: "light", name: "꺼진 천장등", weight: 1 },
  { id: "visitor", name: "방문자", weight: 0.55 },
  { id: "freeze", name: "멈춘 화면", weight: 2 },
];
/** 2번 글: 무게를 바꾸며 눈금 위에서 뽑는다. */
export function WeightProbe() {
  const [weights, setWeights] = useState(CARDS.map((c) => c.weight));
  const [hits, setHits] = useState([0, 0, 0, 0]);
  const [at, setAt] = useState<number | null>(null);
  const total = weights.reduce((a, b) => a + b, 0) || 1;
  const count = hits.reduce((a, b) => a + b, 0);
  const draw = (times: number) => {
    const next = [...hits];
    let r = 0;
    for (let i = 0; i < times; i++) {
      r = Math.random() * total;
      let pick = r;
      const found = weights.findIndex((w) => (pick -= w) <= 0);
      next[found < 0 ? weights.length - 1 : found]++;
    }
    setAt(r / total);
    setHits(next);
  };
  const fills = [BLUE, "#8FA0F5", ORANGE, INK];
  return (
    <Lab title="긴 자 위에 바늘 떨어뜨리기" note="네 사건을 무게만큼의 길이로 이어 붙였습니다. 바늘이 떨어진 칸이 뽑힙니다.">
      <div className="relative">
        <div className="flex h-12 overflow-hidden rounded-control" aria-hidden="true">
          {weights.map((w, i) => (
            <span key={CARDS[i].id} style={{ width: `${(w / total) * 100}%`, background: fills[i] }} />
          ))}
        </div>
        {at !== null && <span aria-hidden="true" className="absolute -inset-y-1.5 w-1 -translate-x-1/2 rounded bg-[#FFD469] outline outline-2 outline-ink" style={{ left: `${at * 100}%` }} />}
      </div>
      <ul className="mt-3 grid gap-3 sm:grid-cols-2">
        {CARDS.map((c, i) => (
          <li key={c.id}>
            <p className="flex items-center gap-2 tabular-nums">
              <span aria-hidden="true" className="size-4 rounded" style={{ background: fills[i] }} />
              <strong>{c.name}</strong>
            </p>
            <p className="tabular-nums">
              바라는 값 {((weights[i] / total) * 100).toFixed(1)}%{count > 0 && `, 나온 값 ${((hits[i] / count) * 100).toFixed(1)}%`}
            </p>
            <Slider label={`무게 ${weights[i].toFixed(2)}`} min={0.05} max={4} step={0.05} value={weights[i]} onChange={(v) => { setWeights(weights.map((w, k) => (k === i ? v : w))); setHits([0, 0, 0, 0]); setAt(null); }} />
          </li>
        ))}
      </ul>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <Action onClick={() => draw(1)}>한 번</Action>
        <Action onClick={() => draw(1000)}>천 번</Action>
        <p role="status" className="font-semibold tabular-nums">{count ? `${count.toLocaleString("ko-KR")}번 뽑음` : ""}</p>
      </div>
    </Lab>
  );
}
