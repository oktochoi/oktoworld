"use client";

import { ArrowDown, ArrowLeft, ArrowRight, Camera, CameraOff, Download, Hand, Home, Keyboard, Play, Plus, RotateCcw, ScanFace, Trophy, Undo2, UserRound, X } from "lucide-react";
import { useState } from "react";
import { KIND, type Kind } from "@/engines/laser/attacks";
import { MODE, titleOf, type Mode, type Stats } from "@/engines/laser/game";
import type { Step } from "@/engines/laser/calibrate";
import { CopyAddress } from "@/components/content/copy-address";
import { inAppHelp } from "@/lib/in-app";
import { cn } from "@/lib/utils";
import { Range, Segments, TextButton } from "../controls";
import { MixRanges } from "../voice";
import { clock, type Saved, type Settings } from "./records";
import type { ErrorKind, Player, Result, Setup } from "./session";
import { shareCard } from "./share-card";

const MODES = Object.keys(MODE) as Mode[];
export const levelName = (mode: Mode, level: number) => (mode === "agent" ? `${level}구역` : mode === "boss" ? `${level}번째 보스` : `${level}단계`);

export function Wordmark() {
  return (
    <p aria-hidden="true" className="w-fit text-[clamp(44px,7.6vw,86px)] font-black leading-[0.84] tracking-[-0.055em]">
      <span className="relative block w-fit pr-2">
        LASER
        <span className="absolute -left-[2%] top-[46%] h-[0.07em] w-[112%] -rotate-[5deg] bg-white shadow-[0_0_0_3px_#FF2548,0_0_26px_8px_rgba(255,37,72,.75)]" />
      </span>
      <span className="block text-[#D9FF72]">ESCAPE</span>
    </p>
  );
}

