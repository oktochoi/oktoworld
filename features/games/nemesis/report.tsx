"use client";

import { Home, RotateCcw } from "lucide-react";
import { useState } from "react";
import { AIMS, ATTACKS } from "@/engines/nemesis/attacks";
import { FACING } from "@/engines/nemesis/behavior";
import { Heat } from "@/engines/nemesis/heat";
import { H, W } from "@/engines/nemesis/rules";
import { EVOLUTIONS } from "@/engines/nemesis/upgrades";
import { CAUSE_NAME, SOURCE_NAME, type Guess, type World } from "@/engines/nemesis/world";
import { cn } from "@/lib/utils";
import { useCard } from "../card-button";
import { Segments, TextButton } from "../controls";
import { nemesisCard } from "./card";
import type { Result } from "./session";

const count = (v: number) => Math.round(v).toLocaleString("ko-KR");
const clock = (s: number) => (s >= 60 ? `${Math.floor(s / 60)}분 ${Math.floor(s % 60)}초` : `${s.toFixed(1)}초`);
const pct = (v: number) => `${Math.round(v * 100)}%`;
/** 이 전투에서 드러난 버릇을 바탕으로 한 가지만 권한다. */
function advice(world: World) {
  const b = world.behavior;
  if (b.dodges >= 8 && b.share(b.side) >= 0.45) return `공격을 받으면 ${b.side === 4 ? "제자리에 머물" : `${FACING[b.side]}${b.side === 2 ? "로" : "으로"} 움직일`} 때가 ${pct(b.share(b.side))}였어요. 가끔 다른 쪽으로 피하면 예측이 빗나가요.`;
  if (b.rests.n >= 5 && b.rests.value > 0.4) return `대시 뒤에 멈춘 비율이 ${pct(b.rests.value)}였어요. 멈추지 말고 바로 방향을 바꿔 보세요.`;
  const worst = world.tally.byAttack.map((r, i) => ({ ...r, i })).sort((p, q) => q.damage - p.damage)[0];
  if (worst.damage > 0) return `${ATTACKS[worst.i].name}: ${ATTACKS[worst.i].about}.`;
  return "버릇을 읽기에는 짧은 전투였어요.";
}

