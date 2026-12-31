"use client";

import { useRef, useState } from "react";
import { exponential, theory } from "@/engines/airport/queueing";
import { createRandom, type Random } from "@/engines/random";
import { Slider } from "../face-match/slider";
import { Action, BLUE, INK, Lab, Legend, ORANGE, useLoop } from "../gravity/plot";
import { Choice } from "../motion/controls";

const MODES = [{ id: "pool", label: "한 줄로 서기" }, { id: "split", label: "줄 따로 서기" }] as const;
const SPEEDS = [{ id: "1", label: "느리게" }, { id: "8", label: "8배" }, { id: "60", label: "60배" }] as const;
interface World {
  random: Random;
  time: number;
  next: number;
  lines: number[][];
  /** 창구마다 지금 손님이 끝나는 시각. 비었으면 0. */
  ends: number[];
  served: number;
  waited: number;
  count: number;
  /** 줄 길이를 시간에 대해 더한 값과 창구가 일한 시간. */
  area: number;
  busy: number;
}
const fresh = (seed: number, lanes: number): World => ({ random: createRandom(seed), time: 0, next: 0, lines: Array.from({ length: lanes }, () => []), ends: Array<number>(lanes).fill(0), served: 0, waited: 0, count: 0, area: 0, busy: 0 });
/** 다음 일이 일어나는 순간으로 건너뛰며 until까지 움직인다. */
function run(w: World, until: number, rate: number, mean: number, split: boolean) {
  while (w.time < until) {
    const at = Math.min(w.next, until, ...w.ends.filter((e) => e > 0));
    const dt = at - w.time;
    w.area += w.lines.reduce((s, l) => s + l.length, 0) * dt;
    w.busy += w.ends.filter((e) => e > 0).length * dt;
    w.time = at;
    w.ends.forEach((e, i) => {
      if (e > 0 && e <= at) {
        w.ends[i] = 0;
        w.served++;
      }
    });
    if (w.next <= at) {
      w.lines[split ? w.random.int(w.lines.length) : 0].push(at);
      w.next = at + exponential(w.random, 1 / rate);
    }
    w.ends.forEach((e, i) => {
      const line = w.lines[split ? i : 0];
      if (e || !line.length) return;
      w.waited += at - line.shift()!;
      w.count++;
      w.ends[i] = at + exponential(w.random, mean);
    });
  }
}
const say = (s: number) => (!Number.isFinite(s) ? "끝없음" : s >= 5400 ? `${(s / 3600).toFixed(1)}시간` : s >= 90 ? `${(s / 60).toFixed(1)}분` : `${s.toFixed(1)}초`);

