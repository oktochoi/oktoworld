"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createRandom } from "@/engines/random";
import { Creature, MOOD_NAME, type World } from "@/engines/scream/creature";
import { byDistance, hear, radiusOf, type SoundEvent } from "@/engines/scream/hearing";
import { DOORS, centerOf } from "@/engines/scream/map";
import { Slider } from "../face-match/slider";
import { Action, BLUE, Lab, ORANGE, useLoop } from "../gravity/plot";
import { Drag } from "../laser-escape/drag";
import { Choice } from "../motion/controls";
import { Values } from "./chart";
import { CELL, FloorMap, MAP_H, MAP_W } from "./floor-map";

const ear = (level: number) => (level < 20 ? "못 들음" : level < 38 ? "귀를 기울임" : level < 64 ? "확인하러 감" : "달려감");
/** 소리와 귀를 끌어 옮기며 거리만 보는 셈과 문을 따라가는 셈을 견준다. */
export function EarProbe() {
  const [from, setFrom] = useState({ x: 185, y: 165 });
  const [to, setTo] = useState({ x: 185, y: 236 });
  const [doors, setDoors] = useState<"shut" | "open">("shut");
  const [loud, setLoud] = useState(62);
  const shut = () => doors === "shut";
  const e = { x: from.x / CELL, y: from.y / CELL, intensity: loud };
  const [x, y] = [to.x / CELL, to.y / CELL];
  const got = hear(e, x, y, shut);
  const flat = byDistance(e, x, y);
  const via = got.via && [got.via[0] * CELL, got.via[1] * CELL];
  return (
    <Lab title="벽 너머의 소리는 얼마나 들릴까" note="파란 점은 소리가 난 곳, 주황 점은 괴물의 귀입니다. 끌어서 옮기거나 문을 열어 보세요.">
      <Drag
        width={MAP_W}
        height={MAP_H}
        label="지하 3층의 지도"
        grips={[{ id: "from", name: "소리", ...from, color: BLUE }, { id: "to", name: "귀", ...to, color: ORANGE }]}
        onMove={(id, px, py) => (id === "from" ? setFrom : setTo)({ x: px, y: py })}
      >
        <FloorMap shut={shut} />
        <circle cx={from.x} cy={from.y} r={Math.max(0, radiusOf(loud)) * CELL} fill={BLUE} opacity=".07" />
        <line x1={from.x} y1={from.y} x2={to.x} y2={to.y} stroke="#151723" strokeDasharray="4 4" opacity=".5" />
        {via && <line x1={via[0]} y1={via[1]} x2={to.x} y2={to.y} stroke={BLUE} strokeWidth="3" />}
        {via && <circle cx={via[0]} cy={via[1]} r="5" fill={BLUE} />}
      </Drag>
      <Values rows={[["거리만 보면", `${flat.toFixed(0)} · ${ear(flat)}`], ["문을 따라가면", `${got.level.toFixed(0)} · ${ear(got.level)}`], ["곧은 거리", `${(Math.hypot(e.x - x, e.y - y) * 1.25).toFixed(1)}m`], [via ? "돌아온 거리" : "온 길", via ? `${(got.distance * 1.25).toFixed(1)}m` : "곧장 또는 벽을 뚫고"]]} />
      <div className="mt-4 space-y-3">
        <Choice label="문" value={doors} onChange={setDoors} options={[{ id: "shut", label: "모두 닫기" }, { id: "open", label: "모두 열기" }]} />
        <Slider label={`난 자리의 크기 ${loud}`} value={loud} min={10} max={100} onChange={setLoud} />
      </div>
    </Lab>
  );
}

