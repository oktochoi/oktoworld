"use client";

import { Download, Ear, Home, Mic, MicOff, Moon, RotateCcw, Radio, Smile, Users, ArrowDown } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { HARDNESS, type Game } from "@/engines/scream/game";
import { ITEMS, NOTES, TOOLS, type ItemId } from "@/engines/scream/items";
import { DOORS, H, ROOMS, W } from "@/engines/scream/map";
import { CopyAddress } from "@/components/content/copy-address";
import { inAppHelp } from "@/lib/in-app";
import { cn } from "@/lib/utils";
import { Range, Segments, TextButton } from "../controls";
import { clock, type Kind, type Saved, type Settings } from "./records";
import type { Player, Result, Setup, Start, Trouble } from "./session";

const PRIMARY = "bg-[#F3E8CC] text-[#17130B] hover:bg-white";
export const Primary = ({ className, ...props }: React.ComponentProps<typeof TextButton>) => <TextButton className={cn(PRIMARY, "text-[15px]", className)} {...props} />;
type Pick = Kind | "party";
const MODES: { id: Pick; name: string; line: string; icon: typeof Ear }[] = [
  { id: "escape", name: "탈출", line: "전력을 되살리고 승강기를 부르세요", icon: Ear },
  { id: "survive", name: "오래 버티기", line: "켜지는 라디오를 꺼 가며 버텨요", icon: Radio },
  { id: "scream", name: "비명 참기", line: "무서운 장면을 조용히 지켜봐요", icon: Moon },
  { id: "laugh", name: "웃음 참기", line: "귀꽃의 하루를 소리 없이 봐요", icon: Smile },
  { id: "party", name: "돌려 하기", line: "한 기기로 차례대로, 2명부터 6명", icon: Users },
];
export const KIND_NAME: Record<Kind, string> = { escape: "탈출", survive: "오래 버티기", scream: "비명 참기", laugh: "웃음 참기" };
const bestText = (kind: Kind, b?: { count: number; time: number }) => (!b ? null : kind === "escape" ? (b.count ? `지하 ${b.count + 2}층까지 ${clock(b.time)}` : `${clock(b.time)} 버팀`) : kind === "survive" ? `라디오 ${b.count}대 ${clock(b.time)}` : `장면 ${b.count}개`);

