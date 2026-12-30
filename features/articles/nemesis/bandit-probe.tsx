"use client";

import { useState } from "react";
import { Bandit, beta } from "@/engines/nemesis/bandit";
import { createRandom } from "@/engines/random";
import { Action, BLUE, INK, Lab, Legend, ORANGE, Plot, dot, trace } from "../gravity/plot";
import { Slider } from "../face-match/slider";
import { Choice } from "../motion/controls";

const TRUE = [0.1, 0.18, 0.25, 0.33, 0.45];
const NAMES = ["직선", "부채꼴", "폭발", "돌진", "예측"];
const POLICY = [
  { id: "greedy0", label: "탐욕" },
  { id: "greedy", label: "가끔 딴짓" },
  { id: "ucb", label: "UCB1" },
  { id: "thompson", label: "톰프슨" },
] as const;
type PolicyId = (typeof POLICY)[number]["id"];
const T = 400;

function play(policy: PolicyId, seed: number) {
  const random = createRandom(seed);
  const b = new Bandit(5, { policy: policy === "greedy0" ? "greedy" : policy, keep: 1, epsilon: policy === "greedy" ? 0.1 : 0 });
  const picks: number[] = [];
  const regret: number[] = [];
  let sum = 0;
  for (let t = 0; t < T; t++) {
    const i = b.choose(random);
    b.learn(i, random() < TRUE[i] ? 1 : 0);
    picks.push(i);
    sum += 0.45 - TRUE[i];
    regret.push(sum);
  }
  return { b, picks, regret, sum };
}
/** 같은 다섯 전략을 네 가지 방법으로 고른다. */
export function BanditProbe() {
  const [policy, setPolicy] = useState<PolicyId>("greedy0");
  const [seed, setSeed] = useState(4);
  const { b, picks, sum } = play(policy, seed);
  return (
    <Lab title="공격 다섯 가지, 기회 400번" note="실제 적중률은 기계에게 비밀이에요. 점 하나가 한 번의 선택이고 왼쪽부터 차례예요.">
      <Choice label="고르는 방법" options={POLICY} value={policy} onChange={setPolicy} />
      <ul className="mt-4 space-y-1.5">
        {NAMES.map((name, i) => (
          <li key={name} className="grid grid-cols-[58px_1fr_84px] items-center gap-2 text-[14px]">
            <span className="font-semibold">{name}<span className="block text-[12px] font-normal tabular-nums">{Math.round(TRUE[i] * 100)}%</span></span>
            <svg viewBox="0 0 400 26" preserveAspectRatio="none" aria-hidden="true" className="h-7 w-full rounded-[4px] bg-paper">
              {picks.map((p, t) => p === i && <path key={t} d={`M${t} 4V22`} stroke={i === 4 ? BLUE : INK} strokeOpacity={i === 4 ? 1 : 0.65} strokeWidth="1.3" />)}
            </svg>
            <span className="text-right tabular-nums">{Math.round(b.arms[i].tries)}번</span>
          </li>
        ))}
      </ul>
      <p role="status" className="mt-3 text-[15px] tabular-nums">
        놓친 적중 <b>{sum.toFixed(1)}번</b>. 처음부터 가장 좋은 것만 골랐다면 0번이에요.
      </p>
      <div className="mt-3">
        <Action onClick={() => setSeed(seed + 1)}>운을 바꿔 다시</Action>
      </div>
    </Lab>
  );
}

const density = (x: number, a: number, b: number) => (a - 1) * Math.log(x) + (b - 1) * Math.log(1 - x);
function shape(a: number, b: number) {
  const xs = Array.from({ length: 199 }, (_, i) => (i + 1) / 200);
  const logs = xs.map((x) => density(x, a, b));
  const top = Math.max(...logs);
  const raw = logs.map((v) => Math.exp(v - top));
  const area = raw.reduce((p, q) => p + q, 0) / 200;
  return xs.map((x, i) => [x, raw[i] / area] as const);
}
/** 두 공격에 대한 믿음을 그리고 하나씩 뽑아 겨룬다. */
export function BetaProbe() {
  const [a, setA] = useState({ tries: 20, rate: 0.4 });
  const [b, setB] = useState({ tries: 3, rate: 0.33 });
  const [draws, setDraws] = useState<[number, number][]>([]);
  const [seed, setSeed] = useState(1);
  const arms = [a, b].map(({ tries, rate }) => [1 + tries * rate, 1 + tries * (1 - rate)] as const);
  const lines = arms.map(([p, q]) => shape(p, q));
  const top = Math.max(4, ...lines.flat().map((v) => v[1]));
  const last = draws.at(-1);
  const won = draws.filter(([x, y]) => y > x).length;
  const pull = (n: number) => {
    const random = createRandom(seed * 97);
    setSeed(seed + 1);
    setDraws([...draws, ...Array.from({ length: n }, () => [beta(...arms[0], random), beta(...arms[1], random)] as [number, number])].slice(-1000));
  };
  const change = (set: typeof setA) => (next: typeof a) => {
    set(next);
    setDraws([]);
  };
  return (
    <Lab title="덜 써 본 공격에도 기회가 가는 까닭" note="넓게 퍼진 곡선은 아직 잘 모른다는 뜻이에요. 뽑을 때마다 더 큰 값이 나온 공격을 써요.">
      <Plot
        label={`공격 A와 B의 적중률에 대한 믿음. B가 뽑힌 비율 ${draws.length ? Math.round((won / draws.length) * 100) : 0}%`}
        reach={1}
        className="h-52 sm:h-60"
        draw={(c, k, { width, height }) => {
          const x = (v: number) => -width / 2 + 0.06 * width + v * width * 0.88;
          const y = (v: number) => -height / 2 + 0.14 * height + (v / top) * height * 0.76;
          trace(c, [x(0), y(0), x(1), y(0)], INK, 1.5 / k);
          lines.forEach((l, i) => trace(c, l.flatMap(([px, py]) => [x(px), y(py)]), i ? ORANGE : BLUE, 3 / k));
          if (last) last.forEach((v, i) => dot(c, x(v), y(0), 7 / k, i ? ORANGE : BLUE));
          c.save();
          c.scale(1, -1);
          c.fillStyle = INK;
          c.font = `${13 / k}px sans-serif`;
          c.fillText("0%", x(0), -y(0) + 17 / k);
          c.textAlign = "right";
          c.fillText("적중률 100%", x(1), -y(0) + 17 / k);
          c.restore();
        }}
      />
      <Legend items={[{ color: BLUE, name: `공격 A: ${a.tries}번, 성적 ${Math.round(a.rate * 100)}%` }, { color: ORANGE, name: `공격 B: ${b.tries}번, 성적 ${Math.round(b.rate * 100)}%` }]} />
      <div className="mt-2 grid gap-x-6 sm:grid-cols-2">
        <Slider label="A를 써 본 횟수" value={a.tries} min={0} max={100} onChange={(tries) => change(setA)({ ...a, tries })} />
        <Slider label="B를 써 본 횟수" value={b.tries} min={0} max={100} onChange={(tries) => change(setB)({ ...b, tries })} />
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2.5">
        <Action onClick={() => pull(1)}>한 번 뽑기</Action>
        <Action onClick={() => pull(200)}>200번 뽑기</Action>
        <p role="status" className="text-[15px] tabular-nums">{draws.length ? `${draws.length}번 가운데 B를 고른 것이 ${won}번` : ""}</p>
      </div>
    </Lab>
  );
}