/** 게임의 괴물을 그대로 지도에 풀어 놓는다. 지도를 눌러 소리를 낸다. */
export function HuntProbe() {
  const [loud, setLoud] = useState(80);
  const [on, setOn] = useState(false);
  const [spot, setSpot] = useState({ x: 240, y: 110 });
  const [shot, setShot] = useState<{ x: number; y: number; yaw: number; ear: number; mood: Creature["mood"]; alert: number; heard: Creature["heard"]; path: number[]; ring: { x: number; y: number; age: number } | null; doors: boolean[] } | null>(null);
  const live = useRef<{ k: Creature; w: World; time: number; doors: number[]; ring: { x: number; y: number; age: number } | null; id: number } | null>(null);
  const reset = useCallback(() => {
    const doors = DOORS.map(() => 0);
    const w: World = { time: 0, shut: (d) => doors[d] <= 0, pass: (d) => DOORS[d].lock === "none" || DOORS[d].lock === "card", push: (d) => (doors[d] = 5) };
    live.current = { k: new Creature(createRandom(5), 24, 20, { ear: 20, pace: 1, stubborn: 4 }), w, time: 0, doors, ring: null, id: 0 };
  }, []);
  useEffect(reset, [reset]);
  const ref = useLoop(on, (dt) => {
    const l = live.current;
    if (!l) return;
    l.w.time += dt;
    for (let i = 0; i < l.doors.length; i++) l.doors[i] = Math.max(0, l.doors[i] - dt);
    l.k.step(dt, l.w, null);
    if (l.ring && (l.ring.age += dt) > 1.4) l.ring = null;
    const { k } = l;
    setShot({ x: k.x, y: k.y, yaw: k.yaw, ear: k.ear, mood: k.mood, alert: k.alert, heard: k.heard && { ...k.heard }, path: [...k.path], ring: l.ring && { ...l.ring }, doors: l.doors.map((d) => d <= 0) });
  });
  const shout = () => {
    const l = live.current;
    if (!l) return;
    setOn(true);
    const e: SoundEvent = { id: l.id++, x: spot.x / CELL, y: spot.y / CELL, intensity: loud, duration: 0.4, at: l.w.time, source: "voice", radius: radiusOf(loud) };
    l.k.listen(e, l.w);
    l.ring = { x: e.x, y: e.y, age: 0 };
  };
  const s = shot;
  return (
    <Lab innerRef={ref} title="게임 속 귀꽃을 불러 보세요" note="파란 점을 놓고 소리를 내면 귀꽃이 반응합니다. 점선은 귀꽃이 고른 길, 빈 원은 귀꽃이 소리가 났다고 믿는 자리입니다.">
      <Drag width={MAP_W} height={MAP_H} label={s ? `귀꽃은 ${MOOD_NAME[s.mood]}` : "멈춘 지도"} grips={[{ id: "spot", name: "소리 낼 곳", ...spot, color: BLUE }]} onMove={(_, x, y) => setSpot({ x, y })}>
        <FloorMap shut={(d) => s?.doors[d] ?? true} />
        {s?.ring && <circle cx={s.ring.x * CELL} cy={s.ring.y * CELL} r={8 + s.ring.age * 90} fill="none" stroke={BLUE} strokeWidth="2" opacity={Math.max(0, 1 - s.ring.age / 1.4)} />}
        {s && s.path.length > 0 && <polyline points={[[s.x, s.y], ...s.path.map(centerOf)].map(([x, y]) => `${x * CELL},${y * CELL}`).join(" ")} fill="none" stroke={ORANGE} strokeWidth="2" strokeDasharray="4 4" />}
        {s?.heard && <circle cx={s.heard.x * CELL} cy={s.heard.y * CELL} r="8" fill="none" stroke={ORANGE} strokeWidth="2.5" />}
        <g transform={`translate(${(s?.x ?? 24) * CELL} ${(s?.y ?? 20) * CELL}) rotate(${((s?.ear ?? 0) * 180) / Math.PI})`}>
          <path d="M0 -20 L-9 -6 L9 -6Z" fill={ORANGE} opacity=".35" />
          <circle r={6 + (s?.alert ?? 0) * 0.05} fill={ORANGE} stroke="#151723" strokeWidth="2" />
        </g>
      </Drag>
      <Values rows={[["상태", s ? MOOD_NAME[s.mood] : "멈춤"], ["경계", `${(s?.alert ?? 0).toFixed(0)}`], ["믿는 자리와 실제", s?.heard ? `${(Math.hypot(s.heard.x - spot.x / CELL, s.heard.y - spot.y / CELL) * 1.25).toFixed(1)}m` : "없음"], ["남은 길", `${((s?.path.length ?? 0) * 1.25).toFixed(0)}m`]]} />
      <div className="mt-3 space-y-3">
        <Slider label={`소리의 크기 ${loud}`} value={loud} min={10} max={100} onChange={setLoud} />
        <div className="flex flex-wrap gap-2">
          <Action onClick={shout}>여기서 소리 내기</Action>
          <Action onClick={() => setOn(!on)}>{on ? "멈추기" : "움직이게 하기"}</Action>
          <Action onClick={() => { reset(); setShot(null); setOn(false); }}>처음으로</Action>
        </div>
      </div>
    </Lab>
  );
}
