"use client";

import { Dna, Download, Film, FolderOpen, ImageDown, Pencil, Play, Save, Trash2, Upload } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { Creature } from "@/engines/evolution/creature";
import type { Weights } from "@/engines/evolution/fitness";
import { DEFAULTS, type Settings } from "@/engines/evolution/ga";
import { PRESETS, randomCreature } from "@/engines/evolution/presets";
import type { Environment } from "@/engines/evolution/terrain";
import { MixRanges } from "@/features/games/voice";
import { cn } from "@/lib/utils";
import { CHALLENGES, type ChallengeId } from "./challenges";
import { Lines, Spread } from "./charts";
import { IconButton, Range, Segments, TextButton, Toggle } from "./controls";
import { drawPortrait, muscleColor } from "./draw/creature";
import { ENVIRONMENTS, environmentId, environmentLabel, type EnvironmentId } from "./environments";
import { parseExperiment, type Experiment } from "./experiment-file";
import { listCreatures, listSaves, removeCreature, removeSave, type Saved, type SavedCreature } from "./library";
import { MAX_RACERS, type Entrant } from "./race";
import type { Details, Overlays, Session, View } from "./session";
import { videoType } from "./share";

export function Portrait({ creature, className }: { creature: Creature; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (ref.current) drawPortrait(ref.current, creature);
  }, [creature]);
  return <canvas ref={ref} width={136} height={104} aria-hidden="true" className={cn("block", className)} />;
}