export function Menu({ saved, settings, change, onStart }: { saved: Saved; settings: Settings; change: (next: Partial<Settings>) => void; onStart: (mode: Mode, keys: boolean, names?: string[]) => void }) {
  const [mode, setMode] = useState<Mode>("classic");
  const [names, setNames] = useState(["", ""]);
  const best = mode === "party" ? null : saved.best[mode];
  const party = mode === "party" ? names.map((n, i) => n.trim() || `${i + 1}번 요원`) : undefined;
  return (
    <div className="absolute inset-0 overflow-y-auto bg-[linear-gradient(0deg,rgba(7,11,20,.96),rgba(7,11,20,.72)_60%,rgba(7,11,20,.35))] sm:bg-[linear-gradient(90deg,rgba(7,11,20,.97),rgba(7,11,20,.82)_44%,rgba(7,11,20,0)_72%)]">
      <div className="flex min-h-full max-w-[600px] flex-col justify-end p-4 sm:justify-center sm:p-8">
        <h2 className="sr-only">LASER ESCAPE 시작 화면</h2>
        <Wordmark />
        <p className="mt-3 text-[17px] font-bold">당신의 몸이 컨트롤러가 됩니다.</p>
        <div role="group" aria-label="놀이 방식" className="mt-4 grid grid-cols-2 gap-1.5 sm:grid-cols-3">
          {MODES.map((id) => (
            <button key={id} type="button" aria-pressed={mode === id} onClick={() => setMode(id)} className={cn("min-h-[56px] rounded-control border-2 px-3 py-1.5 text-left transition-colors", mode === id ? "border-[#D9FF72] bg-[#D9FF72]/15" : "border-white/15 bg-[#0C1322]/85 hover:border-white/40")}>
              <span className="block text-[15px] font-bold">{MODE[id].name}</span>
              <span className="block text-[13px] text-[#C3CDE3]">{MODE[id].note}</span>
            </button>
          ))}
        </div>
        {mode === "party" && (
          <div className="mt-2 rounded-control bg-[#0C1322]/90 p-2.5">
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
              {names.map((name, i) => (
                <label key={i} className="relative">
                  <span className="sr-only">{i + 1}번째 이름</span>
                  <input value={name} maxLength={8} placeholder={`${i + 1}번 요원`} onChange={(event) => setNames(names.map((n, k) => (k === i ? event.target.value : n)))} className="h-11 w-full rounded-control border border-white/20 bg-white/[0.06] px-3 text-[15px] font-semibold text-white placeholder:text-[#9FABC6]" />
                </label>
              ))}
            </div>
            <div className="mt-1.5 flex gap-1.5">
              <TextButton disabled={names.length >= 8} onClick={() => setNames([...names, ""])}><Plus aria-hidden="true" /> 사람 더하기</TextButton>
              <TextButton disabled={names.length <= 2} onClick={() => setNames(names.slice(0, -1))}><X aria-hidden="true" /> 빼기</TextButton>
            </div>
          </div>
        )}
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
          <div className="w-[190px]">
            <Segments label="자세" hideLabel value={settings.stand ? "stand" : "sit"} onChange={(id) => change({ stand: id === "stand" })} options={[{ id: "sit", label: "앉아서" }, { id: "stand", label: "서서" }]} />
          </div>
          {best && (
            <p className="text-sm font-semibold tabular-nums text-[#FFD37A]">
              최고 {best.score.toLocaleString()}점 · {clock(best.time)} · {levelName(mode, best.level)}
            </p>
          )}
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" onClick={() => onStart(mode, false, party)} className="flex min-h-[56px] flex-1 basis-[210px] items-center justify-center gap-2 rounded-control bg-[#D9FF72] px-5 text-lg font-black text-[#0B1007] transition-transform hover:bg-white active:scale-95">
            <Camera aria-hidden="true" className="size-6" /> 카메라로 시작
          </button>
          <TextButton className="min-h-[56px] px-5 text-[15px]" onClick={() => onStart(mode, true, party)}>
            <Keyboard aria-hidden="true" /> 카메라 없이 연습
          </TextButton>
        </div>
        <p className="mt-3 text-[13px] leading-relaxed text-[#C3CDE3]">
          영상은 이 기기에서만 쓰고 저장하거나 보내지 않아요. 팔을 벌려도 부딪히지 않는 곳에서 편한 만큼만 움직이세요.
        </p>
      </div>
    </div>
  );
}

const ERRORS: Record<ErrorKind, { title: string; text: string }> = {
  denied: { title: "카메라를 쓸 수 없어요", text: "주소창 옆의 카메라 표시를 눌러 허용한 뒤 다시 시도하세요." },
  "no-camera": { title: "카메라를 찾지 못했어요", text: "카메라가 연결되어 있는지 확인하세요." },
  busy: { title: "카메라가 열리지 않아요", text: "카메라를 쓰는 다른 앱을 닫고 다시 시도하세요." },
  unsupported: { title: "이 브라우저는 카메라를 지원하지 않아요", text: "카메라 없이 연습 조작으로 할 수 있어요." },
  ended: { title: "카메라가 끊겼어요", text: "연결을 확인하고 다시 시작하세요." },
  model: { title: "자세를 읽는 모델을 받지 못했어요", text: "인터넷 연결을 확인하고 다시 시도하세요." },
};
export function ErrorPanel({ kind, onRetry, onKeys, onMenu }: { kind: ErrorKind; onRetry: () => void; onKeys: () => void; onMenu: () => void }) {
  const help = inAppHelp("카메라", kind);
  return (
    <div role="alert" className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 overflow-y-auto bg-[#070B14]/90 p-5 text-center">
      <CameraOff aria-hidden="true" className="size-12 text-[#FFB020]" />
      <p className="text-2xl font-black">{help?.title ?? ERRORS[kind].title}</p>
      <p className="mb-2 max-w-[360px] text-[15px] leading-relaxed text-[#C3CDE3]">{help?.text ?? ERRORS[kind].text}</p>
      {/* 가로로 누인 휴대폰에서는 단추를 옆으로 늘어놓아야 한 화면에 들어간다. */}
      <div className="flex flex-col gap-2 [@media(max-height:480px)]:flex-row [@media(max-height:480px)]:flex-wrap [@media(max-height:480px)]:justify-center [@media(max-height:480px)]:[&>button]:min-w-0">
        {help && <CopyAddress variant="signal" className="min-w-52 px-3.5 text-sm font-bold" />}
        {kind !== "unsupported" && <TextButton primary={!help} className="min-w-52" onClick={onRetry}><RotateCcw aria-hidden="true" /> 다시 시도</TextButton>}
        <TextButton primary={kind === "unsupported" && !help} className="min-w-52" onClick={onKeys}><Keyboard aria-hidden="true" /> 카메라 없이 연습</TextButton>
        <TextButton className="min-w-52" onClick={onMenu}><Home aria-hidden="true" /> 처음 화면</TextButton>
      </div>
    </div>
  );
}
export function Loading({ ratio, opened, onCancel }: { ratio: number; opened: boolean; onCancel: () => void }) {
  return (
    <div role="status" className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-5 text-center">
      <Camera aria-hidden="true" className="size-12 text-[#D9FF72]" />
      <p className="text-2xl font-black">{opened ? "자세를 읽을 준비 중이에요" : "카메라를 허용해 주세요"}</p>
      <span className="block h-2 w-[240px] overflow-hidden rounded-full bg-white/15">
        <span className="block size-full origin-left bg-[#D9FF72] transition-transform" style={{ transform: `scaleX(${ratio})` }} />
      </span>
      <TextButton onClick={onCancel}>취소</TextButton>
    </div>
  );
}

const GUIDE: Record<Exclude<Step, "done">, { icon: typeof Hand; title: string; text: string }> = {
  find: { icon: UserRound, title: "얼굴과 두 어깨를 보여 주세요", text: "화면을 팔 길이만큼 떨어뜨려 두세요" },
  still: { icon: ScanFace, title: "편하게 가만히 계세요", text: "몸의 크기를 재고 있어요" },
  left: { icon: ArrowLeft, title: "왼쪽으로 편한 만큼 기울이세요", text: "이만큼만 움직여도 피할 수 있게 맞춰요" },
  right: { icon: ArrowRight, title: "오른쪽으로 편한 만큼 기울이세요", text: "이만큼만 움직여도 피할 수 있게 맞춰요" },
  down: { icon: ArrowDown, title: "고개를 살짝 낮추세요", text: "편한 만큼만 낮추면 돼요" },
  hands: { icon: Hand, title: "두 손을 들어 보여 주세요", text: "안 보이면 손을 쓰는 장치는 빼 드려요" },
};
const TROUBLE = {
  none: "", away: "얼굴과 두 어깨가 보여야 해요", far: "조금 더 가까이 오세요", near: "조금 뒤로 물러나세요", edge: "화면 가운데로 오세요", low: "카메라를 조금 올려 주세요", legs: "무릎까지 보이게 물러나세요",
} as const;
export function SetupPanel({ setup, name, fill, onSkip, onSit, onMenu }: { setup: Setup; name?: string; fill: (node: HTMLElement | null) => void; onSkip: () => void; onSit: () => void; onMenu: () => void }) {
  if (setup.step === "done") return null;
  const guide = GUIDE[setup.step];
  const Icon = guide.icon;
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 flex justify-center p-3">
      <div className="pointer-events-auto w-full max-w-[440px] rounded-panel border border-white/15 bg-[#0C1322]/95 p-3.5">
        <div role="status" className="flex items-center gap-3">
          <Icon aria-hidden="true" className="size-10 shrink-0 text-[#D9FF72]" />
          <div className="min-w-0">
            <p className="text-lg font-black leading-snug">{name && `${name}, `}{guide.title}</p>
            <p className={cn("text-sm", setup.problem ? "font-bold text-[#FFC45C]" : "text-[#C3CDE3]")}>{setup.problem ? TROUBLE[setup.problem] : guide.text}</p>
          </div>
        </div>
        <span className="mt-2.5 block h-2 overflow-hidden rounded-full bg-white/15">
          <span ref={fill} className="block size-full origin-left scale-x-0 bg-[#D9FF72]" />
        </span>
        <div className="mt-2.5 flex justify-between">
          <TextButton onClick={onMenu}><Undo2 aria-hidden="true" /> 돌아가기</TextButton>
          {setup.problem === "legs" && <TextButton onClick={onSit}>앉아서 하기</TextButton>}
          {setup.step !== "find" && setup.step !== "still" && <TextButton onClick={onSkip}>건너뛰기</TextButton>}
        </div>
      </div>
    </div>
  );
}

const worst = (stats: Stats) => {
  const list = Object.entries(stats.hits) as [Kind, number][];
  return list.sort((a, b) => b[1] - a[1])[0];
};
export function ResultPanel({ result, look, onRetry, onReplay, onMenu }: { result: Result; look: "camera" | "keys"; onRetry: () => void; onReplay: () => void; onMenu: () => void }) {
  const { stats, mode, before, newBest } = result;
  const title = titleOf(stats);
  const fail = worst(stats);
  const sides = stats.left + stats.right;
  const reaction = stats.reactions.length ? stats.reactions.reduce((a, b) => a + b, 0) / stats.reactions.length : null;
  const pose = stats.poses.length ? stats.poses.reduce((a, b) => a + b, 0) / stats.poses.length : null;
  const rows: [string, string][] = [
    ["버틴 시간", clock(stats.time)],
    ["도달", levelName(mode, stats.level)],
    ["피한 레이저", `${stats.dodged}개`],
    ["최고 콤보", `${stats.combo}`],
  ];
  // 한 번도 없었던 일은 0으로 늘어놓지 않는다.
  if (stats.near) rows.push(["아슬아슬", `${stats.near}번`]);
  if (stats.bosses) rows.push(["보스", `${stats.bosses}대`]);
  if (reaction !== null) rows.push(["움직이기까지", `평균 ${reaction.toFixed(2)}초`]);
  if (pose !== null) rows.push(["자세 일치", `평균 ${Math.round(pose * 100)}점`]);
  return (
    <div className="absolute inset-0 z-10 overflow-y-auto bg-[#070B14]/80">
      <div className="mx-auto flex min-h-full max-w-[640px] flex-col justify-center gap-3 p-4">
        <div>
          <p className="text-[15px] font-bold text-[#D9FF72]">{title.name}</p>
          <p className="text-sm text-[#C3CDE3]">{title.why}</p>
          <p className="mt-1 flex flex-wrap items-baseline gap-x-3 text-[clamp(44px,8vw,68px)] font-black leading-none tabular-nums tracking-[-0.03em]">
            {Math.round(stats.score).toLocaleString()}
            <span className="text-[17px] font-bold tracking-normal text-[#FFD37A]">{newBest ? "새 최고 기록" : before && before.score > stats.score ? `최고 기록까지 ${Math.round(before.score - stats.score).toLocaleString()}점` : ""}</span>
          </p>
        </div>
        {fail && (
          <p className="rounded-control border-l-4 border-[#FF2548] bg-[#0C1322] px-3 py-2.5 text-[15px] leading-relaxed">
            가장 많이 맞은 것은 <b>{KIND[fail[0]].name}</b>, {stats.faced[fail[0]]}번 가운데 {fail[1]}번이에요. {KIND[fail[0]].tip}.
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <TextButton primary className="min-h-[52px] flex-1 basis-[180px] text-base" onClick={onRetry}><RotateCcw aria-hidden="true" /> 다시 하기</TextButton>
          <TextButton onClick={onReplay}><Play aria-hidden="true" /> 마지막 순간</TextButton>
          <ShareButton title={title.name} score={stats.score} lines={[`${clock(stats.time)} 버팀`, `레이저 ${stats.dodged}개 회피`, `최고 콤보 ${stats.combo}`]} mode={MODE[mode].name} />
          <TextButton onClick={onMenu}><Home aria-hidden="true" /> 처음 화면</TextButton>
        </div>
        <dl className="grid grid-cols-2 gap-x-2 gap-y-1 rounded-control bg-[#0C1322] px-3 py-2 sm:grid-cols-4">
          {rows.map(([name, value]) => (
            <div key={name} className="py-1">
              <dt className="text-[13px] text-[#B5C0D8]">{name}</dt>
              <dd className="text-[17px] font-bold tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
        {sides > 0 && (
          <div className="rounded-control bg-[#0C1322] px-3 py-2.5">
            <p className="flex justify-between text-sm font-semibold tabular-nums">
              <span>왼쪽으로 {Math.round((stats.left / sides) * 100)}%</span>
              <span>오른쪽으로 {Math.round((stats.right / sides) * 100)}%</span>
            </p>
            <span aria-hidden="true" className="mt-1.5 flex h-2.5 gap-0.5 overflow-hidden rounded-full">
              <span className="bg-[#36D8FF]" style={{ flex: stats.left }} />
              <span className="bg-[#D9FF72]" style={{ flex: stats.right }} />
            </span>
          </div>
        )}
        {look === "keys" && <p className="text-[13px] text-[#C3CDE3]">연습 조작은 최고 기록에 남기지 않아요.</p>}
      </div>
    </div>
  );
}
function ShareButton(card: { title: string; score: number; lines: string[]; mode: string }) {
  const [state, setState] = useState<"" | "busy" | "done" | "fail">("");
  return (
    <TextButton
      disabled={state === "busy"}
      onClick={async () => {
        setState("busy");
        setState(await shareCard(card).then((ok) => (ok ? "done" : ""), () => "fail" as const));
      }}
    >
      <Download aria-hidden="true" /> <span aria-live="polite">{{ "": "결과 카드", busy: "만드는 중", done: "만들었어요", fail: "만들지 못했어요" }[state]}</span>
    </TextButton>
  );
}

export function TurnPanel({ players, turn, onGo, onMenu }: { players: Player[]; turn: number; onGo: () => void; onMenu: () => void }) {
  return (
    <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 overflow-y-auto bg-[#070B14]/85 p-4 text-center">
      <p className="text-sm font-bold text-[#FFD37A]">{turn + 1}번째 차례</p>
      <p className="text-[clamp(36px,7vw,60px)] font-black leading-none">{players[turn]?.name}</p>
      <p className="text-[15px] text-[#C3CDE3]">모두 같은 순서의 레이저를 만나요</p>
      <Ranking players={players} />
      <TextButton primary className="min-h-[52px] min-w-56 text-base" onClick={onGo}><Play aria-hidden="true" /> 준비됐어요</TextButton>
      <TextButton className="min-w-56" onClick={onMenu}><Home aria-hidden="true" /> 그만하기</TextButton>
    </div>
  );
}
export function Ranking({ players }: { players: Player[] }) {
  const done = players.filter((p) => p.stats).sort((a, b) => b.stats!.score - a.stats!.score || b.stats!.time - a.stats!.time);
  if (!done.length) return null;
  return (
    <ol className="w-full max-w-[460px] overflow-hidden rounded-control text-left">
      {done.map((p, i) => (
        <li key={i} className={cn("flex items-center gap-3 border-b border-white/10 bg-[#0C1322] px-3.5 py-2.5", i === 0 && "bg-[#2A2A12]")}>
          <span className="w-6 text-xl font-black tabular-nums text-[#FFD37A]">{i + 1}</span>
          <span className="min-w-0 flex-1">
            <span className="block truncate font-bold">{p.name}</span>
            <span className="block text-[13px] text-[#C3CDE3]">{titleOf(p.stats!).name}</span>
          </span>
          <span className="text-right tabular-nums">
            <span className="block text-lg font-black">{Math.round(p.stats!.score).toLocaleString()}</span>
            <span className="block text-[13px] text-[#C3CDE3]">{clock(p.stats!.time)} · 콤보 {p.stats!.combo}</span>
          </span>
        </li>
      ))}
    </ol>
  );
}
export function RankingPanel({ players, onAgain, onMenu }: { players: Player[]; onAgain: () => void; onMenu: () => void }) {
  const first = [...players].filter((p) => p.stats).sort((a, b) => b.stats!.score - a.stats!.score)[0];
  return (
    <div className="absolute inset-0 z-10 flex flex-col items-center overflow-y-auto bg-[#070B14]/85 p-4 text-center">
      <div className="my-auto flex w-full flex-col items-center gap-3">
        <Trophy aria-hidden="true" className="size-11 text-[#FFD37A]" />
        <p className="text-[clamp(30px,6vw,52px)] font-black leading-none">{first?.name} 1위</p>
        <Ranking players={players} />
        <div className="flex flex-wrap justify-center gap-2">
          <TextButton primary className="min-h-[52px] text-base" onClick={onAgain}><RotateCcw aria-hidden="true" /> 한 판 더</TextButton>
          {first && <ShareButton title={`${first.name} 1위`} score={first.stats!.score} lines={[`${players.length}명 가운데 1위`, `${clock(first.stats!.time)} 버팀`, titleOf(first.stats!).name]} mode={MODE.party.name} />}
          <TextButton onClick={onMenu}><Home aria-hidden="true" /> 처음 화면</TextButton>
        </div>
      </div>
    </div>
  );
}

export function Options({ settings, change }: { settings: Settings; change: (next: Partial<Settings>) => void }) {
  return (
    <>
      <Segments label="내 모습" value={settings.look} onChange={(look) => change({ look })} options={[{ id: "avatar", label: "요원" }, { id: "skeleton", label: "뼈대" }, { id: "camera", label: "카메라" }]} />
      <Range label="전체 소리" value={settings.volume} min={0} max={1} step={0.05} text={`${Math.round(settings.volume * 100)}%`} onChange={(volume) => change({ volume, muted: volume === 0 })} />
      <MixRanges />
      <Range label="배경음악" value={settings.music} min={0} max={1} step={0.05} text={`${Math.round(settings.music * 100)}%`} onChange={(music) => change({ music })} />
      <Check label="번쩍임과 흔들림 줄이기" value={settings.calm} onChange={(calm) => change({ calm })} />
      <Check label="인식 상태 보기" note="관절 좌표, 신뢰도, 추론 속도" value={settings.debug} onChange={(debug) => change({ debug })} />
    </>
  );
}
function Check({ label, note, value, onChange }: { label: string; note?: string; value: boolean; onChange: (value: boolean) => void }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center justify-between gap-3">
      <span className="text-sm font-semibold">
        {label}
        {note && <span className="block text-[13px] font-normal text-[#B5C0D8]">{note}</span>}
      </span>
      <input type="checkbox" role="switch" checked={value} onChange={(event) => onChange(event.target.checked)} className="size-6 shrink-0 accent-[#D9FF72]" />
    </label>
  );
}
