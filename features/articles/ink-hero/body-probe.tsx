"use client";

import { useMemo, useRef, useState } from "react";
import type { P } from "@/engines/ink/geometry";
import { box, type Level } from "@/engines/ink/level";
import { INKS, THICK } from "@/engines/ink/materials";
import { Sim, STEP } from "@/engines/ink/sim";
import { massOfStroke, refine } from "@/engines/ink/stroke";
import { Action, BLUE, INK, Lab, useLoop } from "../gravity/plot";
import { Choice, Pad } from "./pad";
import { Ball, Center, CORAL, Line, px, py, U } from "./parts";

const H = 6;
const ROOM: Level = { id: "lab", name: "", theme: "meadow", goal: "", idea: "", aim: "survive", time: 1e6, ink: 99, par: 99, strokes: 9, inks: ["normal"], octos: [{ x: 9.2, y: 0.82 }], items: [box(-7, -3, 24, 3.4)], special: { k: "still" } };
const SHAPES: Record<string, P[]> = {
  arch: Array.from({ length: 60 }, (_, i): P => [5 - Math.cos((i / 59) * Math.PI) * 1.8, 2 + Math.sin((i / 59) * Math.PI) * 2]),
  hook: [[3, 5], [3.02, 4], [3, 3], [3.03, 2], [4, 2.02], [5, 1.98], [6, 2], [7, 2.01]],
  curl: Array.from({ length: 140 }, (_, i): P => [5 + Math.cos(i * 0.09) * (0.35 + i * 0.011), 3 + Math.sin(i * 0.09) * (0.35 + i * 0.011)]),
};
type View = "hand" | "even" | "line" | "body";

/** 그은 선이 물체가 되기까지의 네 단계를 겹쳐 보고 떨어뜨린다. */
export function BodyProbe() {
  const [raw, setRaw] = useState<P[]>(SHAPES.hook);
  const [view, setView] = useState<View>("body");
  const [run, setRun] = useState(false);
  const [, paint] = useState(0);
  const sim = useRef<Sim | null>(null);
  const acc = useRef(0);
  const got = useMemo(() => refine(raw), [raw]);
  const ok = got.line.length > 1;
  const mass = massOfStroke({ ink: "normal", points: got.line });
  const boxes = Math.max(0, got.line.length - 1);
  const loop = useLoop(run, (dt) => {
    if (!sim.current) return;
    acc.current += dt;
    while (acc.current >= STEP) {
      acc.current -= STEP;
      sim.current.step();
      sim.current.events = [];
    }
    paint((n) => n + 1);
    if (sim.current.tick > 420) setRun(false);
  });
  const drop = () => {
    sim.current = new Sim(ROOM, [{ ink: "normal", points: got.line.map(([x, y]): P => [x, Math.max(0.55, y)]), tick: 0 }]);
    acc.current = 0;
    setRun(true);
  };
  const stop = () => {
    sim.current = null;
    setRun(false);
  };
  const thing = sim.current?.things.find((t) => t.kind === "ink");
  const now = thing ? { p: thing.body.getPosition(), a: thing.body.getAngle(), points: thing.strokes[0].points } : null;
  const pieces = (points: readonly P[]) => (
    <>
      {points.slice(1).map((b, i) => {
        const a = points[i];
        const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
        return <rect key={i} x={px(a[0])} y={py(a[1], H) - (THICK / 2) * U} width={long * U} height={THICK * U} transform={`rotate(${(-Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI} ${px(a[0])} ${py(a[1], H)})`} fill={i % 2 ? "#A9C4FF" : "#FFCFA8"} stroke={INK} strokeWidth="1.2" />;
      })}
      {points.map((p, i) => <circle key={i} cx={px(p[0])} cy={py(p[1], H)} r={(THICK / 2) * U} fill="none" stroke={INK} strokeWidth="1.2" />)}
    </>
  );
  return (
    <Lab innerRef={loop} title="선을 그어 속을 들여다보기" note="빈 곳에 선을 그어요. 단계를 바꿔 가며 같은 선을 겹쳐 보고 떨어뜨려 보세요.">
      <Pad h={H} label="선을 긋는 칸" onStart={stop} onDraw={setRaw}>
        <rect y={py(0.4, H)} width={10 * U} height={0.4 * U} fill="#A7DB6A" />
        {now ? (
          <g transform={`translate(${px(now.p.x)} ${py(now.p.y, H)}) rotate(${(-now.a * 180) / Math.PI}) translate(0 ${-H * U})`}>
            {pieces(now.points)}
            <Center x={0} y={0} h={H} />
          </g>
        ) : (
          <>
            {view !== "hand" && <Line points={raw} h={H} color="#151723" width={2} opacity={0.3} />}
            {view === "hand" && raw.map((p, i) => <circle key={i} cx={px(p[0])} cy={py(p[1], H)} r="2.6" fill={BLUE} />)}
            {view === "even" && got.even.map((p, i) => <circle key={i} cx={px(p[0])} cy={py(p[1], H)} r="2.6" fill={BLUE} />)}
            {view === "line" && <><Line points={got.line} h={H} color={BLUE} width={2.5} />{got.line.map((p, i) => <circle key={i} cx={px(p[0])} cy={py(p[1], H)} r="4" fill={CORAL} stroke={INK} strokeWidth="1.5" />)}</>}
            {view === "body" && ok && <>{pieces(got.line)}<Center x={mass.x} y={mass.y} h={H} /></>}
          </>
        )}
        <Ball x={9.2} y={0.82} r={0.42} h={H} />
      </Pad>
      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        <Choice label="단계" value={view} onChange={(v) => { stop(); setView(v); }} options={[["hand", "손의 점"], ["even", "고른 간격"], ["line", "줄인 선"], ["body", "물체"]]} />
        <span className="ml-auto"><Action onClick={now ? stop : drop} disabled={!ok}>{now ? "되돌리기" : "떨어뜨리기"}</Action></span>
      </div>
      <div className="mt-1.5"><Choice label="보기 그림" value={"" as string} onChange={(k) => { stop(); setRaw(SHAPES[k]); }} options={[["hook", "ㄴ자"], ["arch", "둥근 지붕"], ["curl", "소용돌이"]]} /></div>
      <p role="status" className="mt-3 text-[15px] tabular-nums">
        {ok ? `손의 점 ${raw.length}개 → 고른 점 ${got.even.length}개 → 남은 점 ${got.line.length}개. 네모 ${boxes}개와 원으로 된 ${mass.mass.toFixed(2)}kg짜리 물체예요. 강철로 그으면 ${(mass.mass * INKS.steel.density).toFixed(2)}kg이에요.` : "조금 더 길게 그어 보세요."}
      </p>
    </Lab>
  );
}