/* 왼쪽: 누구를, 어디서 */
export function WorldPanel({ session, view, onEdit, creaturesKey }: { session: Session; view: View; onEdit: () => void; creaturesKey: number }) {
  const { creature, environment } = view.plan;
  const [mine, setMine] = useState<SavedCreature[]>([]);
  const [keep, setKeep] = useState(false);
  const [compared, setCompared] = useState<{ label: string; distance: number }[] | null>(null);
  const [comparing, setComparing] = useState(false);
  useEffect(() => setMine(listCreatures()), [creaturesKey]);
  const locked = view.challenge !== null;
  const choose = (next: Creature) => {
    const { challenge } = view;
    if (challenge) session.startChallenge(challenge.id, challenge.level, next);
    else session.restart({ creature: next });
  };
  const same = (other: Creature) => other.name === creature.name && other.nodes.length === creature.nodes.length;
  const compare = async () => {
    setComparing(true);
    try {
      const scores = await session.compare(ENVIRONMENTS.map((item): Environment => ({ ...item.environment, slope: environment.slope, seed: environment.seed })));
      setCompared(ENVIRONMENTS.map(({ label }, i) => ({ label, distance: scores[i].distance })));
    } catch {
      // 화면을 떠났다.
    }
    setComparing(false);
  };
  const furthest = Math.max(1, ...(compared ?? []).map(({ distance }) => Math.abs(distance)));

  return (
    <div className="space-y-4 p-3">
      <section aria-label="생명체">
        <h3 className="mb-1.5 text-[13px] font-bold">생명체</h3>
        <div className="grid grid-cols-3 gap-1 lg:grid-cols-2">
          {[...PRESETS.map(({ id, note, creature: item }) => ({ id, note, creature: item })), ...mine.map(({ id, creature: item }) => ({ id, note: "직접 만든 생명체", creature: item }))].map((item) => (
            <div key={item.id} className="relative">
              <button
                type="button"
                title={item.note}
                aria-pressed={same(item.creature)}
                onClick={() => choose(item.creature)}
                className={cn("w-full rounded-control border-2 px-1 pb-1 text-[13px] font-semibold", same(item.creature) ? "border-blue bg-blue/[0.06]" : "border-transparent bg-paper hover:border-[#171923]/20")}
              >
                <Portrait creature={item.creature} className="mx-auto h-[52px] w-[68px]" />
                <span className="block truncate">{item.creature.name}</span>
              </button>
              {mine.some(({ id }) => id === item.id) && (
                <button
                  type="button"
                  aria-label={`${item.creature.name} 지우기`}
                  onClick={() => {
                    removeCreature(item.id);
                    setMine(listCreatures());
                  }}
                  className="absolute right-0 top-0 flex size-8 items-center justify-center rounded-full text-[#4A4E5C] hover:text-ink"
                >
                  <Trash2 className="size-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          ))}
          <button type="button" onClick={() => choose(randomCreature(Math.floor(Math.random() * 1e9)))} className={cn("flex flex-col items-center justify-end rounded-control border-2 px-1 pb-1 text-[13px] font-semibold", creature.name === "아무개" ? "border-blue bg-blue/[0.06]" : "border-transparent bg-paper hover:border-[#171923]/20")}>
            {creature.name === "아무개" ? <Portrait creature={creature} className="mx-auto h-[52px] w-[68px]" /> : <Dna className="mb-3.5 size-6 text-blue" aria-hidden="true" />}
            아무나
          </button>
        </div>
        <TextButton className="mt-1.5 w-full" onClick={onEdit}>
          <Pencil aria-hidden="true" />
          직접 만들기
        </TextButton>
      </section>

      <section aria-label="환경">
        <h3 className="mb-1.5 text-[13px] font-bold">환경</h3>
        {locked ? (
          <p className="text-[13px] leading-snug">챌린지에서는 정해진 환경에서 달려요.</p>
        ) : (
          <>
            <div className="grid grid-cols-3 gap-1 lg:grid-cols-2">
              {ENVIRONMENTS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={environmentId(environment) === item.id}
                  onClick={() => {
                    setCompared(null);
                    session.restart({ environment: { ...item.environment, slope: environment.slope, seed: item.id === "random" ? Math.floor(Math.random() * 1e6) : environment.seed } }, keep);
                  }}
                  className={cn("min-h-10 rounded-control border-2 px-1 text-[13px] font-semibold", environmentId(environment) === item.id ? "border-blue bg-blue/[0.06]" : "border-transparent bg-paper hover:border-[#171923]/20")}
                >
                  {item.label}
                </button>
              ))}
            </div>
            {(environment.ground === "uphill" || environment.ground === "downhill") && (
              <div className="mt-2">
                <Range label="기울기" value={environment.slope} min={2} max={25} step={1} text={`${environment.slope}도`} onChange={(slope) => session.restart({ environment: { ...environment, slope } }, keep)} />
              </div>
            )}
            <Toggle label="지금 유전자로 이어서" checked={keep} onChange={setKeep} />
            <TextButton className="w-full" disabled={comparing || !session.bestGenes()} onClick={() => void compare()}>
              {comparing ? "달려 보는 중" : "최고 기록으로 모든 환경 달리기"}
            </TextButton>
            {compared && (
              <ul className="mt-2 space-y-1 text-[13px]" aria-label="환경마다 간 거리">
                {compared.map(({ label, distance }) => (
                  <li key={label} className="grid grid-cols-[72px_1fr_44px] items-center gap-1.5">
                    <span className="truncate">{label}</span>
                    <span className="h-2 rounded-full bg-[#171923]/[0.07]">
                      <span className={cn("block h-full rounded-full", distance < 0 ? "bg-[#FF655B]" : "bg-blue")} style={{ width: `${(Math.abs(distance) / furthest) * 100}%` }} />
                    </span>
                    <span className="text-right font-semibold tabular-nums">{distance.toFixed(1)}m</span>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </section>
    </div>
  );
}

/* 오른쪽: 얼마나 나아졌나 */
export function StatsPanel({ session, view, expert, onExpert, overlays, onOverlays, onMusic }: { session: Session; view: View; expert: boolean; onExpert: (value: boolean) => void; overlays: Overlays; onOverlays: (value: Overlays) => void; onMusic: (value: number) => void }) {
  const { history, scores, plan, record } = view;
  const last = history[history.length - 1];
  return (
    <div className="space-y-4 p-3">
      <Segments label="보는 방법" hideLabel options={[{ id: "easy", label: "간단히" }, { id: "expert", label: "자세히" }]} value={expert ? "expert" : "easy"} onChange={(value) => onExpert(value === "expert")} />
      {!last ? (
        <p className="text-[13px] leading-snug">첫 세대가 달리고 있어요. 모두 아무 박자로나 근육을 움직이는 중이에요. 한 세대가 끝나면 그래프가 그려져요.</p>
      ) : (
        <>
          <Lines
            title={expert ? "적합도" : "세대마다 간 거리"}
            history={history}
            unit="m"
            series={
              expert
                ? [
                    { label: "최고", color: "#2946E8", value: ({ best }) => best },
                    { label: "평균", color: "#D9622B", value: ({ mean }) => mean },
                    { label: "중앙값", color: "#6B7080", dash: "3 3", value: ({ median }) => median },
                  ]
                : [
                    { label: "1등", color: "#2946E8", value: ({ bestDistance }) => bestDistance },
                    { label: "평균", color: "#D9622B", value: ({ meanDistance }) => meanDistance },
                  ]
            }
          />
          <Spread scores={scores} generation={last.generation} />
        </>
      )}
      {expert && last && (
        <>
          <Lines title="유전적 다양성" history={history} height={80} floor={0} ceiling={1} series={[{ label: "서로 다른 정도", color: "#2946E8", value: ({ diversity }) => diversity }]} />
          <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-[13px] [&_dd]:text-right [&_dd]:font-semibold [&_dd]:tabular-nums">
            <dt>역대 최고</dt>
            <dd>
              {record.distance.toFixed(2)}m ({record.generation}세대)
            </dd>
            <dt>지금 1등</dt>
            <dd>{last.bestDistance.toFixed(2)}m</dd>
            <dt>평균 거리</dt>
            <dd>{last.meanDistance.toFixed(2)}m</dd>
            <dt>중앙값</dt>
            <dd>{last.medianDistance.toFixed(2)}m</dd>
            <dt>돌연변이 비율</dt>
            <dd>{(last.rate * 100).toFixed(0)}%</dd>
            <dt>계산이 깨진 개체</dt>
            <dd>{last.broken}마리</dd>
            <dt>씨앗</dt>
            <dd>{plan.seed}</dd>
          </dl>
        </>
      )}
      <Picked session={session} view={view} expert={expert} />
      {expert && <Tuning session={session} view={view} />}
      <section aria-label="겹쳐 보기">
        <h3 className="text-[13px] font-bold">겹쳐 보기</h3>
        <Toggle label="지나온 길" checked={overlays.trail} onChange={(trail) => onOverlays({ ...overlays, trail })} />
        <Toggle label="질량중심" checked={overlays.center} onChange={(center) => onOverlays({ ...overlays, center })} />
        {expert && (
          <>
            <Toggle label="관절의 속도" checked={overlays.velocity} onChange={(velocity) => onOverlays({ ...overlays, velocity })} />
            <Toggle label="바닥에 닿은 관절" checked={overlays.forces} onChange={(forces) => onOverlays({ ...overlays, forces })} />
            <Toggle label="모두의 위치를 땅에 표시" checked={overlays.marks} onChange={(marks) => onOverlays({ ...overlays, marks })} />
          </>
        )}
      </section>
      <section aria-label="소리" className="[&_input]:!accent-blue [&_label]:!text-ink">
        <h3 className="mb-1 text-[13px] font-bold">소리</h3>
        <MixRanges onMusic={onMusic} />
      </section>
    </div>
  );
}

function Picked({ session, view, expert }: { session: Session; view: View; expert: boolean }) {
  const [details, setDetails] = useState<Details | null>(null);
  useEffect(() => {
    const read = () => setDetails(session.details());
    read();
    const timer = setInterval(read, 150);
    return () => clearInterval(timer);
  }, [session]);
  if (!details) return null;
  const { index, distance, speed, energy, fitness, parents, elite, muscles } = details;
  return (
    <section aria-label="보고 있는 생명체" className="rounded-control bg-paper p-2.5">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-[13px] font-bold">
          {index + 1}번{view.selected >= 0 ? "" : " (선두)"}
        </h3>
        {view.selected >= 0 && (
          <button type="button" onClick={() => session.select(-1)} className="-my-2 min-h-9 px-1 text-xs font-semibold underline underline-offset-2">
            선두 보기
          </button>
        )}
      </div>
      <p className="mt-0.5 text-[13px] leading-snug">
        {parents === null ? "부모 없이 무작위로 태어났어요." : elite ? `지난 세대 ${parents[0] + 1}번이 그대로 올라왔어요.` : parents[0] === parents[1] ? `지난 세대 ${parents[0] + 1}번을 닮았어요.` : `부모는 ${parents[0] + 1}번과 ${parents[1] + 1}번이에요.`}
      </p>
      {expert && (
        <p className="mt-1 text-[13px] tabular-nums">
          {distance.toFixed(2)}m, 평균 {speed.toFixed(2)}m/s, 쓴 에너지 {energy.toFixed(0)}J, 적합도 {fitness.toFixed(2)}
        </p>
      )}
      <ul className="mt-1.5 space-y-0.5 text-xs tabular-nums" aria-label="근육의 유전자">
        {muscles.slice(0, expert ? 16 : 6).map((item, i) => (
          <li key={i} className="grid grid-cols-[12px_1fr_auto] items-center gap-1.5">
            <span className="size-3 rounded-full" style={{ background: muscleColor(item.drive) }} aria-hidden="true" />
            <span className="h-1.5 rounded-full bg-[#171923]/10" aria-hidden="true">
              <span className="block h-full rounded-full" style={{ width: `${50 + item.drive * 160}%`, background: muscleColor(item.drive) }} />
            </span>
            <span>
              {Math.round(item.amplitude * 100)}% {item.frequency.toFixed(1)}Hz {Math.round(item.phase * 360)}°
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Tuning({ session, view }: { session: Session; view: View }) {
  const { settings, weights } = view.plan;
  const set = (change: Partial<Settings>) => session.tune({ ...settings, ...change });
  const [draft, setDraft] = useState<Weights>(weights);
  useEffect(() => setDraft(weights), [weights]);
  const changed = draft.energy !== weights.energy || draft.stability !== weights.stability;
  return (
    <section aria-label="유전 알고리즘" className="space-y-2.5">
      <div className="flex items-center justify-between">
        <h3 className="text-[13px] font-bold">유전 알고리즘</h3>
        <button type="button" onClick={() => session.tune(DEFAULTS)} className="-my-2 min-h-9 px-1 text-xs font-semibold underline underline-offset-2">
          처음 값으로
        </button>
      </div>
      <Range label="개체 수" value={settings.population} min={10} max={200} step={10} text={`${settings.population}마리`} onChange={(population) => set({ population })} />
      <Range label="돌연변이 비율" value={settings.rate} min={0} max={0.6} text={`${Math.round(settings.rate * 100)}%`} onChange={(rate) => set({ rate })} />
      <Range label="돌연변이 세기" value={settings.strength} min={0.01} max={0.5} text={settings.strength.toFixed(2)} onChange={(strength) => set({ strength })} />
      <Segments label="돌연변이 방법" options={[{ id: "gaussian", label: "조금씩" }, { id: "reset", label: "새로" }, { id: "adaptive", label: "적응형" }]} value={settings.mutation} onChange={(mutation) => set({ mutation })} />
      <Segments label="부모 고르기" options={[{ id: "tournament", label: "토너먼트" }, { id: "roulette", label: "룰렛" }, { id: "rank", label: "순위" }]} value={settings.selection} onChange={(selection) => set({ selection })} />
      {settings.selection === "tournament" && <Range label="토너먼트 크기" value={settings.tournament} min={1} max={10} step={1} text={`${settings.tournament}마리`} onChange={(tournament) => set({ tournament })} />}
      <Segments label="유전자 섞기" options={[{ id: "uniform", label: "균등" }, { id: "arithmetic", label: "산술" }, { id: "one-point", label: "한 점" }]} value={settings.crossover} onChange={(crossover) => set({ crossover })} />
      <Range label="그대로 남기는 수" value={settings.elites} min={0} max={10} step={1} text={`${settings.elites}마리`} onChange={(elites) => set({ elites })} />
      <h3 className="pt-1 text-[13px] font-bold">적합도</h3>
      <p className="text-[13px] leading-snug">거리에서 아래 벌점을 빼요. 바꾸면 처음부터 다시 진화해요.</p>
      <Range label="에너지 벌점" value={draft.energy} min={0} max={0.3} step={0.01} text={draft.energy.toFixed(2)} onChange={(energy) => setDraft({ ...draft, energy })} disabled={view.challenge !== null} />
      <Range label="흔들림 벌점" value={draft.stability} min={0} max={3} step={0.1} text={draft.stability.toFixed(1)} onChange={(stability) => setDraft({ ...draft, stability })} disabled={view.challenge !== null} />
      {changed && (
        <TextButton primary className="w-full" onClick={() => session.setWeights(draft)}>
          이 적합도로 다시 시작
        </TextButton>
      )}
    </section>
  );
}

export function RacePanel({ session, view, onStart }: { session: Session; view: View; onStart: (entrants: Entrant[], environment: Environment) => void }) {
  const [all, setAll] = useState<Entrant[]>([]);
  const [off, setOff] = useState<string[]>([]);
  const [place, setPlace] = useState<EnvironmentId>(() => environmentId(view.plan.environment));
  const generation = view.history[view.history.length - 1]?.generation ?? 0;
  useEffect(() => {
    const own = session.entrants();
    const saved = listSaves().flatMap(({ id, experiment }): Entrant[] => {
      const best = experiment.history.filter(({ champion }) => champion.length).sort((a, b) => b.bestDistance - a.bestDistance)[0];
      return best ? [{ key: id, label: experiment.name, creature: experiment.plan.creature, genes: best.champion }] : [];
    });
    setAll([...own, ...saved]);
    // 저장한 생명체는 고를 수 있게만 두고 처음에는 빼 둔다.
    const keys = own.map(({ key }) => key);
    const wanted = keys.length > 4 ? [keys[0], ...keys.slice(-3)] : keys;
    setOff([...keys.filter((key) => !wanted.includes(key)), ...saved.map(({ key }) => key)]);
  }, [session, generation]);
  const chosen = all.filter(({ key }) => !off.includes(key)).slice(0, MAX_RACERS);
  const found = ENVIRONMENTS.find(({ id }) => id === place)!;
  return (
    <div className="space-y-3 p-4 pt-1">
      <p className="text-[13px] leading-snug">같은 길, 같은 중력, 같은 15초. {MAX_RACERS}마리까지 나란히 달려요.</p>
      <ul className="space-y-0.5">
        {all.map((item) => {
          const on = !off.includes(item.key);
          return (
            <li key={item.key}>
              <label className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-control px-1.5 text-sm hover:bg-paper">
                <input type="checkbox" checked={on} disabled={!on && chosen.length >= MAX_RACERS} onChange={() => setOff(on ? [...off, item.key] : off.filter((key) => key !== item.key))} className="size-4 accent-blue" />
                <Portrait creature={item.creature} className="h-9 w-12" />
                <span className="min-w-0 flex-1 truncate font-semibold">{item.label}</span>
              </label>
            </li>
          );
        })}
      </ul>
      {generation < 10 && <p className="text-[13px] leading-snug">세대가 쌓이면 10세대, 100세대의 1등도 부를 수 있어요.</p>}
      <label className="block text-[13px]">
        달릴 곳
        <select value={place} onChange={(event) => setPlace(event.target.value as EnvironmentId)} className="mt-0.5 block h-11 w-full rounded-control border border-line bg-white px-2.5 text-sm font-semibold">
          {ENVIRONMENTS.map(({ id, label }) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <TextButton
        primary
        className="w-full"
        disabled={chosen.length < 1}
        onClick={() => onStart(chosen, place === environmentId(view.plan.environment) ? view.plan.environment : { ...found.environment, slope: view.plan.environment.slope, seed: view.plan.environment.seed })}
      >
        <Play aria-hidden="true" />
        {chosen.length}마리 출발
      </TextButton>
    </div>
  );
}

export function ChallengesPanel({ levels, onStart }: { levels: Record<string, number>; onStart: (id: ChallengeId, level: number) => void }) {
  return (
    <ul className="space-y-1 p-3 pt-1">
      {CHALLENGES.map(({ id, label, note, stage }) => {
        const level = (levels[id] ?? 0) + 1;
        return (
          <li key={id}>
            <button type="button" onClick={() => onStart(id, level)} className="w-full rounded-control bg-paper px-3 py-2.5 text-left hover:bg-[#171923]/[0.08]">
              <span className="flex items-baseline justify-between gap-2 text-sm font-bold">
                {label}
                <span className="shrink-0 text-[13px] text-blue">{level}단계</span>
              </span>
              <span className="mt-0.5 block text-[13px] leading-snug">{level === 1 ? note : stage(level).goal}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

export function SavesPanel({ session, view, recording, onSave, onOpen, onExport, onPicture, onVideo, onMessage }: { session: Session; view: View; recording: boolean; onSave: (name: string) => boolean; onOpen: (experiment: Experiment) => void; onExport: (experiment: Experiment) => void; onPicture: () => void; onVideo: () => void; onMessage: (text: string) => void }) {
  const [saves, setSaves] = useState<Saved[]>([]);
  const [name, setName] = useState(() => `${view.plan.creature.name} ${environmentLabel(view.plan.environment)}`);
  const file = useRef<HTMLInputElement>(null);
  const [canRecord, setCanRecord] = useState(false);
  useEffect(() => {
    setSaves(listSaves());
    setCanRecord(videoType() !== null);
  }, []);
  return (
    <div className="space-y-3 p-4 pt-1">
      <form
        className="flex gap-1.5"
        onSubmit={(event) => {
          event.preventDefault();
          if (onSave(name.trim() || view.plan.creature.name)) setSaves(listSaves());
        }}
      >
        <input aria-label="실험 이름" value={name} maxLength={40} onChange={(event) => setName(event.target.value)} className="h-11 min-w-0 flex-1 rounded-control border border-line px-3 text-sm" />
        <TextButton primary type="submit">
          <Save aria-hidden="true" />
          저장
        </TextButton>
      </form>
      <div className="grid grid-cols-2 gap-1.5">
        <TextButton onClick={onPicture}>
          <ImageDown aria-hidden="true" />
          결과 그림
        </TextButton>
        {canRecord && (
          <TextButton onClick={onVideo}>
            <Film aria-hidden="true" />
            {recording ? "녹화 끝내기" : "8초 영상"}
          </TextButton>
        )}
        <TextButton
          onClick={() => {
            const experiment = session.experiment(name.trim() || view.plan.creature.name);
            if (experiment) onExport(experiment);
          }}
        >
          <Download aria-hidden="true" />
          파일로 받기
        </TextButton>
        <TextButton onClick={() => file.current?.click()}>
          <Upload aria-hidden="true" />
          파일 열기
        </TextButton>
        <input
          ref={file}
          type="file"
          accept="application/json,.json"
          aria-label="실험 파일"
          className="hidden"
          onChange={async (event) => {
            const picked = event.target.files?.[0];
            event.target.value = "";
            if (!picked) return;
            const result = parseExperiment(await picked.text());
            if (result.ok) onOpen(result.experiment);
            else onMessage(result.reason);
          }}
        />
      </div>
      {saves.length === 0 ? (
        <p className="text-[13px] leading-snug">저장하면 다음에 와서 그 세대부터 똑같이 이어 갈 수 있어요. 이 브라우저에만 남아요.</p>
      ) : (
        <ul className="space-y-1">
          {saves.map(({ id, experiment }) => (
            <li key={id} className="flex items-center gap-1 rounded-control bg-paper pl-2">
              <Portrait creature={experiment.plan.creature} className="h-10 w-[52px]" />
              <button type="button" onClick={() => onOpen(experiment)} className="min-h-12 min-w-0 flex-1 text-left">
                <span className="block truncate text-sm font-semibold">{experiment.name}</span>
                <span className="block text-xs">
                  {experiment.checkpoint.generation}세대, 최고 {Math.max(...experiment.history.map(({ bestDistance }) => bestDistance)).toFixed(1)}m
                </span>
              </button>
              <FolderOpen className="size-4 shrink-0 text-blue" aria-hidden="true" />
              <IconButton
                label={`${experiment.name} 지우기`}
                onClick={() => {
                  removeSave(id);
                  setSaves(listSaves());
                }}
              >
                <Trash2 aria-hidden="true" />
              </IconButton>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