export function Menu({ saved, settings, change, onStart, live }: { saved: Saved; settings: Settings; change: (s: Partial<Settings>) => void; onStart: (s: Start) => void; live: boolean }) {
  const [mode, setMode] = useState<Pick>("escape");
  const [free, setFree] = useState(false);
  const [party, setParty] = useState<"scream" | "laugh">("laugh");
  const [names, setNames] = useState(["", ""]);
  const world = mode === "escape" || mode === "survive";
  const kind: Kind = mode === "party" ? party : mode;
  const withMic = !(world && free);
  const best = mode === "party" ? null : bestText(kind, saved.best[withMic ? "mic" : "free"][kind]);
  const go = () => onStart({ kind, mic: withMic, names: mode === "party" ? names.map((n, i) => n.trim() || `${i + 1}번`) : undefined });
  return (
    <div className="absolute inset-0 overflow-y-auto">
      {/* 3D를 아직 열지 않았을 때는 이 게임에서 찍은 장면을 깐다. */}
      {!live && <div aria-hidden="true" className="absolute inset-0 bg-[url(/games/dont-scream.webp)] bg-cover bg-[62%_center]" />}
      <div className="absolute inset-0 min-h-full bg-gradient-to-r from-[#050708]/95 via-[#050708]/75 to-[#050708]/25" />
      <div className="relative grid min-h-full content-center gap-3 p-4 sm:p-6 md:grid-cols-[minmax(0,310px)_minmax(0,350px)] md:gap-6 lg:px-10">
        <div>
          <p className="text-[clamp(34px,7vw,54px)] font-black leading-[0.95] tracking-[-0.03em] text-[#F3E8CC]">
            DON&rsquo;T
            <br className="hidden sm:inline" /> SCREAM
          </p>
          <p className="mb-3 mt-2 text-[15px] font-semibold text-[#C3CFC6]">당신의 소리가 녀석을 깨웁니다.</p>
          <div role="radiogroup" aria-label="놀이 고르기" className="grid grid-cols-2 gap-1 sm:grid-cols-1">
            {MODES.map(({ id, name, line, icon: Icon }) => (
              <button key={id} type="button" role="radio" aria-checked={mode === id} onClick={() => setMode(id)} className={cn("flex min-h-11 w-full items-center gap-3 rounded-control border px-3 py-2 text-left transition-colors", mode === id ? "border-[#F3E8CC]/70 bg-[#F3E8CC]/12" : "border-white/10 hover:bg-white/8 sm:border-transparent")}>
                <Icon aria-hidden="true" className={cn("size-5 shrink-0", mode === id ? "text-[#F1BE62]" : "text-[#8FA097]")} />
                <span className="min-w-0">
                  <span className="block text-[15px] font-bold leading-tight">{name}</span>
                  <span className="hidden text-[13px] leading-snug text-[#B3C0B7] sm:block">{line}</span>
                </span>
              </button>
            ))}
          </div>
        </div>
        <div className="space-y-2.5 self-end rounded-panel border border-white/10 bg-[#0A0F10]/85 p-3.5">
          <Primary className="w-full min-h-12" onClick={go}>
            {withMic ? <Mic aria-hidden="true" /> : <MicOff aria-hidden="true" />} {withMic ? "마이크 켜고 시작" : "마이크 없이 시작"}
          </Primary>
          <p className="text-[13px] leading-snug text-[#B3C0B7]">{withMic ? "소리의 크기만 이 기기에서 재요. 녹음하지 않고 어디로도 보내지 않아요." : "발소리와 문소리만으로 놀아요. 기록은 따로 남아요."}</p>
          {best && <p className="text-[13px] font-semibold text-[#F1BE62]">최고 기록 {best}</p>}
          {mode === "party" ? (
            <>
              <Segments label="무엇을 참을까요" options={[{ id: "laugh", label: "웃음 참기" }, { id: "scream", label: "비명 참기" }]} value={party} onChange={setParty} />
              <div className="grid grid-cols-2 gap-1.5">
                {names.map((name, i) => (
                  <input key={i} value={name} maxLength={8} placeholder={`${i + 1}번`} aria-label={`${i + 1}번 이름`} onChange={(e) => setNames(names.map((n, k) => (k === i ? e.target.value : n)))} className="h-10 min-w-0 rounded-control border border-white/20 bg-black/40 px-3 text-[15px] placeholder:text-[#93a198]" />
                ))}
              </div>
              <div className="flex gap-1.5">
                <TextButton disabled={names.length >= 6} onClick={() => setNames([...names, ""])}>한 명 더</TextButton>
                <TextButton disabled={names.length <= 2} onClick={() => setNames(names.slice(0, -1))}>한 명 빼기</TextButton>
              </div>
            </>
          ) : (
            world && (
              <>
                <Segments label="내 목소리" options={[{ id: "mic", label: "마이크로" }, { id: "free", label: "마이크 없이" }]} value={free ? "free" : "mic"} onChange={(v) => setFree(v === "free")} />
                <Segments label={`어려움. ${HARDNESS[settings.hard].note}`} options={(["soft", "normal", "nightmare"] as const).map((id) => ({ id, label: HARDNESS[id].name }))} value={settings.hard} onChange={(hard) => change({ hard })} />
              </>
            )
          )}
          {withMic && <Segments label="무엇으로 듣나요" options={[{ id: "ear", label: "이어폰" }, { id: "room", label: "스피커" }]} value={settings.speaker ? "room" : "ear"} onChange={(v) => change({ speaker: v === "room" })} />}
          {world && <Segments label="놀라게 하는 일" options={[{ id: 0, label: "없음" }, { id: 1, label: "약하게" }, { id: 2, label: "보통" }, { id: 3, label: "강하게" }]} value={settings.scare} onChange={(scare) => change({ scare })} />}
        </div>
      </div>
    </div>
  );
}

