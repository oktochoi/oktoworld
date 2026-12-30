"use client";

import { useState } from "react";
import { Markov, N } from "@/engines/nemesis/markov";
import { Lab, Legend, BLUE, INK } from "../gravity/plot";
import { Slider } from "../face-match/slider";

const ARROW = ["→", "↘", "↓", "↙", "←", "↖", "↑", "↗", "멈춤", "대시"];
/** 단추를 놓는 자리. 가운데가 멈춤이다. */
const PAD = [5, 6, 7, 4, 8, 0, 3, 2, 1];

interface State {
  model: Markov;
  before: number;
  now: number;
  right: number;
  same: number;
  n: number;
  said: number | null;
}
const fresh = (): State => ({ model: new Markov({ alpha: 0.4, keep: 1 }), before: 8, now: 8, right: 0, same: 0, n: 0, said: null });

/** 읽는 사람이 고른 방향으로 전이표가 쌓이고, 다음을 미리 맞힌다. */
export function MarkovProbe() {
  const [s, setS] = useState(fresh);
  const move = (next: number) => {
    const said = s.model.guess(s.before, s.now);
    const model = new Markov({ alpha: 0.4, keep: 1 });
    model.counts.set(s.model.counts);
    model.observe(s.before, s.now, next);
    setS({ model, before: s.now, now: next, right: s.right + (said === next ? 1 : 0), same: s.same + (s.now === next ? 1 : 0), n: s.n + 1, said });
  };
  const top = Math.max(1, ...s.model.counts);
  const guess = s.model.guess(s.before, s.now);
  const row = Array.from({ length: N - 1 }, (_, j) => s.model.probability(s.before, s.now, j));
  return (
    <Lab title="스무 번쯤 눌러 보세요. 표가 다음을 맞히기 시작해요" note="기계는 누르기 전에 먼저 추측해요. 일정한 순서를 되풀이하면 금세 들켜요.">
      <div className="grid gap-5 sm:grid-cols-[176px_1fr]">
        <div>
          <div role="group" aria-label="움직일 방향" className="grid grid-cols-3 gap-1.5">
            {PAD.map((i) => (
              <button key={i} type="button" onClick={() => move(i)} aria-label={i === 8 ? "멈춤" : `${ARROW[i]} 방향`} className={`min-h-[52px] rounded-control text-lg font-bold ${s.now === i ? "bg-blue text-white" : "bg-paper text-ink hover:bg-white"}`}>
                {i === 8 ? <span className="text-sm">멈춤</span> : ARROW[i]}
              </button>
            ))}
          </div>
          <p role="status" className="mt-3 text-[15px] leading-normal tabular-nums">
            {s.n ? (
              <>
                방금 추측 <b>{ARROW[s.said!]}</b>, 실제 <b>{ARROW[s.now]}</b>
                <br />
                표가 맞힌 비율 <b>{Math.round((s.right / s.n) * 100)}%</b> ({s.right}/{s.n})
                <br />
                &lsquo;그대로&rsquo;만 말했다면 <b>{Math.round((s.same / s.n) * 100)}%</b>
              </>
            ) : (
              "아직 아무것도 몰라요."
            )}
          </p>
          <button type="button" onClick={() => setS(fresh())} className="mt-2 min-h-11 rounded-control border border-ink px-4 text-[15px] font-semibold">
            처음부터
          </button>
        </div>
        <div>
          <table className="w-full table-fixed border-separate border-spacing-[2px] text-center text-[13px] tabular-nums">
            <caption className="mb-1 text-left text-[14px] font-semibold">줄은 지금, 칸은 다음 움직임이고 숫자는 센 횟수</caption>
            <thead>
              <tr>
                <th scope="col" className="w-9 text-[12px]">지금</th>
                {ARROW.slice(0, 9).map((a) => (
                  <th key={a} scope="col" className="text-[12px]">{a === "멈춤" ? "■" : a}<span className="sr-only">{a}</span></th>
                ))}
              </tr>
            </thead>
            <tbody>
              {ARROW.slice(0, 9).map((a, i) => (
                <tr key={a} className={i === s.now ? "outline outline-2 outline-ink" : undefined}>
                  <th scope="row">{a === "멈춤" ? "■" : a}<span className="sr-only">{a}</span></th>
                  {ARROW.slice(0, 9).map((b, j) => {
                    const v = s.model.counts[i * N + j];
                    const share = v / top;
                    return (
                      <td key={b} className="h-7 rounded-[4px]" style={{ background: v ? `rgba(41,70,232,${0.15 + 0.85 * share})` : "rgb(255 255 255 / .55)", color: share > 0.4 ? "#fff" : INK }}>
                        {v || ""}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-2 text-[15px]">
            다음 추측은 <b>{ARROW[guess]}</b>, 확률 <b className="tabular-nums">{Math.round(row[guess] * 100)}%</b>
          </p>
        </div>
      </div>
    </Lab>
  );
}

const COUNTS = [7, 2, 1, 0, 0, 0];
const NAMES = ["그대로", "↘", "↓", "↙", "←", "나머지 다섯"];
/** 세 번밖에 못 본 줄에 조금씩 더하면 어떻게 달라지는가. */
export function SmoothProbe() {
  const [alpha, setAlpha] = useState(0.4);
  const [times, setTimes] = useState(1);
  const cells = COUNTS.map((c) => c * times);
  const sum = cells.reduce((a, b) => a + b, 0) + alpha * 10;
  const p = cells.map((c, i) => (i === 5 ? (5 * alpha) / sum : (c + alpha) / sum));
  return (
    <Lab title="본 적 없는 칸에 얼마를 줄까요" note="검은 눈금이 센 그대로의 비율이고, 막대가 더한 뒤의 확률이에요.">
      <ul className="space-y-2">
        {NAMES.map((name, i) => {
          const raw = cells[i] / (10 * times);
          return (
            <li key={name} className="grid grid-cols-[86px_1fr_52px] items-center gap-2 text-[15px]">
              <span>{name}</span>
              <span className="relative h-5 rounded-[4px] bg-paper">
                <span className="absolute inset-y-0 left-0 rounded-[4px]" style={{ width: `${p[i] * 100}%`, background: BLUE }} />
                <span className="absolute -inset-y-1 w-[3px] bg-ink" style={{ left: `calc(${raw * 100}% - 1px)` }} />
              </span>
              <span className="text-right font-semibold tabular-nums">{(p[i] * 100).toFixed(1)}%</span>
            </li>
          );
        })}
      </ul>
      <Legend items={[{ color: BLUE, name: "더한 뒤의 확률" }, { color: INK, name: "센 그대로의 비율" }]} />
      <div className="mt-3 grid gap-x-6 sm:grid-cols-2">
        <Slider label={`칸마다 더하는 값 α = ${alpha.toFixed(1)}`} value={alpha} min={0} max={5} step={0.1} onChange={setAlpha} />
        <Slider label={`표본 ${10 * times}개`} value={times} min={1} max={20} onChange={setTimes} />
      </div>
    </Lab>
  );
}
