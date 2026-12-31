"use client";

import { useState } from "react";
import { payslip, won } from "@/engines/airport/economy";
import { Slider } from "../face-match/slider";
import { BLUE, INK, Lab, Legend, ORANGE } from "../gravity/plot";
import { Check, Choice } from "../motion/controls";

const GREEN = "#0F7F5F";
/** 세 가지 자람을 같은 자리에서 출발시켜 견준다. */
export function GrowthProbe() {
  const [day, setDay] = useState(12);
  const [rate, setRate] = useState(16);
  const [log, setLog] = useState<"plain" | "log">("plain");
  const g = 1 + rate / 100;
  const kinds = [
    { name: "선형", color: BLUE, dash: undefined, at: (t: number) => 10 + 3 * t },
    { name: "지수", color: ORANGE, dash: undefined, at: (t: number) => 10 * g ** t },
    { name: "로그", color: GREEN, dash: "6 4", at: (t: number) => 10 + 18 * Math.log(1 + t) },
  ];
  const top = Math.max(...kinds.map((k) => k.at(30)));
  const y = (v: number) => (log === "plain" ? 156 - (v / top) * 144 : 156 - (Math.log(v / 8) / Math.log(top / 8)) * 144);
  const x = (t: number) => 12 + t * 11.3;
  return (
    <Lab title="세 가지 자람" note="셋 다 첫날 10에서 출발해요. 세로 눈금을 바꾸면 같은 수가 달리 보여요.">
      <Choice label="세로 눈금" options={[{ id: "plain", label: "보통 눈금" }, { id: "log", label: "로그 눈금" }]} value={log} onChange={setLog} />
      <svg viewBox="0 0 360 176" role="img" aria-label={`${day}일 뒤 ${kinds.map((k) => `${k.name} ${k.at(day).toFixed(0)}`).join(", ")}`} className="mt-3 block w-full rounded-control bg-paper">
        <path d="M12 156H352" stroke={INK} />
        <path d={`M${x(day)} 8V156`} stroke={INK} strokeOpacity="0.35" strokeDasharray="3 4" />
        {kinds.map((k) => <path key={k.name} d={`M${Array.from({ length: 31 }, (_, t) => `${x(t)} ${y(k.at(t))}`).join("L")}`} fill="none" stroke={k.color} strokeWidth="2.5" strokeDasharray={k.dash} />)}
        {kinds.map((k) => <circle key={k.name} cx={x(day)} cy={y(k.at(day))} r="5" fill={k.color} stroke="#fff" strokeWidth="2" />)}
        {[0, 10, 20, 30].map((t) => <text key={t} x={x(t)} y="170" fontSize="10" textAnchor="middle" fill={INK}>{t}일</text>)}
      </svg>
      <Legend items={kinds.map(({ name, color, dash }) => ({ name, color, dashed: !!dash }))} />
      <div className="mt-2 grid gap-x-6 sm:grid-cols-2">
        <Slider label={`${day}일 뒤`} value={day} min={0} max={30} onChange={setDay} />
        <Slider label={`지수: 하루에 ${rate}%씩`} value={rate} min={3} max={30} onChange={setRate} />
      </div>
      <p role="status" className="text-[15px] tabular-nums">{kinds.map((k) => `${k.name} ${k.at(day).toFixed(0)}`).join(" · ")}. 지수는 약 {(Math.log(2) / Math.log(g)).toFixed(1)}일마다 두 배가 돼요.</p>
    </Lab>
  );
}