const Card = ({ children, wide }: { children: React.ReactNode; wide?: boolean }) => (
  <div className="absolute inset-0 z-10 flex items-center justify-center overflow-y-auto bg-[#050708]/60 p-3">
    <div className={cn("max-h-full w-full overflow-y-auto rounded-panel border border-white/12 bg-[#0A0F10]/95 p-4 sm:p-5", wide ? "max-w-[660px]" : "max-w-[430px]")}>{children}</div>
  </div>
);
export function Loading({ ratio, onCancel }: { ratio: number; onCancel: () => void }) {
  return (
    <Card>
      <p role="status" className="font-bold">지하로 내려가는 중</p>
      <span className="my-3 block h-2 overflow-hidden rounded-full bg-white/12">
        <span className="block size-full origin-left bg-[#F3E8CC] transition-transform" style={{ transform: `scaleX(${ratio})` }} />
      </span>
      <TextButton onClick={onCancel}>그만두기</TextButton>
    </Card>
  );
}
const STEPS = ["주변 소리", "목소리", "확인"];
const TROUBLE: Record<string, { title: string; text: string }> = {
  silent: { title: "소리가 하나도 들어오지 않아요", text: "마이크가 꺼져 있거나 다른 마이크가 골라져 있을 수 있어요. 기기의 소리 설정을 확인해 주세요." },
  loud: { title: "주변이 너무 시끄러워요", text: "조용한 곳으로 옮기거나 음악을 끄고 다시 재 주세요." },
  unsteady: { title: "소리가 들쭉날쭉해요", text: "재는 동안 말소리나 큰 소리가 섞인 것 같아요." },
  quiet: { title: "목소리가 잘 안 들려요", text: "마이크에 조금 더 가까이 앉아 말해 주세요. 크게 외칠 필요는 없어요." },
  clipped: { title: "소리가 너무 커서 잘렸어요", text: "마이크에서 조금 떨어지거나 더 편한 목소리로 말해 주세요." },
};
export function SetupPanel({ setup, name, settings, change, meter, bind, onAgain, onAccept, onPlay, onMenu }: { setup: Setup; name?: string; settings: Settings; change: (s: Partial<Settings>) => void; meter: React.Ref<HTMLCanvasElement>; bind: (n: string) => (node: HTMLElement | null) => void; onAgain: () => void; onAccept: () => void; onPlay: () => void; onMenu: () => void }) {
  const { step, trouble } = setup;
  const at = step === "voice" ? 1 : step === "test" ? 2 : 0;
  const bad = trouble !== "none" ? TROUBLE[trouble] : null;
  const title = bad?.title ?? { ask: "마이크를 허락해 주세요", room: "잠깐 조용히 있어 주세요", leak: "스피커 소리를 재고 있어요", voice: "편한 목소리로 읽어 주세요", test: "소리를 내 보세요" }[step];
  const text = bad?.text ?? { ask: "주소창 옆에 뜬 창에서 허용을 누르면 이어져요.", room: "방의 소리를 재서 그보다 큰 소리만 셀게요.", leak: "스피커에서 나온 소리가 마이크로 얼마나 돌아오는지 봐요. 그대로 조용히 있어 주세요.", voice: "“여기는 지하 삼 층, 아무도 없습니다.”", test: "속삭이면 조금, 말하면 붉은 줄 가까이 올라가야 해요." }[step];
  return (
    <Card>
      {name && <p className="mb-1 text-[15px] font-bold text-[#F1BE62]">{name} 차례</p>}
      <ol className="mb-3 flex gap-1.5 text-[13px] font-semibold">
        {STEPS.map((s, i) => (
          <li key={s} aria-current={i === at ? "step" : undefined} className={cn("flex-1 border-t-2 pt-1", i <= at ? "border-[#F3E8CC] text-[#F3E8CC]" : "border-white/20 text-[#93a198]")}>{s}</li>
        ))}
      </ol>
      <h2 aria-live="polite" className="text-xl font-black">{title}</h2>
      <p className={cn("mt-1 leading-relaxed text-[#CBD6CD]", step === "voice" && !bad ? "text-lg font-bold text-white" : "text-[15px]")}>{text}</p>
      {step !== "ask" && (
        <div className="my-3">
          <canvas ref={meter} aria-hidden="true" className="block h-[84px] w-full rounded-md" />
          <p className="mt-1 flex justify-between text-[13px] tabular-nums text-[#B3C0B7]">
            <span ref={bind("db")} />
            <span ref={bind("gauge")} />
          </p>
          {step !== "test" && !bad && (
            <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-white/12">
              <span ref={bind("progress")} className="block size-full origin-left bg-[#F1BE62]" />
            </span>
          )}
        </div>
      )}
      {step === "test" && <Range label="감도" value={settings.sensitivity} min={0.5} max={1.8} step={0.05} text={settings.sensitivity < 0.85 ? "둔하게" : settings.sensitivity > 1.2 ? "예민하게" : "보통"} onChange={(sensitivity) => change({ sensitivity })} />}
      {setup.applied && settings.speaker && setup.applied.echo === false && <p className="mt-2 text-[13px] text-[#F1BE62]">이 브라우저는 메아리 지우기를 켜 주지 않았어요. 소리를 조금 줄이면 좋아요.</p>}
      <div className="mt-3 flex flex-wrap gap-1.5">
        {step === "test" && <Primary className="flex-1" onClick={onPlay}>시작</Primary>}
        {bad && <Primary className="flex-1" onClick={onAgain}><RotateCcw aria-hidden="true" /> 다시 재기</Primary>}
        {bad && trouble !== "silent" && <TextButton onClick={onAccept}>이대로 할게요</TextButton>}
        {step === "test" && <TextButton onClick={onAgain}><RotateCcw aria-hidden="true" /> 다시 재기</TextButton>}
        <TextButton onClick={onMenu}>그만두기</TextButton>
      </div>
    </Card>
  );
}
const ERRORS: Record<Trouble, { title: string; text: string }> = {
  denied: { title: "마이크를 쓸 수 없게 되어 있어요", text: "주소창의 자물쇠를 눌러 마이크를 허용한 뒤 다시 시도하세요. 마이크 없이도 할 수 있어요." },
  unsupported: { title: "이 브라우저에서는 마이크를 읽을 수 없어요", text: "마이크 없이 발소리만으로 탈출할 수 있어요." },
  missing: { title: "마이크가 보이지 않아요", text: "마이크를 꽂거나 켠 뒤 다시 시도하세요." },
  busy: { title: "다른 프로그램이 마이크를 쓰고 있어요", text: "통화나 회의를 끝낸 뒤 다시 시도하세요." },
  failed: { title: "마이크를 여는 데 실패했어요", text: "다시 시도하거나 마이크 없이 시작하세요." },
  webgl: { title: "3D 화면을 열 수 없어요", text: "브라우저의 하드웨어 가속을 켜거나 다른 브라우저로 열어 주세요." },
  load: { title: "지하로 내려가지 못했어요", text: "연결을 확인하고 다시 시도하세요." },
};
export function ErrorPanel({ kind, onRetry, onFree, onMenu }: { kind: Trouble; onRetry: () => void; onFree: () => void; onMenu: () => void }) {
  const world = kind !== "webgl" && kind !== "load";
  const help = inAppHelp("마이크", kind);
  const Retry = help ? TextButton : Primary;
  return (
    <Card>
      <h2 aria-live="assertive" className="text-xl font-black">{help?.title ?? ERRORS[kind].title}</h2>
      <p className="mt-1.5 text-[15px] leading-relaxed text-[#CBD6CD]">{help?.text ?? ERRORS[kind].text}</p>
      <div className="mt-4 flex flex-wrap gap-1.5">
        {help && <CopyAddress className={cn(PRIMARY, "w-full text-[15px] font-bold")} />}
        {kind !== "unsupported" && <Retry className="flex-1" onClick={onRetry}>다시 시도</Retry>}
        {world && <TextButton className="flex-1" onClick={onFree}><MicOff aria-hidden="true" /> 마이크 없이 탈출</TextButton>}
        <TextButton onClick={onMenu}>처음으로</TextButton>
      </div>
    </Card>
  );
}