/** 검색대의 수, 도착, 처리 시간을 바꾸며 줄을 지켜본다. */
export function QueueProbe() {
  const [lanes, setLanes] = useState(3);
  const [arrive, setArrive] = useState(5);
  const [mean, setMean] = useState(30);
  const [mode, setMode] = useState<"pool" | "split">("pool");
  const [speed, setSpeed] = useState<"1" | "8" | "60">("8");
  const [on, setOn] = useState(false);
  const [seed, setSeed] = useState(1);
  const world = useRef<World | null>(null);
  const [view, setView] = useState<{ lines: number[]; busy: boolean[]; time: number; served: number; wait: number; long: number; used: number } | null>(null);
  const rate = arrive / 60;
  const show = (w: World) => setView({ lines: w.lines.map((l) => l.length), busy: w.ends.map((e) => e > 0), time: w.time, served: w.served, wait: w.count ? w.waited / w.count : 0, long: w.time ? w.area / w.time : 0, used: w.time ? w.busy / w.time / w.ends.length : 0 });
  const reset = () => {
    world.current = null;
    setView(null);
  };
  const go = (seconds: number) => {
    const w = (world.current ??= fresh(seed, lanes));
    run(w, w.time + seconds, rate, mean, mode === "split");
    show(w);
  };
  const ref = useLoop(on, (dt) => go(dt * +speed));
  const change = <T,>(set: (v: T) => void) => (v: T) => {
    set(v);
    reset();
  };
  const want = mode === "pool" ? theory(rate, 1 / mean, lanes) : theory(rate / lanes, 1 / mean, 1);
  const line = mode === "pool" ? want.line : want.line * lanes;
  const queues = view?.lines ?? Array<number>(lanes).fill(0);
  const dots = (n: number) => (
    <span className="flex min-w-0 flex-1 flex-wrap content-start items-center gap-1">
      {Array.from({ length: Math.min(n, 48) }, (_, i) => <span key={i} className="size-2.5 rounded-full bg-[#D9622B]" />)}
      {n > 48 && <span className="text-[13px] tabular-nums">+{n - 48}</span>}
    </span>
  );
  const rows = [["창구가 일하는 비율", view ? `${Math.round(view.used * 100)}%` : "–", `${Math.round(want.busy * 100)}%`], ["평균 기다림", view ? say(view.wait) : "–", say(want.time)], ["줄의 평균 길이", view ? `${view.long.toFixed(1)}명` : "–", Number.isFinite(line) ? `${line.toFixed(1)}명` : "끝없음"]];
  return (
    <Lab innerRef={ref} title="검색대를 몇 개 열까요" note="주황 점이 기다리는 사람이에요. 손님이 오는 간격과 검사 시간은 모두 들쭉날쭉해요.">
      <div className="grid gap-x-6 sm:grid-cols-3">
        <Slider label={`검색대 ${lanes}개`} value={lanes} min={1} max={8} onChange={change(setLanes)} />
        <Slider label={`1분에 ${arrive}명 도착`} value={arrive} min={1} max={15} onChange={change(setArrive)} />
        <Slider label={`한 사람에 평균 ${mean}초`} value={mean} min={5} max={60} step={5} onChange={change(setMean)} />
      </div>
      <div className="flex flex-wrap gap-x-5 gap-y-2">
        <Choice label="줄 서는 법" options={MODES} value={mode} onChange={change(setMode)} />
        <Choice label="빠르기" options={SPEEDS} value={speed} onChange={setSpeed} />
      </div>
      <div aria-hidden="true" className="mt-3 flex min-h-44 gap-3 rounded-control bg-paper p-3">
        {mode === "pool" && <span className="flex flex-1">{dots(queues[0])}</span>}
        <span className={mode === "pool" ? "w-24 shrink-0 space-y-1" : "flex-1 space-y-1"}>
          {Array.from({ length: lanes }, (_, i) => (
            <span key={i} className="flex min-h-7 items-center gap-2">
              {mode === "split" && dots(queues[i] ?? 0)}
              <span className={`flex h-7 w-24 shrink-0 items-center justify-center rounded-lg border border-ink text-[13px] font-semibold ${view?.busy[i] ? "bg-blue text-white" : ""}`}>{view?.busy[i] ? "검사 중" : "비었음"}</span>
            </span>
          ))}
        </span>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <Action onClick={() => setOn(!on)}>{on ? "멈추기" : view ? "이어서 하기" : "문 열기"}</Action>
        <Action onClick={() => go(36_000)}>10시간 건너뛰기</Action>
        <Action onClick={() => { setSeed(seed + 1); reset(); }}>처음부터</Action>
      </div>
      <table className="mt-3 w-full text-left text-[15px] tabular-nums">
        <thead><tr className="border-b border-ink"><th className="py-1 font-semibold">지난 시간 {view ? say(view.time) : "0초"}</th><th className="font-semibold">지금까지</th><th className="font-semibold">이론</th></tr></thead>
        <tbody>{rows.map(([name, now, th]) => <tr key={name} className="border-b border-ink/20"><td className="py-1">{name}</td><td className="font-bold">{now}</td><td>{th}</td></tr>)}</tbody>
      </table>
      <p className="mt-2 text-[15px]">{want.busy >= 1 ? "오는 사람이 처리할 수 있는 만큼을 넘었어요. 줄은 오래 둘수록 계속 길어져요." : want.busy > 0.8 ? "처리할 수는 있지만 아슬아슬해요. 검색대를 하나 늘려 보세요." : "넉넉해요. 검색대를 하나 줄이면 얼마나 달라질까요?"}</p>
    </Lab>
  );
}

