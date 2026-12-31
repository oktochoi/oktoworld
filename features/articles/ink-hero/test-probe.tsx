"use client";

import { useDeferredValue, useMemo, useState } from "react";
import type { P } from "@/engines/ink/geometry";
import { play } from "@/engines/ink/generate";
import { levelOf } from "@/engines/ink/levels";
import { decode } from "@/engines/ink/replay";
import { Sim } from "@/engines/ink/sim";
import type { Stroke } from "@/engines/ink/stroke";
import solutions from "@/engines/ink/solutions.json";
import { createRandom } from "@/engines/random";
import { Slider } from "../face-match/slider";
import { Action, INK, Lab, Legend } from "../gravity/plot";
import { Choice } from "./pad";
import { Bones, GREEN, Line, px, py, RED, U } from "./parts";

const N = 40;
const best = (id: string) => decode((solutions as Record<string, string[]>)[id][0], levelOf(id)!)!;
/** 저장된 풀이를 조금씩 어긋나게 그어 본다. 게임과 같은 물리로 끝까지 돌린다. */
export function ShakeProbe() {
  const [id, setId] = useState("06");
  const [error, setError] = useState(0.1);
  const [seed, setSeed] = useState(1);
  const late = useDeferredValue(error);
  const level = levelOf(id)!;
  const tries = useMemo(() => {
    const l = levelOf(id)!;
    const r = createRandom(seed * 97 + 3);
    const probe = new Sim(l);
    return Array.from({ length: N }, () => {
      const strokes: Stroke[] = best(id).map((s) => {
        const [dx, dy] = [(r() - 0.5) * 2 * late, (r() - 0.5) * 2 * late];
        return { ...s, points: s.points.map(([x, y]): P => [x + dx, y + dy]) };
      });
      const legal = strokes.every((s) => s.points.every((p, i) => !i || probe.free(s.points[i - 1], p)));
      return { strokes, legal, won: legal && play(l, strokes).status === "won" };
    });
  }, [id, late, seed]);
  const legal = tries.filter((t) => t.legal);
  const won = legal.filter((t) => t.won).length;
  return (
    <Lab title={`풀이를 ${N}번 어긋나게 그어 보기`} note="선마다 게임의 물리를 끝까지 돌린 결과예요.">
      <Choice label="층" value={id} onChange={setId} options={[["02", "02 굴러오는 바위"], ["06", "06 고무 잉크"], ["10", "10 연쇄 반응"]]} />
      <svg viewBox={`0 0 ${10 * U} ${8 * U}`} role="img" aria-label={`${level.name}에서 이긴 선 ${won}개와 진 선 ${legal.length - won}개`} className="mt-3 block w-full rounded-control">
        <Bones level={level} h={8} />
        {legal.map((t, i) => t.strokes.map((s, k) => <Line key={`${i}-${k}`} points={s.points} h={8} color={t.won ? GREEN : RED} width={2} opacity={0.7} />))}
      </svg>
      <Legend items={[{ color: GREEN, name: "구한 선" }, { color: RED, name: "못 구한 선" }]} />
      <Slider label={`손의 오차 ±${(error * 100).toFixed(0)}cm`} value={error} min={0} max={0.5} step={0.01} onChange={setError} />
      <div className="flex flex-wrap items-center gap-3">
        <Action onClick={() => setSeed(seed + 1)}>다시 뽑기</Action>
        <p role="status" className="text-[15px] tabular-nums">그을 수 있는 {legal.length}개 가운데 <b>{won}개</b>가 옥토를 구했어요.</p>
      </div>
    </Lab>
  );
}
const COLORS = ["#2946E8", "#D9622B", "#2E7D4F", "#9A4FC4"];
const HIGH = 9.5;
/** 화면이 갱신되는 빠르기를 걸음의 길이로 쓰면 같은 옥토가 다른 길로 간다. */
export function PaceProbe() {
  const [fixed, setFixed] = useState("loose");
  const paths = useMemo(() => {
    const level = levelOf("07")!;
    return [30, 60, 90, 144].map((hz) => {
      const sim = new Sim(level, best("07"));
      if (fixed === "loose") sim.dt = 1 / hz;
      const octo = sim.octos[0].thing;
      const line: P[] = [];
      const n = fixed === "loose" ? hz * 5 : 300;
      let acc = 0;
      const once = () => {
        sim.step();
        const p = octo.body.getPosition();
        line.push([p.x, p.y]);
      };
      if (fixed === "loose") for (let i = 0; i < n && sim.status === "run"; i++) once();
      else
        for (let i = 0; i < hz * 5 && sim.status === "run"; i++) {
          acc += 1 / hz + 1e-12;
          while (acc >= 1 / 60) {
            acc -= 1 / 60;
            once();
          }
        }
      return { hz, line, got: sim.status === "won" };
    });
  }, [fixed]);
  return (
    <Lab title="화면의 빠르기를 걸음으로 쓴다면" note="07층의 같은 고무 트램펄린에 같은 옥토를 떨어뜨렸어요.">
      <Choice label="걸음의 길이" value={fixed} onChange={setFixed} options={[["loose", "화면을 따라가는 걸음"], ["fixed", "언제나 1/60초"]]} />
      <svg viewBox={`0 0 ${10 * U} ${HIGH * U}`} role="img" aria-label="화면 빠르기마다 옥토가 지난 길" className="mt-3 block w-full rounded-control">
        <Bones level={levelOf("07")!} h={HIGH} />
        {levelOf("07")!.items.map((i, k) => i.t === "star" && <circle key={k} cx={px(i.x)} cy={py(i.y, HIGH)} r="12" fill="#FFCA45" stroke={INK} strokeWidth="2" />)}
        {best("07").map((s, i) => <Line key={i} points={s.points} h={HIGH} color={INK} />)}
        {paths.map((p, i) => <polyline key={p.hz} points={p.line.map(([x, y]) => `${px(x)},${py(y, HIGH)}`).join(" ")} fill="none" stroke={COLORS[i]} strokeWidth={fixed === "fixed" ? 8 - i * 2 : 2.5} />)}
      </svg>
      <Legend items={paths.map((p, i) => ({ color: COLORS[i], name: `${p.hz}Hz ${p.got ? "별에 닿음" : "닿지 못함"}` }))} />
    </Lab>
  );
}