/** 지도와 가방. 펼친 동안에도 시간은 흐른다. */
export function Bag({ game, onPick, onNote, onClose }: { game: Game; onPick: (i: ItemId) => void; onNote: (n: number) => void; onClose: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [, redraw] = useState(0);
  useEffect(() => {
    const draw = () => {
      const c = canvas.current?.getContext("2d");
      if (!c || !canvas.current) return;
      const s = 12;
      canvas.current.width = W * s;
      canvas.current.height = H * s;
      c.fillStyle = "#10191a";
      c.fillRect(0, 0, W * s, H * s);
      ROOMS.forEach((r) => {
        c.fillStyle = r.w < 3 || r.h < 3 ? "#263534" : "#30423f";
        c.fillRect(r.x * s, r.y * s, r.w * s, r.h * s);
      });
      DOORS.forEach((d, i) => {
        c.fillStyle = game.doors[i].locked ? "#C2483B" : "#6F857D";
        for (const [x, y] of d.cells) c.fillRect(x * s, y * s, s, s);
      });
      c.fillStyle = "#E3EBE4";
      c.font = '700 15px "Pretendard Variable", sans-serif';
      c.textAlign = "center";
      for (const r of ROOMS) if (r.w > 5 && r.h > 2) c.fillText(r.name, (r.x + r.w / 2) * s, (r.y + r.h / 2) * s + 5);
      const { goal, player: p } = game;
      if (goal.at) {
        c.strokeStyle = "#F1BE62";
        c.lineWidth = 3;
        c.beginPath();
        c.arc(goal.at[0] * s, goal.at[1] * s, 10, 0, 7);
        c.stroke();
      }
      c.translate(p.x * s, p.y * s);
      c.rotate(p.yaw);
      c.fillStyle = "#F3E8CC";
      c.beginPath();
      c.moveTo(0, -11);
      c.lineTo(7, 7);
      c.lineTo(-7, 7);
      c.fill();
    };
    draw();
    const timer = setInterval(() => {
      draw();
      redraw((n) => n + 1);
    }, 250);
    return () => clearInterval(timer);
  }, [game]);
  const goods = (Object.keys(ITEMS) as ItemId[]).filter((id) => id !== "note" && game.has(id));
  return (
    <Card wide>
      <div className="grid gap-4 sm:grid-cols-[1.35fr_1fr]">
        <div>
          <h2 className="mb-1.5 font-bold">지하 {game.floor + 2}층</h2>
          {game.has("map") ? <canvas ref={canvas} role="img" aria-label="시설 지도. 화살표가 지금 자리예요" className="w-full rounded-md" /> : <p className="rounded-md bg-white/5 p-6 text-center text-[15px] text-[#CBD6CD]">아직 지도가 없어요.<br />경비실 어딘가에 있어요.</p>}
        </div>
        <div>
          <h2 className="mb-1.5 font-bold">가방</h2>
          <ul className="space-y-1">
            {goods.map((id) => {
              const tool = TOOLS.includes(id);
              const body = (
                <>
                  <span className="flex justify-between text-[15px] font-bold"><span>{ITEMS[id].name}</span>{(game.bag[id] ?? 0) > 1 || id === "part" ? <span className="tabular-nums">{game.bag[id]}{id === "part" && "/3"}</span> : null}</span>
                  <span className="block text-[13px] text-[#B3C0B7]">{ITEMS[id].use}</span>
                </>
              );
              return (
                <li key={id}>
                  {tool ? <button type="button" aria-pressed={game.tool === id} onClick={() => onPick(id)} className={cn("w-full rounded-control border px-2.5 py-1.5 text-left", game.tool === id ? "border-[#F1BE62] bg-[#F1BE62]/12" : "border-white/12 hover:bg-white/8")}>{body}</button> : <div className="px-2.5 py-1">{body}</div>}
                </li>
              );
            })}
            {!goods.length && <li className="text-[15px] text-[#B3C0B7]">아무것도 없어요</li>}
          </ul>
          {game.tally.notes.length > 0 && (
            <>
              <h2 className="mb-1 mt-3 font-bold">읽은 기록</h2>
              <ul className="flex flex-wrap gap-1">
                {[...new Set(game.tally.notes)].map((n) => <li key={n}><button type="button" onClick={() => onNote(n)} className="rounded-md bg-white/10 px-2 py-1 text-[13px] font-semibold hover:bg-white/20">{NOTES[n].title}</button></li>)}
              </ul>
            </>
          )}
        </div>
      </div>
      <TextButton className="mt-4 w-full" onClick={onClose}>닫기</TextButton>
    </Card>
  );
}
export function Note({ note, onClose }: { note: number; onClose: () => void }) {
  return (
    <div className="absolute inset-x-0 bottom-[86px] z-10 flex justify-center p-3">
      <div role="status" className="max-w-[440px] rotate-[-0.6deg] rounded-[3px] bg-[#D9D2BC] p-4 text-[#23221D] shadow-[0_14px_50px_#000]">
        <p className="text-[13px] font-bold text-[#7A3A2C]">{NOTES[note].title}</p>
        <p className="mt-1 text-[15px] leading-relaxed">{NOTES[note].text}</p>
        <button type="button" onClick={onClose} className="mt-2 min-h-9 rounded-md border border-[#23221D]/40 px-3 text-[13px] font-bold hover:bg-black/10">접어 넣기</button>
      </div>
    </div>
  );
}

export function ResultPanel({ result: r, onAgain, onDeeper, onMenu, onSave, saving }: { result: Result; onAgain: () => void; onDeeper: () => void; onMenu: () => void; onSave: () => void; saving: boolean }) {
  const world = !!r.tally;
  const rows: [string, string][] = [
    ["버틴 시간", clock(r.time)],
    ...(r.mic ? ([["가장 큰 소리", `${Math.round(r.peak)}`], ["평균 소리", r.mean.toFixed(1)], ["크게 새어 나온 횟수", `${r.loud}번`]] as [string, string][]) : []),
    ...(r.tally ? ([["쫓긴 횟수", `${r.tally.chases}번`], ["따돌린 횟수", `${r.tally.shaken}번`], ["걸은 거리", `${Math.round(r.tally.distance * 1.25)}m`], ["주운 물건", `${r.tally.taken.length}개`]] as [string, string][]) : []),
  ];
  const head = r.kind === "escape" ? (r.won ? `지하 ${r.floor + 2}층을 빠져나왔어요` : r.left ? "도중에 돌아 나왔어요" : "귀꽃에게 붙잡혔어요") : r.kind === "survive" ? `라디오 ${r.round}대를 껐어요` : `장면 ${r.round}개를 버텼어요`;
  return (
    <Card wide>
      <p className="text-[15px] font-semibold text-[#C3CFC6]">{head}</p>
      <h2 aria-live="polite" className="flex flex-wrap items-baseline gap-x-3 text-[clamp(28px,6vw,40px)] font-black leading-tight text-[#F3E8CC]">
        {r.title}
        {r.best && <span className="text-[15px] font-bold text-[#F1BE62]">새 최고 기록</span>}
      </h2>
      <Trace result={r} />
      <dl className="mt-3 grid grid-cols-2 gap-x-5 gap-y-1 text-[15px] sm:grid-cols-4">
        {rows.map(([name, value]) => (
          <div key={name}>
            <dt className="text-[13px] text-[#B3C0B7]">{name}</dt>
            <dd className="font-bold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      {r.worst && r.worst.value > 1 && <p className="mt-3 text-[15px] text-[#D5DFD7]">가장 아찔했던 때는 {clock(r.worst.at)}{r.worst.near !== null ? `, 녀석과 ${(r.worst.near * 1.25).toFixed(1)}m 떨어져 있었어요` : `, 소리가 ${Math.round(r.worst.value)}까지 올랐어요`}</p>}
      <div className="mt-4 flex flex-wrap gap-1.5">
        {r.won ? <Primary className="flex-1" onClick={onDeeper}><ArrowDown aria-hidden="true" /> 더 깊은 층으로</Primary> : <Primary className="flex-1" onClick={onAgain}><RotateCcw aria-hidden="true" /> 다시 하기</Primary>}
        {r.won && <TextButton onClick={onAgain}><RotateCcw aria-hidden="true" /> 처음부터</TextButton>}
        <TextButton onClick={onSave} disabled={saving}><Download aria-hidden="true" /> 결과 카드</TextButton>
        <TextButton onClick={onMenu}><Home aria-hidden="true" /> {world ? "다른 놀이" : "처음으로"}</TextButton>
      </div>
    </Card>
  );
}
/** 시간에 따른 소리. 위는 내 목소리, 아래는 게임 속 소리. */
function Trace({ result: r }: { result: Result }) {
  const n = Math.max(r.trace.mic.length, 2);
  const [w, up, low] = [600, 74, r.trace.world.length ? 30 : 0];
  const bins = Math.min(300, n);
  const squeeze = (list: number[]) => Array.from({ length: bins }, (_, i) => Math.max(0, ...list.slice(Math.floor((i * n) / bins), Math.max(Math.floor((i * n) / bins) + 1, Math.floor(((i + 1) * n) / bins)))));
  const area = (list: number[], tall: number, sign: number) => `M0 ${up} ${squeeze(list).map((v, i) => `L${((i / (bins - 1)) * w).toFixed(1)} ${(up - (sign * Math.min(100, v) * tall) / 100).toFixed(1)}`).join(" ")} L${w} ${up}Z`;
  return (
    <figure className="mt-3">
      <svg viewBox={`0 0 ${w} ${up + low + 2}`} preserveAspectRatio="none" role="img" aria-label={`시간에 따른 소리. 가장 큰 값 ${Math.round(r.peak)}`} className="h-[104px] w-full rounded-md bg-black/40">
        {[20, 40, 60, 80].map((v) => <line key={v} x2={w} y1={up - (v / 100) * up} y2={up - (v / 100) * up} stroke="#AABBB0" strokeOpacity=".16" vectorEffect="non-scaling-stroke" />)}
        <path d={area(r.trace.mic, up, 1)} fill="#F1BE62" />
        {low > 0 && <path d={area(r.trace.world, low, -1)} fill="#7FA9B8" />}
        {r.worst && <line x1={(r.worst.at / Math.max(1, r.time)) * w} x2={(r.worst.at / Math.max(1, r.time)) * w} y2={up + low} stroke="#F0705F" strokeWidth="2" vectorEffect="non-scaling-stroke" />}
      </svg>
      <figcaption className="mt-1 flex flex-wrap gap-x-4 text-[13px] text-[#B3C0B7]">
        {r.mic && <span><i className="mr-1 inline-block size-2.5 bg-[#F1BE62]" />내 목소리</span>}
        {low > 0 && <span><i className="mr-1 inline-block size-2.5 bg-[#7FA9B8]" />발소리와 문소리</span>}
        <span><i className="mr-1 inline-block h-2.5 w-0.5 bg-[#F0705F]" />가장 아찔했던 때</span>
      </figcaption>
    </figure>
  );
}
export function TurnPanel({ players, turn, onGo, onMenu }: { players: Player[]; turn: number; onGo: () => void; onMenu: () => void }) {
  return (
    <Card>
      <p className="text-[15px] font-semibold text-[#C3CFC6]">다음 차례</p>
      <h2 aria-live="polite" className="text-3xl font-black text-[#F3E8CC]">{players[turn]?.name}</h2>
      <ul className="my-3 space-y-1 text-[15px]">
        {players.map((p, i) => (
          <li key={i} className={cn("flex justify-between rounded-control px-3 py-1.5", i === turn ? "bg-[#F3E8CC]/15 font-bold" : "bg-white/5")}>
            <span>{p.name}</span>
            <span className="tabular-nums text-[#C3CFC6]">{p.done ? `장면 ${p.round}개` : i === turn ? "준비" : "기다리는 중"}</span>
          </li>
        ))}
      </ul>
      <div className="flex gap-1.5">
        <Primary className="flex-1" onClick={onGo}><Mic aria-hidden="true" /> 목소리 재고 시작</Primary>
        <TextButton onClick={onMenu}>그만두기</TextButton>
      </div>
    </Card>
  );
}
export function RankingPanel({ players, onAgain, onMenu }: { players: Player[]; onAgain: () => void; onMenu: () => void }) {
  return (
    <Card>
      <h2 aria-live="polite" className="text-2xl font-black text-[#F3E8CC]">순위</h2>
      <ol className="my-3 space-y-1">
        {(players as (Player & { place?: number })[]).map((p, i) => (
          <li key={i} className={cn("flex items-baseline gap-3 rounded-control px-3 py-2", p.place === 1 ? "bg-[#F1BE62]/20" : "bg-white/5")}>
            <span className="w-7 text-lg font-black tabular-nums text-[#F1BE62]">{p.place}</span>
            <span className="flex-1 font-bold">{p.name}</span>
            <span className="text-[13px] tabular-nums text-[#C3CFC6]">장면 {p.round}개 · {clock(p.time)} · 최고 {Math.round(p.peak)}</span>
          </li>
        ))}
      </ol>
      <div className="flex gap-1.5">
        <Primary className="flex-1" onClick={onAgain}><RotateCcw aria-hidden="true" /> 한 번 더</Primary>
        <TextButton onClick={onMenu}><Home aria-hidden="true" /> 처음으로</TextButton>
      </div>
    </Card>
  );
}
const percent = (v: number) => `${Math.round(v * 100)}%`;
export function Options({ settings: s, change }: { settings: Settings; change: (s: Partial<Settings>) => void }) {
  const flag = (key: "calm" | "debug", name: string, note?: string) => (
    <label className="flex min-h-10 cursor-pointer items-center justify-between gap-3 text-[15px]">
      <span>{name}{note && <span className="block text-[13px] text-[#B3C0B7]">{note}</span>}</span>
      <input type="checkbox" checked={s[key]} onChange={(e) => change({ [key]: e.target.checked })} className="size-5 shrink-0 accent-[#F1BE62]" />
    </label>
  );
  return (
    <>
      <Range label="전체 소리" value={s.volume} min={0} max={1} step={0.05} text={percent(s.volume)} onChange={(volume) => change({ volume })} />
      <Range label="효과음" value={s.effects} min={0} max={1} step={0.05} text={percent(s.effects)} onChange={(effects) => change({ effects })} />
      <Range label="배경음악" value={s.music} min={0} max={1} step={0.05} text={percent(s.music)} onChange={(music) => change({ music })} />
      <Range label="마이크 감도" value={s.sensitivity} min={0.5} max={1.8} step={0.05} text={s.sensitivity.toFixed(2)} onChange={(sensitivity) => change({ sensitivity })} />
      <Range label="둘러보는 빠르기" value={s.look} min={0.3} max={2.5} step={0.1} text={`${s.look.toFixed(1)}배`} onChange={(look) => change({ look })} />
      <Range label="시야각" value={s.fov} min={58} max={92} text={`${s.fov}°`} onChange={(fov) => change({ fov })} />
      <Range label="머리 움직임과 흔들림" value={s.sway} min={0} max={1} step={0.1} text={s.sway ? percent(s.sway) : "없음"} onChange={(sway) => change({ sway })} />
      <Range label="밝기" value={s.bright} min={0.7} max={1.7} step={0.05} text={percent(s.bright)} onChange={(bright) => change({ bright })} />
      {flag("calm", "깜빡임 줄이기", "손전등과 조명이 덜 번쩍여요")}
      {flag("debug", "측정값 보기")}
    </>
  );
}
