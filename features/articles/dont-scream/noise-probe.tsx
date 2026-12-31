"use client";

import { useMemo, useState } from "react";
import { createRandom } from "@/engines/random";
import { DEFAULT_PROFILE, GATE, Gauge, HOP, fromDb } from "@/engines/scream/level";
import { Slider } from "../face-match/slider";
import { BLUE, INK, Lab, Legend, ORANGE } from "../gravity/plot";
import { Check } from "../motion/controls";
import { Chart, FAINT, Values, level, line } from "./chart";

const STEP = HOP / 48000;
const LONG = 24;
const COUNT = Math.round(LONG / STEP);
/** 24초짜리 방. 딸깍 넷, 6초의 속삭임, 10초부터 켜지는 에어컨, 19초의 말소리. */
function room(spread: number) {
  const random = createRandom(4);
  const normal = () => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
  return Float64Array.from({ length: COUNT }, (_, i) => {
    const t = i * STEP;
    let db = (t > 10 ? -52 : -60) + normal() * spread;
    if ([2, 4.2, 9.5, 16].some((a) => t >= a && t < a + STEP * 2)) db = -30;
    if (t > 6 && t < 7.4) db = -46 + normal() * 2;
    if (t > 19 && t < 20.6) db = -31 + normal() * 2.5;
    return db;
  });
}
/** 문턱, 이력, 가운데 값, 바닥 따라가기를 하나씩 켜고 끈다. */
export function GateProbe() {
  const [spread, setSpread] = useState(1.6);
  const [open, setOpen] = useState<number>(GATE);
  const [twin, setTwin] = useState(false);
  const [mid, setMid] = useState(false);
  const [follow, setFollow] = useState(false);
  const db = useMemo(() => room(spread), [spread]);
  const run = useMemo(() => {
    const on = new Uint8Array(COUNT);
    const floors = new Float64Array(COUNT);
    let floor = -58;
    let state = false;
    let starts = 0;
    let bucket: number[] = [];
    const recent: number[] = [];
    for (let i = 0; i < COUNT; i++) {
      recent.push(db[i]);
      if (recent.length > 7) recent.shift();
      const v = mid ? [...recent].sort((a, b) => a - b)[recent.length >> 1] : db[i];
      const next: boolean = v > floor + (state && twin ? open / 2 : open);
      if (next && !state) starts++;
      state = next;
      on[i] = state ? 1 : 0;
      if (follow) {
        bucket.push(db[i]);
        if (bucket.length * STEP >= 1.5) {
          const goal = Math.min(-42, bucket.sort((a, b) => a - b)[bucket.length >> 1] + 1.5);
          floor += Math.max(-3.75, Math.min(0.75, goal - floor));
          bucket = [];
        }
      }
      floors[i] = floor;
    }
    return { on, floors, starts };
  }, [db, open, twin, mid, follow]);
  const share = (a: number, b: number) => {
    const part = run.on.subarray(Math.round(a / STEP), Math.round(b / STEP));
    return (part.reduce((s, v) => s + v, 0) / part.length) * 100;
  };
  return (
    <Lab title="속삭임과 말소리만 남겨 보세요" note="만든 방 24초입니다. 딸깍 네 번, 6초에 속삭임, 10초부터 에어컨, 19초에 말소리가 있습니다. 진짜 말한 것은 두 번뿐입니다.">
      <Chart
        label={`24초 동안 문이 ${run.starts}번 열림`}
        draw={(c, w, h) => {
          const y = (v: number) => 6 + ((-24 - v) / 44) * (h - 24);
          for (let i = 0; i < COUNT; i++)
            if (run.on[i]) {
              c.fillStyle = "rgba(217,98,43,.28)";
              c.fillRect((i / COUNT) * w, 0, w / COUNT + 0.6, h);
            }
          line(c, COUNT, (i) => [(i / COUNT) * w, y(db[i])], INK, 1);
          line(c, COUNT, (i) => [(i / COUNT) * w, y(run.floors[i] + open)], BLUE, 2);
          for (const v of [-30, -40, -50, -60]) level(c, w, y(v), FAINT, `${v}`);
        }}
      />
      <Legend items={[{ color: INK, name: "크기(dBFS)" }, { color: BLUE, name: "여는 문턱" }, { color: ORANGE, name: "문이 열린 때" }]} />
      <Values rows={[["문이 열린 횟수", `${run.starts}번`], ["속삭임을 들은 비율", `${share(6.05, 7.35).toFixed(0)}%`], ["말소리를 들은 비율", `${share(19.05, 20.5).toFixed(0)}%`], ["에어컨에 속은 비율", `${share(16.5, 18.9).toFixed(0)}%`]]} />
      <div className="mt-3 flex flex-wrap gap-x-5">
        <Check label="닫는 문턱을 따로" checked={twin} onChange={setTwin} />
        <Check label="가운데 값 7개" checked={mid} onChange={setMid} />
        <Check label="바닥 따라가기" checked={follow} onChange={setFollow} />
      </div>
      <div className="mt-2 grid gap-x-6 sm:grid-cols-2">
        <Slider label={`문턱: 바닥보다 ${open.toFixed(1)}dB 위`} value={open} min={1} max={16} step={0.5} onChange={setOpen} />
        <Slider label={`잡음의 흔들림 ${spread.toFixed(1)}dB`} value={spread} min={0.4} max={4} step={0.1} onChange={setSpread} />
      </div>
    </Lab>
  );
}

