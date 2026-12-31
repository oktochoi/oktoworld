"use client";

import { ArrowRight, BadgeCheck, BookOpen, Building2, Check, Lock, ShoppingBag, UserPlus, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { addLane, applicants, assign, build, buy, canPromote, checksOf, fire, hire, priceOf, promote, train, type Career, type Settled } from "@/engines/airport/career";
import { RANKS, won } from "@/engines/airport/economy";
import { CATEGORY_NAME, ITEMS, itemOf, type Category, type ItemId } from "@/engines/airport/items";
import { FACILITIES, LANE_COST, SLOTS, hireCost, opsLimit, trainCost, wage, type Facility, type Worker } from "@/engines/airport/ops";
import { rulesFor } from "@/engines/airport/rulebook";
import { GROUP_NAME, UPGRADES, levelOf, type Group } from "@/engines/airport/upgrades";
import type { Shift } from "@/engines/airport/shift";
import { useCard } from "../card-button";
import { payCard } from "./card";
import { cn } from "@/lib/utils";
import { Button, Meter, Panel, RuleRow, VERDICT, nameOf, focusHere, type Thumb } from "./pieces";
import type { Session } from "./session";

const ME = { skin: 0.3, hair: 0.1, style: 0, outfit: 0.2, tall: 1.02, wide: 1 };
/** 급여명세서. 줄이 하나씩 찍히고 합계가 올라간다. */
export function Slip({ done, log, thumb, session, calm, onNext }: { done: Settled; log: Shift["log"]; thumb: Thumb; session: Session; calm: boolean; onNext: () => void }) {
  const { slip, net, found, career } = done;
  const card = useCard("airport-security", () => payCard(done, thumb));
  const [shown, setShown] = useState(calm ? slip.length + 1 : 0);
  useEffect(() => {
    if (shown > slip.length) return;
    const timer = setTimeout(() => {
      setShown(shown + 1);
      if (shown === slip.length) session.sound.total();
      else session.sound.coin(shown);
    }, shown ? 230 : 500);
    return () => clearTimeout(timer);
  }, [shown, slip.length, session]);
  const wrong = log.filter((l) => !l.correct);
  const last = career.history.at(-1);
  return (
    <div className="flex h-full min-h-0 flex-col items-stretch gap-3 overflow-y-auto p-3 sm:flex-row sm:justify-center sm:p-4" onClick={() => setShown(slip.length + 1)}>
      <section aria-label="급여명세서" className="w-full shrink-0 self-start bg-white p-4 pb-6 text-[#182D4A] shadow-lg [clip-path:polygon(0_0,100%_0,100%_calc(100%-8px),97.5%_100%,95%_calc(100%-8px),92.5%_100%,90%_calc(100%-8px),87.5%_100%,85%_calc(100%-8px),82.5%_100%,80%_calc(100%-8px),77.5%_100%,75%_calc(100%-8px),72.5%_100%,70%_calc(100%-8px),67.5%_100%,65%_calc(100%-8px),62.5%_100%,60%_calc(100%-8px),57.5%_100%,55%_calc(100%-8px),52.5%_100%,50%_calc(100%-8px),47.5%_100%,45%_calc(100%-8px),42.5%_100%,40%_calc(100%-8px),37.5%_100%,35%_calc(100%-8px),32.5%_100%,30%_calc(100%-8px),27.5%_100%,25%_calc(100%-8px),22.5%_100%,20%_calc(100%-8px),17.5%_100%,15%_calc(100%-8px),12.5%_100%,10%_calc(100%-8px),7.5%_100%,5%_calc(100%-8px),2.5%_100%,0_calc(100%-8px))] sm:w-[330px]">
        <p className="text-center text-[12px] font-semibold text-[#4C607C]">OKTO INTERNATIONAL AIRPORT</p>
        <h2 className="text-center text-[20px] font-black">급여명세서</h2>
        <p className="mb-2 border-b border-dashed border-[#9FB2C6] pb-2 text-center text-[13px] text-[#4C607C]">{last?.day}일째 · {RANKS[career.rank].name}</p>
        <dl className="min-h-[190px] space-y-0.5">
          {slip.slice(0, shown).map((l) => (
            <div key={l.id} className="flex items-baseline gap-1.5 text-[14px] motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-left-2">
              <dt className="min-w-0 truncate font-semibold">{l.name} <span className="ml-0.5 text-[12px] font-normal text-[#4C607C]">{l.note}</span></dt>
              <dd className={cn("ml-auto font-bold tabular-nums", l.amount < 0 && "text-[#B42A2A]")}>{won(l.amount)}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-2 flex items-baseline justify-between border-t-2 border-[#182D4A] pt-2">
          <span className="font-bold">받는 돈</span>
          <span className={cn("text-[24px] font-black tabular-nums", shown <= slip.length && "invisible")} data-net={net}>{won(net)}</span>
        </div>
        <p className="mt-1 text-center text-[12px] text-[#4C607C]">게임 속 돈이에요. 실제 급여와 관계없어요.</p>
      </section>
      <div className="flex w-full min-w-0 flex-col gap-2 sm:max-w-[400px]">
        <Panel>
          <h3 className="text-[14px] font-bold">{wrong.length ? "다시 보는 가방" : log.length ? "오늘은 한 번도 틀리지 않았어요!" : "오늘은 본 가방이 없어요"}</h3>
          <ul className="mt-1.5 max-h-[200px] space-y-1 overflow-y-auto">
            {wrong.map((l, i) => {
              const cause = l.truth.causes[0];
              return (
                <li key={i} className="flex items-center gap-2 rounded-lg bg-[#F1F6FA] py-1 pl-1 pr-2 text-[13px] leading-snug">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {cause ? <img src={thumb(cause.thing.id, cause.thing.color)} alt="" className="size-9 shrink-0" /> : <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-[#D6F7E8]"><Check className="size-5 text-[#0A5237]" aria-hidden="true" /></span>}
                  <span className="[word-break:keep-all]">
                    <b>{l.visit.p.name}</b>의 가방은 {VERDICT[l.truth.verdict].name}. {cause ? `${nameOf(cause.thing)}: ${cause.rule.text}` : "걸리는 규칙이 없었어요"}
                  </span>
                </li>
              );
            })}
          </ul>
        </Panel>
        {found.length > 0 && (
          <Panel>
            <h3 className="text-[14px] font-bold">도감에 새로 담긴 물건 {found.length}</h3>
            <p className="mt-1 flex flex-wrap gap-1">
              {found.slice(0, 14).map((id) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={id} src={thumb(id)} alt={itemOf(id).name} title={itemOf(id).name} className="size-10 rounded-lg bg-[#F1F6FA]" />
              ))}
            </p>
          </Panel>
        )}
        {done.ops && (
          <Panel>
            <h3 className="text-[14px] font-bold">다른 검색대</h3>
            <p className="mt-1 text-[13px]">수입 {won(done.ops.income)} · 비용 {won(done.ops.cost)} · 돌아선 승객 {done.ops.lost}명 · 평판 {Math.round(done.ops.fame)}</p>
            <Hours arrived={done.ops.arrived} handled={done.ops.handled} />
          </Panel>
        )}
        <div className="flex gap-2 sm:self-end [&>button]:flex-1">
          <Button disabled={card.busy} onClick={(e) => { e.stopPropagation(); card.send(); }}>{card.label}</Button>
          <Button primary ref={focusHere} onClick={(e) => { e.stopPropagation(); onNext(); }}>준비실로<ArrowRight aria-hidden="true" /></Button>
        </div>
      </div>
    </div>
  );
}
/** 시간대마다 온 승객과 처리한 승객. */
function Hours({ arrived, handled }: { arrived: readonly number[]; handled: readonly number[] }) {
  const top = Math.max(1, ...arrived, ...handled);
  return (
    <figure className="mt-1.5">
      <div className="flex h-14 items-end gap-1" role="img" aria-label={`시간대마다 온 승객 ${arrived.join(", ")}명, 처리한 승객 ${handled.join(", ")}명`}>
        {arrived.map((a, i) => (
          <span key={i} className="flex h-full flex-1 items-end gap-px">
            <span className="flex-1 rounded-t-sm bg-[#9DB6D0]" style={{ height: `${(a / top) * 100}%` }} />
            <span className="flex-1 rounded-t-sm bg-[#326BEE]" style={{ height: `${(handled[i] / top) * 100}%` }} />
          </span>
        ))}
      </div>
      <figcaption className="mt-1 flex gap-3 text-[12px] text-[#4C607C]">
        <span className="flex items-center gap-1"><i className="size-2.5 rounded-sm bg-[#9DB6D0]" />온 승객</span>
        <span className="flex items-center gap-1"><i className="size-2.5 rounded-sm bg-[#326BEE]" />처리한 승객</span>
      </figcaption>
    </figure>
  );
}

function Shop({ career, onChange, sound }: { career: Career; onChange: (c: Career) => void; sound: Session["sound"] }) {
  return (
    <div className="space-y-3">
      {(Object.keys(GROUP_NAME) as Group[]).map((g) => (
        <section key={g}>
          <h3 className="mb-1 text-[14px] font-bold">{GROUP_NAME[g]}</h3>
          <ul className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
            {UPGRADES.filter((u) => u.group === g).map((u) => {
              const at = levelOf(career.gear, u.id);
              const price = priceOf(career, u.id);
              return (
                <li key={u.id} className={cn("flex items-center gap-2 rounded-control bg-white p-2 pl-3 shadow-[0_1px_0_#C9D6E3]", price?.locked && "bg-[#E4ECF3]")}>
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-1.5 text-[14px] font-bold">
                      {u.name}
                      <span className="flex gap-0.5" role="img" aria-label={`${u.costs.length}단계 중 ${at}단계`}>
                        {u.costs.map((_, i) => <i key={i} className={cn("h-2 w-3 rounded-sm", i < at ? "bg-[#326BEE]" : "bg-[#C3D1DF]")} />)}
                      </span>
                    </p>
                    <p className="text-[13px] leading-snug text-[#3D5270] [word-break:keep-all]">{u.gains[Math.min(at, u.gains.length - 1)]}</p>
                  </div>
                  {price === null ? (
                    <span className="flex items-center gap-1 px-1 text-[13px] font-bold text-[#0A6B45]"><Check className="size-4" aria-hidden="true" />완료</span>
                  ) : price.locked ? (
                    <span className="flex shrink-0 items-center gap-1 text-[13px] font-semibold text-[#3D5270]"><Lock className="size-3.5" aria-hidden="true" />{RANKS[u.rank].name}부터</span>
                  ) : (
                    <Button primary={price.afford} disabled={!price.afford} className="min-h-10 shrink-0 px-2.5 text-[13px] tabular-nums" aria-label={`${u.name} ${won(price.cost)}에 사기`} onClick={() => { sound.buy(); onChange(buy(career, u.id)); }}>{won(price.cost)}</Button>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
function Review({ career, session, onPromote }: { career: Career; session: Session; onPromote: () => void }) {
  const checks = checksOf(career);
  const ready = canPromote(career);
  const next = RANKS[career.rank + 1];
  return (
    <div className="flex flex-col gap-3 sm:flex-row">
      <Badge career={career} session={session} rank={career.rank} />
      <Panel className="flex-1 p-3">
        {next ? (
          <>
            <h3 className="text-[15px] font-bold">{next.name} 승진 심사 <span className="text-[13px] font-semibold text-[#4C607C]">기본급 {won(RANKS[career.rank].pay)} → {won(next.pay)}</span></h3>
            <div className="mt-2 grid gap-x-5 gap-y-2.5 sm:grid-cols-2">
              {checks.map((c) => {
                const ok = c.have >= c.want;
                const show = (n: number) => (c.percent ? `${Math.floor(n * 100)}%` : n);
                return <Meter key={c.id} label={c.name} value={c.percent || c.want === 0 ? c.have : Math.min(1, c.have / Math.max(1, c.id === "trust" || c.id === "satisfaction" ? 100 : c.want))} mark={c.percent ? c.want : c.id === "trust" || c.id === "satisfaction" ? c.want / 100 : undefined} tone={ok ? "#22B980" : "#FFB547"}>{show(c.have)} / {show(c.want)}{ok ? " ✓" : ""}</Meter>;
              })}
            </div>
            <Button primary disabled={!ready} onClick={onPromote} className="mt-3"><BadgeCheck aria-hidden="true" />{ready ? "승진하기" : "아직 조건이 남았어요"}</Button>
          </>
        ) : (
          <>
            <h3 className="text-[15px] font-bold">공항장이 되었어요</h3>
            <p className="mt-1 text-[14px] leading-relaxed text-[#3D5270]">더 오를 자리는 없지만 공항은 계속 돌아가요. 경영실에서 검색대와 시설을 키우고, 원하면 언제든 검색대에 서세요.</p>
          </>
        )}
      </Panel>
    </div>
  );
}
/** 사원증. 직급마다 근무복이 바뀐다. */
function Badge({ career, session, rank }: { career: Career; session: Session; rank: number }) {
  return (
    <div className="mx-auto w-[190px] shrink-0 overflow-hidden rounded-control bg-white text-center shadow-lg">
      <div className="flex justify-center bg-[#326BEE] py-1.5"><span className="h-1.5 w-10 rounded-full bg-[#182D4A]" /></div>
      <div className="bg-[linear-gradient(#BFE0F6,#EAF4FB)]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={session.stage.portrait(rank === 8 ? "chief" : "staff", ME, rank)} alt="" className="mx-auto h-[132px] w-auto" />
      </div>
      <div className="px-2 pb-2 pt-1.5">
        <p className="text-[18px] font-black leading-tight">{RANKS[rank].name}</p>
        <p className="text-[12px] text-[#4C607C]">보안검색팀 · No.{String(career.seed % 10000).padStart(4, "0")}</p>
      </div>
    </div>
  );
}
/** 인사발령서. */
export function Promotion({ career, session, onClose }: { career: Career; session: Session; onClose: () => void }) {
  const { rank } = career;
  const open = UPGRADES.filter((u) => u.rank === rank).map((u) => u.name);
  const limit = opsLimit(rank);
  const before = opsLimit(rank - 1);
  const ops = [limit.lanes > before.lanes && (before.lanes ? "검색대 하나 더" : "경영실과 추가 검색대"), limit.train && !before.train && "직원 교육", limit.facility && !before.facility && "시설 확장"].filter((v): v is string => !!v);
  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center overflow-hidden bg-[#0B1B30]/70 p-3">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 motion-reduce:hidden">
        {Array.from({ length: 44 }, (_, i) => <i key={i} className="airport-confetti absolute top-[-4%] h-3 w-2 rounded-[2px]" style={{ left: `${(i * 37) % 100}%`, background: ["#FFD460", "#326BEE", "#22B980", "#FF7A78", "#B79BFF"][i % 5], animationDelay: `${(i % 11) * 0.13}s`, animationDuration: `${2.3 + (i % 5) * 0.35}s` }} />)}
      </div>
      <section role="dialog" aria-modal="true" aria-label="인사발령서" className="relative flex max-h-full w-full max-w-[600px] flex-col gap-4 overflow-y-auto rounded-cover border-[10px] border-double border-[#C9A74A] bg-[#FFFDF5] p-4 text-[#182D4A] shadow-2xl motion-safe:animate-in motion-safe:zoom-in-90 sm:flex-row sm:p-5">
        <Badge career={career} session={session} rank={rank} />
        <div className="min-w-0 flex-1">
          <h2 className="text-[26px] font-black tracking-tight">인사발령서</h2>
          <p className="mt-1 text-[15px] leading-relaxed [word-break:keep-all]">위 사람은 맡은 가방을 성실히 살폈기에 <b>{RANKS[rank].name}</b>에 임명합니다.</p>
          <p className="mt-2 text-[14px]">기본급 <span className="text-[#4C607C] line-through">{won(RANKS[rank - 1].pay)}</span> → <b className="text-[17px]">{won(RANKS[rank].pay)}</b></p>
          <p className="text-[14px]">승진 축하금 <b>{won(RANKS[rank].pay)}</b></p>
          {(open.length > 0 || ops.length > 0) && <p className="mt-2 rounded-lg bg-[#FFF1C7] px-2.5 py-1.5 text-[13px] font-semibold leading-snug [word-break:keep-all]">새로 열림: {[...open, ...ops].join(", ")}</p>}
          <div className="mt-3 flex items-center justify-between">
            <span className="airport-stamp -rotate-12 rounded-full border-4 border-[#D23B3B] px-2 py-2.5 text-[13px] font-black text-[#C02F2F]" aria-hidden="true">공항장인</span>
            <Button primary ref={focusHere} onClick={onClose}>좋아요</Button>
          </div>
        </div>
      </section>
    </div>
  );
}
const stars = (n: number) => <span className="flex gap-0.5" role="img" aria-label={`5점 중 ${n}점`}>{[1, 2, 3, 4, 5].map((i) => <i key={i} className={cn("h-2.5 w-2.5 rounded-[3px]", i <= n ? "bg-[#326BEE]" : "bg-[#C3D1DF]")} />)}</span>;

function Manage({ career, onChange, session }: { career: Career; onChange: (c: Career) => void; session: Session }) {
  const { ops } = career;
  const limit = opsLimit(career.rank);
  const people = applicants(career);
  const buyLane = LANE_COST[ops.lanes];
  const go = (c: Career) => {
    if (c !== career) session.sound.buy();
    onChange(c);
  };
  const face = (w: Worker) => session.stage.portrait("staff", w.looks, 2);
  const daily = ops.roster.flatMap((r) => r).reduce<number>((s, id) => s + (id === null ? 0 : wage(ops.staff.find((w) => w.id === id)!)), 0);
  return (
    <div className="space-y-3">
      <Panel className="grid gap-x-5 gap-y-2 p-3 sm:grid-cols-3">
        <Meter label="공항 평판" value={ops.fame / 100} tone="#966BFF">{Math.round(ops.fame)}</Meter>
        <p className="text-[13px] font-semibold text-[#3D5270]">하루 인건비<b className="block text-[16px] tabular-nums text-[#182D4A]">{won(daily)}</b></p>
        <p className="text-[13px] leading-snug text-[#3D5270]">평판이 높으면 승객이 늘고, 줄이 길어 돌아서거나 잘못 보면 떨어져요. 어려운 가방은 근무 중에 나를 불러요.</p>
      </Panel>
      <section>
        <h3 className="mb-1 flex items-center justify-between text-[14px] font-bold">
          검색대와 근무표
          {ops.lanes < 3 && (ops.lanes < limit.lanes ? <Button primary className="min-h-10 text-[13px]" disabled={career.money < buyLane} onClick={() => go(addLane(career))}>검색대 늘리기 {won(buyLane)}</Button> : <span className="text-[13px] font-semibold text-[#3D5270]">{career.rank < 8 ? "더 높은 직급에서 늘릴 수 있어요" : ""}</span>)}
        </h3>
        {ops.lanes === 0 && <Panel className="text-[14px] text-[#3D5270]">옆에 검색대를 놓고 직원을 세우면 내가 근무하는 동안 함께 일해요.</Panel>}
        <div className="space-y-1.5">
          {ops.roster.map((row, lane) => (
            <Panel key={lane} className="flex flex-wrap items-center gap-2">
              <b className="w-full text-[13px] sm:w-16">{lane + 2}번 검색대</b>
              {SLOTS.map((name, slot) => (
                <label key={name} className="flex min-w-0 flex-1 flex-col text-[12px] font-semibold text-[#4C607C]">
                  {name}
                  <select value={row[slot] ?? ""} onChange={(e) => onChange(assign(career, lane, slot, e.target.value ? Number(e.target.value) : null))} className={cn("min-h-10 w-full rounded-lg border border-[#B9C9D9] bg-white px-1.5 text-[14px] font-bold text-[#182D4A]", row[slot] === null && "bg-[#FFF1C7]")}>
                    <option value="">비어 있음</option>
                    {ops.staff.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
                  </select>
                </label>
              ))}
            </Panel>
          ))}
        </div>
      </section>
      {ops.lanes > 0 && (
        <section>
          <h3 className="mb-1 text-[14px] font-bold">직원 {ops.staff.length} / {ops.lanes * 3}</h3>
          <ul className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
            {[...ops.staff.map((w) => ({ w, mine: true })), ...people.map((w) => ({ w, mine: false }))].map(({ w, mine }) => (
              <li key={w.id} className={cn("flex gap-2 rounded-control p-2 shadow-[0_1px_0_#C9D6E3]", mine ? "bg-white" : "bg-[#E4ECF3]")}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={face(w)} alt="" className="h-[74px] w-auto self-center rounded-lg bg-[#CFE6F6]" />
                <div className="min-w-0 flex-1 text-[13px]">
                  <p className="font-bold">{w.name} <span className="text-[12px] font-semibold text-[#4C607C]">일당 {won(wage(w))}</span></p>
                  <p className="flex items-center gap-2">빠르기 {stars(w.speed)}</p>
                  <p className="flex items-center gap-2">꼼꼼함 {stars(w.care)}</p>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {!mine ? <Button primary className="min-h-9 px-2.5 text-[13px]" disabled={career.money < hireCost(w) || ops.staff.length >= ops.lanes * 3} onClick={() => go(hire(career, w))}><UserPlus aria-hidden="true" />{won(hireCost(w))}</Button> : (
                      <>
                        {limit.train && (["speed", "care"] as const).map((k) => w[k] < 5 && <Button key={k} className="min-h-9 px-2 text-[12px]" disabled={career.money < trainCost(w)} aria-label={`${w.name} ${k === "speed" ? "빠르기" : "꼼꼼함"} 교육 ${won(trainCost(w))}`} onClick={() => go(train(career, w.id, k))}>{k === "speed" ? "빠르기" : "꼼꼼함"} 교육</Button>)}
                        <Button danger className="min-h-9 px-2 text-[12px]" aria-label={`${w.name} 내보내기`} onClick={() => onChange(fire(career, w.id))}><X aria-hidden="true" /></Button>
                      </>
                    )}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section>
        <h3 className="mb-1 text-[14px] font-bold">시설 {!limit.facility && <span className="text-[13px] font-semibold text-[#3D5270]">공항장부터</span>}</h3>
        <ul className="grid gap-1.5 sm:grid-cols-3">
          {(Object.keys(FACILITIES) as Facility[]).map((id) => {
            const f = FACILITIES[id];
            const at = ops.levels[id];
            const cost = f.costs[at];
            return (
              <li key={id} className="rounded-control bg-white p-2.5 shadow-[0_1px_0_#C9D6E3]">
                <p className="flex items-center gap-2 text-[14px] font-bold">{f.name} <span className="text-[12px] text-[#4C607C]">{at}/{f.costs.length}</span></p>
                <p className="text-[13px] text-[#3D5270]">{f.gains}</p>
                <Button primary className="mt-1.5 min-h-10 w-full text-[13px]" disabled={!limit.facility || cost === undefined || career.money < cost} onClick={() => go(build(career, id))}>{cost === undefined ? "다 지었어요" : won(cost)}</Button>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
export function Dex({ career, thumb }: { career: Career | null; thumb: Thumb }) {
  const seen = new Set<ItemId>(career?.dex);
  const [at, setAt] = useState<ItemId | null>(null);
  const item = at && itemOf(at);
  return (
    <div>
      <p className="sticky top-0 z-10 mb-2 min-h-[58px] rounded-control bg-white p-2.5 text-[14px] leading-snug shadow-[0_1px_0_#C9D6E3]" aria-live="polite">
        {item ? <><b>{item.name}</b> <span className="text-[12px] font-semibold text-[#4C607C]">{CATEGORY_NAME[item.category]} · {item.w}×{item.h}칸</span><br />{item.note}</> : <>본 물건 <b>{seen.size} / {ITEMS.length}</b>. 물건을 누르면 설명이 나와요.</>}
      </p>
      {(Object.keys(CATEGORY_NAME) as Category[]).map((c) => (
        <section key={c} className="mb-2">
          <h3 className="mb-1 text-[13px] font-bold">{CATEGORY_NAME[c]}</h3>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(68px,1fr))] gap-1.5">
            {ITEMS.filter((i) => i.category === c).map((i) => {
              const has = seen.has(i.id);
              return (
                <button key={i.id} type="button" disabled={!has} aria-pressed={at === i.id} onClick={() => setAt(i.id)} className={cn("rounded-control bg-white p-1 text-center text-[12px] font-semibold shadow-[0_1px_0_#C9D6E3]", at === i.id && "ring-2 ring-[#326BEE]", !has && "bg-[#DFE8F0]")}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={thumb(i.id)} alt="" className={cn("mx-auto size-12", !has && "opacity-25 brightness-0")} />
                  <span className="block truncate">{has ? i.name : "아직"}</span>
                </button>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
type Tab = "shop" | "review" | "manage" | "dex";
/** 근무 사이의 준비실. 위쪽 공항에 산 것이 바로 놓인다. */
export function Office({ career, session, thumb, onChange, onNext }: { career: Career; session: Session; thumb: Thumb; onChange: (c: Career) => void; onNext: () => void }) {
  const [tab, setTab] = useState<Tab>(canPromote(career) ? "review" : "shop");
  const [paper, setPaper] = useState(false);
  const tabs = [
    { id: "shop" as const, name: "장비", Icon: ShoppingBag },
    { id: "review" as const, name: "승진", Icon: BadgeCheck, dot: canPromote(career) },
    { id: "manage" as const, name: "경영", Icon: Building2, off: career.rank < 4 },
    { id: "dex" as const, name: "도감", Icon: BookOpen },
  ];
  const hint = useMemo(() => (career.flags.includes("hint") ? rulesFor(career.seed, career.day).filter((r) => r.since === career.day) : []), [career.flags, career.seed, career.day]);
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex shrink-0 items-center gap-1 px-2 pt-2 sm:px-3">
        <div className="flex min-w-0 flex-1 gap-1 overflow-x-auto" role="tablist" aria-label="준비실">
        {tabs.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} disabled={t.off} title={t.off ? "과장부터 열려요" : undefined} onClick={() => setTab(t.id)} className={cn("relative flex min-h-11 items-center gap-1.5 whitespace-nowrap rounded-t-control px-3 text-[14px] font-bold sm:px-4", tab === t.id ? "bg-[#F6F9FC]" : "text-[#3D5270] hover:bg-white/60", t.off && "opacity-60")}>
            {t.off ? <Lock className="size-4" aria-hidden="true" /> : <t.Icon className="size-4" aria-hidden="true" />}
            {t.name}
            {t.dot && <span className="size-2 rounded-full bg-[#F05252]"><span className="sr-only">승진할 수 있어요</span></span>}
          </button>
        ))}
        </div>
        <Button primary onClick={onNext} className="mb-1.5 shrink-0 max-sm:hidden" data-next>{career.day}일째 출근<ArrowRight aria-hidden="true" /></Button>
      </div>
      <div role="tabpanel" className="min-h-0 flex-1 overflow-y-auto bg-[#F6F9FC] p-2.5 sm:p-3" tabIndex={0} aria-label={tabs.find((t) => t.id === tab)!.name}>
        {hint.length > 0 && tab === "shop" && <div className="mb-2 rounded-control bg-[#EDE6FF] p-2"><p className="mb-1 text-[13px] font-bold">시간 여행자가 알려 준 내일의 규칙</p><ul className="grid gap-1 sm:grid-cols-3">{hint.map((r) => <RuleRow key={r.id} rule={r} day={-1} thumb={thumb} />)}</ul></div>}
        {tab === "shop" && <Shop career={career} onChange={onChange} sound={session.sound} />}
        {tab === "review" && <Review career={career} session={session} onPromote={() => { onChange(promote(career)); session.sound.promote(); setPaper(true); }} />}
        {tab === "manage" && <Manage career={career} onChange={onChange} session={session} />}
        {tab === "dex" && <Dex career={career} thumb={thumb} />}
      </div>
      <div className="shrink-0 bg-[#F6F9FC] p-2 sm:hidden"><Button primary onClick={onNext} className="w-full">{career.day}일째 출근<ArrowRight aria-hidden="true" /></Button></div>
      {paper && <Promotion career={career} session={session} onClose={() => setPaper(false)} />}
    </div>
  );
}