/** 급여와 물가를 줄인 모형. 하루에 벌고, 살 수 있으면 다음 장비를 산다. */
export function EconomyProbe() {
  const [pay, setPay] = useState(150);
  const [cost, setCost] = useState(160);
  const [keep, setKeep] = useState(2);
  const days = 40;
  let money = 0;
  let spent = 0;
  let bought = 0;
  let last = 0;
  const gaps: number[] = [];
  const line: number[] = [];
  let broke = false;
  for (let d = 1; d <= days; d++) {
    const earn = 14 * (pay / 100) ** Math.floor(d / 3) - spent * (keep / 100);
    if (earn <= 0) broke = true;
    money = Math.max(0, money + earn);
    for (let price = 10 * (cost / 100) ** bought; money >= price && bought < 60; price = 10 * (cost / 100) ** bought) {
      money -= price;
      spent += price;
      bought++;
      gaps.push(d - last);
      last = d;
    }
    line.push(bought);
  }
  const waits = [...gaps.slice(0, 26), ...(gaps.length < 26 && days > last ? [days - last] : [])];
  const longest = Math.max(...waits);
  const crowded = gaps.filter((g) => !g).length;
  const verdict = broke ? "유지비가 수입을 따라잡았어요. 아무리 일해도 돈이 늘지 않는 날이 생겨요." : longest >= 10 ? `살 것 없이 ${longest}일을 기다리는 구간이 있어요. 지루해지는 벽이에요.` : crowded > bought / 2 ? "하루에 여러 개씩 사게 돼요. 하나하나가 특별하지 않아요." : "기다림이 고르고 너무 길지 않아요.";
  return (
    <Lab title="월급과 물가의 줄다리기" note="사흘마다 승진해 월급이 오르고, 살 수 있으면 바로 다음 장비를 사요. 게임을 아주 단순하게 줄인 모형이에요.">
      <div className="grid gap-x-6 sm:grid-cols-3">
        <Slider label={`승진하면 월급 ${(pay / 100).toFixed(2)}배`} value={pay} min={100} max={220} step={5} onChange={setPay} />
        <Slider label={`다음 장비의 값 ${(cost / 100).toFixed(2)}배`} value={cost} min={105} max={260} step={5} onChange={setCost} />
        <Slider label={`유지비 하루 ${keep}%`} value={keep} min={0} max={20} onChange={setKeep} />
      </div>
      <p className="mt-2 text-[14px] font-semibold">장비 하나를 사고 다음 것을 사기까지 걸린 날</p>
      <div role="img" aria-label={`40일 동안 장비 ${bought}개, 가장 긴 기다림 ${longest}일`} className="mt-1 flex h-36 items-end gap-0.5 rounded-control bg-paper p-3">
        {waits.map((w, i) => (
          <span key={i} className="flex h-full min-w-0 flex-1 flex-col justify-end text-center text-[11px] leading-tight tabular-nums">
            {w}
            <span className="block rounded-t" style={{ height: `${Math.min(80, (w / Math.max(6, longest)) * 80)}%`, minHeight: 2, background: i === gaps.length ? "#B9BAC6" : w >= 10 ? ORANGE : BLUE }} />
          </span>
        ))}
      </div>
      <Legend items={[{ color: BLUE, name: "산 장비" }, { color: ORANGE, name: "10일 넘게 기다림" }, { color: "#B9BAC6", name: "아직 못 삼" }]} />
      <p role="status" className="mt-2 text-[15px] tabular-nums">40일 동안 장비 <b>{bought}개</b>, 남은 돈은 {Math.round(money).toLocaleString("ko-KR")}. {verdict}</p>
    </Lab>
  );
}

/** 게임의 명세서 함수를 그대로 부른다. */
export function PayProbe() {
  const [rank, setRank] = useState(0);
  const [handled, setHandled] = useState(10);
  const [wrong, setWrong] = useState(1);
  const [old, setOld] = useState(true);
  const bad = Math.min(wrong, handled);
  const lines = payslip(rank, { handled, correct: handled - bad, missed: bad, blamed: 0, streak: Math.ceil((handled - bad) / (bad + 1)), complaints: 1, bonus: 0, tips: 0, waited: 0 }, old ? { clarity: 1, speed: 1, board: 1 } : {});
  return (
    <Lab title="하루치 명세서를 떼어 보세요" note="게임의 정산 함수가 그대로 계산해요. 민원은 한 건으로 두었어요.">
      <div className="grid gap-x-6 sm:grid-cols-3">
        <Slider label={`직급 ${rank + 1}단계`} value={rank} min={0} max={8} onChange={setRank} />
        <Slider label={`승객 ${handled}명`} value={handled} min={1} max={25} onChange={setHandled} />
        <Slider label={`틀린 판정 ${bad}번`} value={bad} min={0} max={12} onChange={setWrong} />
      </div>
      <Check label="장비 세 가지를 갖고 있어요" checked={old} onChange={setOld} />
      <table className="mt-2 w-full bg-paper text-[15px] tabular-nums">
        <tbody>{lines.map((l) => <tr key={l.id} className="border-b border-ink/15"><td className="px-3 py-1.5">{l.name} <span className="text-muted-foreground">{l.note}</span></td><td className="px-3 text-right font-semibold">{won(l.amount)}</td></tr>)}</tbody>
      </table>
      <p role="status" className="mt-2 text-[15px]">받는 돈 <b className="tabular-nums">{won(lines.reduce((s, l) => s + l.amount, 0))}</b>{lines.some((l) => l.id === "floor") && ". 최저 보장이 모자란 만큼을 채웠어요."}</p>
    </Lab>
  );
}