/** 1분에 몇 명 올까. 지수 간격을 이어 붙여 센 값과 푸아송 분포를 견준다. */
export function PoissonProbe() {
  const [rate, setRate] = useState(5);
  const [minutes, setMinutes] = useState(60);
  const [seed, setSeed] = useState(2);
  const top = 24;
  const random = createRandom(seed * 71 + rate);
  const seen = Array<number>(top).fill(0);
  const strip: number[] = [];
  let t = exponential(random, 1 / rate);
  for (let m = 0; m < minutes; m++) {
    let n = 0;
    while (t < m + 1) {
      if (m === 0) strip.push(t);
      n++;
      t += exponential(random, 1 / rate);
    }
    seen[Math.min(top - 1, n)]++;
  }
  const want: number[] = [Math.exp(-rate)];
  for (let k = 1; k < top; k++) want.push((want[k - 1] * rate) / k);
  const high = Math.max(...want, ...seen.map((s) => s / minutes)) * 1.08;
  const x = (k: number) => 14 + k * 14.4;
  const y = (p: number) => 150 - (p / high) * 136;
  return (
    <Lab title="1분마다 온 사람을 세어 보면" note="간격을 지수분포에서 뽑아 이어 붙였어요. 막대가 실제로 센 비율, 선이 푸아송 분포예요.">
      <svg viewBox="0 0 360 172" role="img" aria-label={`1분에 평균 ${rate}명일 때 도착한 사람 수의 분포`} className="block w-full rounded-control bg-paper">
        {seen.map((s, k) => s > 0 && <rect key={k} x={x(k) - 5} y={y(s / minutes)} width="10" height={150 - y(s / minutes)} rx="2" fill={BLUE} />)}
        <path d={`M${want.map((p, k) => `${x(k)} ${y(p)}`).join("L")}`} fill="none" stroke={ORANGE} strokeWidth="2" />
        {want.map((p, k) => <circle key={k} cx={x(k)} cy={y(p)} r="2.6" fill={ORANGE} />)}
        <path d="M6 150H354" stroke={INK} />
        {want.map((_, k) => k % 3 === 0 && <text key={k} x={x(k)} y="165" fontSize="10" textAnchor="middle" fill={INK}>{k}명</text>)}
      </svg>
      <Legend items={[{ color: BLUE, name: `센 비율 (${minutes.toLocaleString("ko-KR")}분)` }, { color: ORANGE, name: "푸아송 분포" }]} />
      <p className="mt-3 text-[14px]">처음 1분 동안 도착한 순간</p>
      <div aria-hidden="true" className="relative mt-1 h-7 rounded-lg bg-paper">{strip.map((s) => <span key={s} className="absolute top-1 h-5 w-1 rounded bg-[#D9622B]" style={{ left: `${s * 99}%` }} />)}</div>
      <div className="mt-3"><Slider label={`1분에 평균 ${rate}명`} value={rate} min={1} max={14} onChange={setRate} /></div>
      <Choice label="지켜본 시간" options={[{ id: "60", label: "1시간" }, { id: "600", label: "10시간" }, { id: "20000", label: "2만 분" }]} value={String(minutes) as "60" | "600" | "20000"} onChange={(v) => setMinutes(+v)} />
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <Action onClick={() => setSeed(seed + 1)}>다시 세기</Action>
        <p role="status" className="text-[15px] tabular-nums">한 명도 오지 않은 1분은 {seen[0]}번. 이론으로는 {(want[0] * minutes).toFixed(1)}번이에요.</p>
      </div>
    </Lab>
  );
}

/** 바쁨과 기다림의 곡선. */
export function BusyProbe() {
  const [busy, setBusy] = useState(80);
  const [lanes, setLanes] = useState(1);
  const wait = (b: number) => theory(b * lanes, 1, lanes).time;
  const xs = Array.from({ length: 96 }, (_, i) => i / 100 + 0.02);
  const [x, y] = [(b: number) => 34 + b * 316, (t: number) => 166 - Math.min(20.5, t) * 7.6];
  const now = wait(busy / 100);
  const more = theory(((busy / 100) * lanes), 1, lanes + 1).time;
  return (
    <Lab title="바쁜 정도를 끝까지 올려 보세요" note="세로는 평균 기다림이에요. 한 사람을 검사하는 시간을 1로 놓았어요.">
      <svg viewBox="0 0 368 190" role="img" aria-label={`이용률 ${busy}%일 때 기다림은 검사 시간의 ${now.toFixed(2)}배`} className="block w-full rounded-control bg-paper">
        {[0, 5, 10, 15, 20].map((t) => <g key={t}><path d={`M34 ${y(t)}H350`} stroke={INK} strokeOpacity={t ? 0.12 : 1} /><text x="28" y={y(t) + 3.5} fontSize="10" textAnchor="end" fill={INK}>{t}</text></g>)}
        {[0, 25, 50, 75, 100].map((b) => <text key={b} x={x(b / 100)} y="182" fontSize="10" textAnchor="middle" fill={INK}>{b}%</text>)}
        <path d={`M${xs.filter((b) => wait(b) < 20.4).map((b) => `${x(b)} ${y(wait(b))}`).join("L")}`} fill="none" stroke={BLUE} strokeWidth="2.5" />
        <path d={`M${x(busy / 100)} 166V${y(now)}`} stroke={ORANGE} strokeWidth="1.5" strokeDasharray="3 4" />
        <circle cx={x(busy / 100)} cy={y(now)} r="6" fill={ORANGE} stroke="#fff" strokeWidth="2" />
      </svg>
      <div className="mt-2 grid gap-x-6 sm:grid-cols-2">
        <Slider label={`창구가 일하는 비율 ${busy}%`} value={busy} min={5} max={98} onChange={setBusy} />
        <Slider label={`창구 ${lanes}개`} value={lanes} min={1} max={10} onChange={setLanes} />
      </div>
      <p role="status" className="text-[15px] tabular-nums">평균 기다림은 검사 시간의 <b>{now.toFixed(2)}배</b>. 손님은 그대로 두고 창구를 하나 더 열면 {more.toFixed(2)}배로 줄어요.</p>
    </Lab>
  );
}