/** 게임의 게이지에 말소리를 넣고 스피커에서 돌아온 소리를 뺀다. */
export function SpillProbe() {
  const [leak, setLeak] = useState(0.1);
  const [game, setGame] = useState(-18);
  const [guess, setGuess] = useState(true);
  const { mine, raw } = useMemo(() => {
    const gauge = new Gauge({ ...DEFAULT_PROFILE, leak: guess ? leak : 0 });
    const n = Math.round(6 / STEP);
    const [mine, raw] = [new Float64Array(n), new Float64Array(n)];
    for (let i = 0; i < n; i++) {
      const t = i * STEP;
      const out = t > 1 && t < 5 ? fromDb(game) * (0.75 + 0.25 * Math.sin(t * 9)) : 0;
      const voice = t > 3 && t < 4 ? fromDb(-30) : fromDb(-60);
      mine[i] = gauge.push({ rms: Math.hypot(voice, out * leak), peak: 0, seconds: STEP }, out);
      raw[i] = t > 1 && t < 5 ? 1 : 0;
    }
    return { mine, raw };
  }, [leak, game, guess]);
  const n = mine.length;
  const most = (a: number, b: number) => Math.max(...mine.slice(Math.round(a / STEP), Math.round(b / STEP)));
  return (
    <Lab title="괴물이 자기 소리를 듣고 달려온다면" note="1초부터 5초까지 게임이 스피커로 소리를 내고, 3초에 사람이 1초 동안 말합니다.">
      <Chart
        label={`게이지. 말하기 전 가장 큰 값 ${most(1, 2.9).toFixed(0)}, 말할 때 ${most(3, 4).toFixed(0)}`}
        draw={(c, w, h) => {
          const y = (v: number) => h - 8 - (v / 100) * (h - 16);
          c.fillStyle = "rgba(41,70,232,.1)";
          const first = raw.indexOf(1);
          c.fillRect((first / n) * w, 0, ((raw.lastIndexOf(1) - first) / n) * w, h);
          for (const v of [0, 40, 80]) level(c, w, y(v), FAINT, `${v}`);
          line(c, n, (i) => [(i / (n - 1)) * w, y(mine[i])], ORANGE, 2.5);
        }}
      />
      <Legend items={[{ color: ORANGE, name: "게이지" }, { color: "#C9D0FA", name: "게임이 소리를 내는 동안" }]} />
      <Values rows={[["게임 소리만 날 때", most(1, 2.9).toFixed(0)], ["사람이 말할 때", most(3.2, 4).toFixed(0)], ["돌아온 크기", `${(20 * Math.log10(fromDb(game) * leak)).toFixed(0)}dBFS`], ["뺀 크기", guess ? `${(20 * Math.log10(fromDb(game) * leak * 1.5)).toFixed(0)}dBFS` : "안 뺌"]]} />
      <Check label="돌아온 소리를 어림해서 빼기" checked={guess} onChange={setGuess} />
      <div className="grid gap-x-6 sm:grid-cols-2">
        <Slider label={`마이크로 돌아오는 비율 ${(leak * 100).toFixed(0)}%`} value={leak} min={0} max={0.4} step={0.01} onChange={setLeak} />
        <Slider label={`게임 소리 ${game}dBFS`} value={game} min={-40} max={-6} onChange={setGame} />
      </div>
    </Lab>
  );
}