function Field({ children, label }: { children: React.ReactNode; label: string }) {
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} className="block w-full rounded-control bg-[#0C1122]">
      {children}
      <rect x="4" y="4" width={W - 8} height={H - 8} rx="26" fill="none" stroke="#fff" strokeOpacity="0.2" strokeWidth="6" />
    </svg>
  );
}
function HeatMap({ world }: { world: World }) {
  const cells = world.behavior.heat.cells;
  const top = Math.max(...cells, 1e-6);
  const w = W / Heat.COLS;
  const h = H / Heat.ROWS;
  return (
    <Field label={`머문 자리 지도. 맞은 자리 ${world.tally.hits.length}곳을 십자로 표시`}>
      {Array.from(cells, (v, i) => v > top * 0.02 && <rect key={i} x={(i % Heat.COLS) * w + 2} y={Math.floor(i / Heat.COLS) * h + 2} width={w - 4} height={h - 4} rx="10" fill="#6BE8FF" fillOpacity={0.08 + 0.72 * Math.sqrt(v / top)} />)}
      {world.tally.hits.slice(-60).map((hit, i) => (
        <path key={i} d={`M${hit.x - 13} ${hit.y - 13}l26 26m0-26l-26 26`} stroke="#0C1122" strokeWidth="13" strokeLinecap="round" />
      ))}
      {world.tally.hits.slice(-60).map((hit, i) => (
        <path key={i} d={`M${hit.x - 13} ${hit.y - 13}l26 26m0-26l-26 26`} stroke="#FF5D7D" strokeWidth="7" strokeLinecap="round" />
      ))}
    </Field>
  );
}
function GuessMap({ guesses }: { guesses: Guess[] }) {
  return (
    <Field label="적이 겨눈 자리와 그때 실제로 있던 자리">
      {guesses.map((g, i) => (
        <g key={i}>
          <path d={`M${g.x} ${g.y}L${g.rx} ${g.ry}`} stroke="#fff" strokeOpacity="0.35" strokeWidth="4" />
          <circle cx={g.x} cy={g.y} r="15" fill="none" stroke="#FF5D7D" strokeWidth="6" />
          <circle cx={g.rx} cy={g.ry} r="10" fill="#6BE8FF" />
        </g>
      ))}
    </Field>
  );
}
function Rates({ world }: { world: World }) {
  const rates = world.tally.rates.filter((r) => r.casts > 0);
  if (rates.length < 2) return <p className="text-sm text-[#A9B4D6]">두 스테이지 이상 싸우면 변화가 보여요.</p>;
  const most = Math.max(0.5, ...rates.map((r) => r.landed / r.casts));
  const x = (i: number) => 34 + (i / (rates.length - 1)) * 316;
  const y = (v: number) => 104 - (v / most) * 88;
  return (
    <svg viewBox="0 0 364 126" role="img" aria-label={`스테이지별 적의 적중률. 처음 ${pct(rates[0].landed / rates[0].casts)}, 마지막 ${pct(rates.at(-1)!.landed / rates.at(-1)!.casts)}`} className="block w-full">
      {[0, most / 2, most].map((v) => (
        <g key={v}>
          <path d={`M34 ${y(v)}H354`} stroke="#fff" strokeOpacity="0.12" />
          <text x="28" y={y(v) + 4} textAnchor="end" fontSize="11" fill="#A9B4D6">{pct(v)}</text>
        </g>
      ))}
      <path d={rates.map((r, i) => `${i ? "L" : "M"}${x(i)} ${y(r.landed / r.casts)}`).join("")} fill="none" stroke="#FF5D7D" strokeWidth="2.5" strokeLinejoin="round" />
      {rates.map((r, i) => (
        <circle key={r.stage} cx={x(i)} cy={y(r.landed / r.casts)} r="3.6" fill="#FF5D7D">
          <title>{`스테이지 ${r.stage}: ${r.casts}번 가운데 ${r.landed}번 적중`}</title>
        </circle>
      ))}
      <text x={x(0)} y="121" fontSize="11" fill="#A9B4D6">{rates[0].stage}스테이지</text>
      <text x={x(rates.length - 1)} y="121" textAnchor="end" fontSize="11" fill="#A9B4D6">{rates.at(-1)!.stage}스테이지</text>
    </svg>
  );
}
export function Bar({ name, value, text, color = "#6BE8FF" }: { name: string; value: number; text: string; color?: string }) {
  return (
    <div className="grid grid-cols-[92px_1fr_auto] items-center gap-2.5 text-sm">
      <span className="truncate">{name}</span>
      <span className="h-2 overflow-hidden rounded-full bg-white/10">
        <span className="block h-full rounded-full" style={{ width: pct(Math.min(1, value)), background: color }} />
      </span>
      <span className="min-w-[72px] text-right text-[13px] font-semibold tabular-nums">{text}</span>
    </div>
  );
}
const Part = ({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) => (
  <section>
    <h3 className="mb-1.5 text-[15px] font-bold">
      {title}
      {note && <span className="ml-2 text-[13px] font-medium text-[#A9B4D6]">{note}</span>}
    </h3>
    {children}
  </section>
);

function Analysis({ world }: { world: World }) {
  const { tally, behavior: b } = world;
  const guesses = tally.guesses.filter((g) => g.rx !== undefined);
  const miss = guesses.map((g) => Math.hypot(g.rx! - g.x, g.ry! - g.y)).sort((p, q) => p - q);
  const attacks = tally.byAttack.map((r, i) => ({ ...r, name: ATTACKS[i].name })).filter((r) => r.used > 0).sort((p, q) => q.damage - p.damage).slice(0, 6);
  return (
    <div className="space-y-4">
      <Part title="머문 자리와 맞은 자리" note="밝을수록 오래, ×는 맞은 곳">
        <HeatMap world={world} />
      </Part>
      <Part title="적이 겨눈 자리와 실제 자리" note={guesses.length ? `중간값 ${Math.round(miss[Math.floor(miss.length / 2)])}px 어긋남` : undefined}>
        {guesses.length ? (
          <>
            <GuessMap guesses={guesses.slice(-24)} />
            <p className="mt-1.5 flex flex-wrap gap-x-4 text-[13px] text-[#C7CFEA]">
              <span><span aria-hidden="true" className="mr-1.5 inline-block size-2.5 rounded-full border-2 border-[#FF5D7D]" />적이 겨눈 자리</span>
              <span><span aria-hidden="true" className="mr-1.5 inline-block size-2.5 rounded-full bg-[#6BE8FF]" />탄환이 닿을 때 내 자리</span>
            </p>
          </>
        ) : (
          <p className="text-sm text-[#A9B4D6]">겨누는 공격이 나오기 전에 끝났어요.</p>
        )}
      </Part>
      <Part title="공격받을 때 움직인 쪽" note={`${b.dodges}번 관찰`}>
        {b.dodges >= 8 ? <div className="space-y-1">{FACING.map((name, i) => <Bar key={name} name={name} value={b.share(i)} text={pct(b.share(i))} />)}</div> : <p className="text-sm text-[#A9B4D6]">학습 중이에요. 여덟 번부터 보여요.</p>}
      </Part>
      <Part title="적의 적중률 변화">
        <Rates world={world} />
      </Part>
      {attacks.length > 0 && (
        <Part title="나를 가장 아프게 한 공격" note="맞은 횟수 / 쓴 횟수">
          <div className="space-y-1">{attacks.map((a) => <Bar key={a.name} name={a.name} value={attacks[0].damage ? a.damage / attacks[0].damage : 0} text={`${a.hit}/${a.used}`} color="#FF5D7D" />)}</div>
        </Part>
      )}
    </div>
  );
}

export function ResultPanel({ result, scene, onRetry, onMenu }: { result: Result; /** 지금 화면에 그려진 경기장. */ scene: () => HTMLCanvasElement | null; onRetry: () => void; onMenu: () => void }) {
  const { world, practice, before, newBest } = result;
  const { tally } = world;
  const [tab, setTab] = useState<"sum" | "deep">("sum");
  const [open, setOpen] = useState(true);
  const dealt = Object.values(tally.dealt).reduce((a, b) => a + b, 0);
  const weapon = world.weapon();
  const { facts } = world.mind.report(null);
  const learned = facts.filter((f) => !f.thin);
  const card = useCard("nemesis", () => nemesisCard(result, scene()!, learned.map((f) => f.text)));
  const best = world.mind.aims.arms.map((a, i) => ({ i, tries: a.tries, mean: world.mind.aims.mean(i) })).filter((a) => a.tries >= 4).sort((p, q) => q.mean - p.mean)[0];
  const rows: [string, string][] = [
    ["버틴 시간", clock(tally.time)],
    ["준 피해", count(dealt)],
    ["받은 피해", count(tally.taken)],
    ["피한 공격", tally.casts ? `${pct(1 - tally.landed / tally.casts)} (${tally.casts - tally.landed}/${tally.casts})` : "없음"],
    ["가장 강한 무기", weapon ? `${SOURCE_NAME[weapon]} ${pct(tally.dealt[weapon]! / dealt)}` : "없음"],
    ["완성한 진화", world.evolved.length ? world.evolved.map((id) => EVOLUTIONS.find((e) => e.id === id)!.name).join(", ") : "없음"],
  ];
  if (!open)
    return (
      <div className="absolute inset-x-0 bottom-4 z-10 flex justify-center gap-2">
        <TextButton className="bg-[#0C1122]/90" onClick={() => setOpen(true)}>결과 보기</TextButton>
        <TextButton primary onClick={onRetry}><RotateCcw aria-hidden="true" /> 다시 도전</TextButton>
      </div>
    );
  return (
    <section aria-label="전투 결과" className="absolute inset-0 z-10 flex justify-center p-2 sm:justify-end sm:p-3">
      <div className="flex max-h-full w-full max-w-[440px] flex-col overflow-hidden rounded-panel border border-white/15 bg-[#10162A]/95 motion-safe:animate-[echo-rise_.3s_ease-out]">
        <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-5">
          <p className="font-bold text-[#FF9DB1]">{world.status === "dead" && world.lastCause ? `${CAUSE_NAME[world.lastCause]}에 쓰러졌어요` : "전투를 멈췄어요"}</p>
          <h2 className="mt-0.5 text-[40px] font-black leading-none tabular-nums">STAGE {world.stage}</h2>
          <p className={cn("mt-2 text-sm font-bold tabular-nums", newBest ? "text-[#FFD469]" : "text-[#B7C0E2]")}>
            {practice ? "훈련은 기록과 적의 기억에 남지 않아요" : newBest ? (before ? `새 최고 기록! 지난 기록은 ${before.stage}스테이지였어요` : "첫 기록을 남겼어요") : before ? `최고 기록은 ${before.stage}스테이지, ${clock(before.time)}` : ""}
          </p>
          <div className="my-3">
            <Segments label="보기" hideLabel value={tab} onChange={setTab} options={[{ id: "sum", label: "결과" }, { id: "deep", label: "내 습관 분석" }]} />
          </div>
          {tab === "sum" ? (
            <>
              <dl>
                {rows.map(([name, value]) => (
                  <div key={name} className="flex justify-between gap-4 border-b border-white/10 py-1.5 text-sm">
                    <dt className="shrink-0 text-[#B7C0E2]">{name}</dt>
                    <dd className="text-right font-bold tabular-nums">{value}</dd>
                  </div>
                ))}
              </dl>
              <div className="mt-3 rounded-control border border-[#FF365E]/40 bg-[#1F1022] px-3.5 py-2.5">
                <h3 className="text-[13px] font-bold text-[#FF9DB1]">{practice ? "이번에 드러난 습관" : "NEMESIS가 기억할 것"}</h3>
                <ul className="mt-0.5 text-sm font-semibold leading-relaxed">
                  {learned.length ? learned.map((f) => <li key={f.text}>{f.text}</li>) : <li className="font-medium text-[#A9B4D6]">아직 표본이 모자라요</li>}
                  {best && !practice && <li>가장 잘 맞은 조준은 &lsquo;{AIMS[best.i].name}&rsquo;</li>}
                </ul>
                <p className="mt-1.5 text-sm text-[#D3DAF2]">{advice(world)}</p>
              </div>
            </>
          ) : (
            <Analysis world={world} />
          )}
        </div>
        <div className="grid grid-cols-3 gap-2 border-t border-white/10 p-3 [&>button]:px-2">
          <TextButton primary onClick={onRetry} className="col-span-3 min-h-[50px] text-base">
            <RotateCcw aria-hidden="true" /> 다시 도전
          </TextButton>
          <TextButton onClick={() => setOpen(false)}>마지막 5초</TextButton>
          <TextButton disabled={card.busy} onClick={card.send}>{card.label}</TextButton>
          <TextButton onClick={onMenu}><Home aria-hidden="true" /> 처음으로</TextButton>
        </div>
      </div>
    </section>
  );
}
