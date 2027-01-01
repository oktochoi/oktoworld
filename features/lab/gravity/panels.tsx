"use client";

import { Check, Crosshair, Download, Image as ImageIcon, Link2, LocateFixed, Pencil, Share2, Trash2, Upload } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { BodyKind } from "@/engines/gravity/world";
import { cn } from "@/lib/utils";
import { KIND_INFO, defaultRadius, kindInfo } from "./bodies";
import { CHALLENGES, type ChallengeId } from "./challenges";
import { MixRanges } from "@/features/games/voice";
import { shareLink } from "@/lib/short-links";
import { shared } from "@/lib/track";
import { IconButton, PanelHead, Range, TextButton, Toggle } from "./controls";
import { distance, mass as massText, number, years } from "./format";
import { listSaves, removeSave, renameSave, type SavedUniverse } from "./library";
import { PRESETS, type PresetId } from "./presets";
import type { Debug, Details, Draft, GravitySession } from "./session";
import { MAX_FILE_BYTES, encodeShared, parseUniverse, type Universe } from "./universe-file";

/** 만들 천체의 값. */
export function CreatePanel({
  kind,
  draft,
  portrait,
  locked,
  onDraft,
  onPlace,
  onRandom,
}: {
  kind: BodyKind;
  draft: Draft;
  portrait?: string;
  /** 챌린지에서 질량과 크기가 정해져 있는지. */
  locked: { values: boolean; orbit: boolean };
  onDraft: (change: Partial<Draft>) => void;
  onPlace: () => void;
  onRandom: () => void;
}) {
  const info = kindInfo(kind);
  const radius = draft.radius ?? defaultRadius(kind, draft.mass);
  return (
    <div className="p-4">
      <div className="flex items-center gap-3">
        {portrait && (
          // 셰이더로 그린 data URL이라 이미지 최적화를 거칠 것이 없다.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={portrait} alt="" className="size-14 shrink-0 rounded-full" />
        )}
        <div>
          <h2 className="font-bold leading-tight">{info.label}</h2>
          <p className="mt-0.5 text-[13px] leading-snug text-[#AEB9DB]">{info.note}</p>
        </div>
      </div>
      <div className="mt-3 space-y-1.5">
        {!locked.values && (
          <>
            <Range label="질량" log min={info.massRange[0]} max={info.massRange[1]} value={draft.mass} text={massText(draft.mass)} onChange={(mass) => onDraft({ mass })} />
            {kind !== "blackhole" && (
              <Range
                label="반지름"
                log
                min={defaultRadius(kind, info.massRange[0]) * 0.6}
                max={defaultRadius(kind, info.massRange[1]) * 1.5}
                value={radius}
                text={draft.radius === null ? `${number(radius, 2)} (자동)` : number(radius, 2)}
                onChange={(value) => onDraft({ radius: value })}
              />
            )}
          </>
        )}
        <Range label="색" min={-1} max={1} value={draft.hue} ends={info.hueLabel} onChange={(hue) => onDraft({ hue })} />
      </div>
      {!locked.orbit && (
        <div className="mt-2 border-t border-white/10 pt-1">
          <Toggle label="누르면 바로 궤도에 올리기" checked={draft.orbit} onChange={(orbit) => onDraft({ orbit })} />
          {draft.orbit && <Toggle label="시계 방향으로" checked={draft.clockwise} onChange={(clockwise) => onDraft({ clockwise })} />}
          {kind === "gas" && <Toggle label="고리" checked={draft.ring} onChange={(ring) => onDraft({ ring })} />}
          {kind === "asteroid" && <Toggle label="한 줌씩 뿌리기" checked={draft.many} onChange={(many) => onDraft({ many })} />}
        </div>
      )}
      <div className="mt-2 flex gap-2">
        {!locked.values && (
          <TextButton className="flex-1" onClick={onRandom}>
            무작위
          </TextButton>
        )}
        {!locked.orbit && (
          <TextButton primary className="flex-1" onClick={onPlace}>
            여기에 놓기
          </TextButton>
        )}
      </div>
    </div>
  );
}

/** 고른 천체의 정보. */
export function InfoPanel({
  details,
  following,
  canRemove,
  onFollow,
  onRemove,
  onClose,
}: {
  details: Details;
  following: boolean;
  canRemove: boolean;
  onFollow: () => void;
  onRemove: () => void;
  onClose: () => void;
}) {
  const { kind, name, mass, radius, vx, vy, ax, ay, x, y, host, hostDistance, orbit } = details;
  const speed = Math.hypot(vx, vy);
  const rows: [string, string][] = [
    ["질량", massText(mass)],
    ["반지름", number(radius)],
    ["속력", number(speed)],
    ["가속도", number(Math.hypot(ax, ay))],
    ["운동 에너지", number(0.5 * mass * speed * speed)],
    ["위치", `${number(x)}, ${number(y)}`],
    ...(hostDistance === null ? [] : ([[`${host}까지`, distance(hostDistance)]] as [string, string][])),
    ...(orbit?.period
      ? ([
          ["예상 공전 주기", years(orbit.period, 2)],
          ["이심률", orbit.eccentricity.toFixed(3)],
        ] as [string, string][])
      : []),
  ];
  return (
    <div>
      <PanelHead title={name || kindInfo(kind).label} onClose={onClose} />
      <div className="px-4 pb-4">
        <p className="-mt-1 text-[13px] text-[#AEB9DB]">
          {kindInfo(kind).label}
          {orbit && !orbit.period && `, ${host}에서 벗어나는 중`}
        </p>
        <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 text-[13px] leading-[1.75]">
          {rows.map(([term, value]) => (
            <div key={term} className="contents">
              <dt className="text-[#AEB9DB]">{term}</dt>
              <dd className="text-right font-semibold tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
        {orbit?.period && (
          <p className="mt-2 text-xs leading-normal text-[#AEB9DB]">주기는 {host} 하나만 있다고 보고 구한 값이에요.</p>
        )}
        <div className="mt-3 flex gap-2">
          <TextButton primary={!following} className="flex-1" aria-pressed={following} onClick={onFollow}>
            <LocateFixed aria-hidden="true" />
            {following ? "그만 따라가기" : "따라가기"}
          </TextButton>
          {canRemove && (
            <IconButton label="천체 지우기" className="bg-white/10" onClick={onRemove}>
              <Trash2 aria-hidden="true" />
            </IconButton>
          )}
        </div>
      </div>
    </div>
  );
}

export function WorldsPanel({ current, onOpen, onClose }: { current: string; onOpen: (id: PresetId) => void; onClose: () => void }) {
  return (
    <div>
      <PanelHead title="우주 고르기" onClose={onClose} />
      <ul className="px-2 pb-2">
        {PRESETS.map(({ id, label, note }) => (
          <li key={id}>
            <button
              type="button"
              aria-current={current === label || undefined}
              onClick={() => onOpen(id)}
              className={cn("w-full rounded-control px-2.5 py-2 text-left hover:bg-white/10", current === label && "bg-[#8AA8FF]/15")}
            >
              <span className="block text-[15px] font-bold leading-snug">{label}</span>
              <span className="mt-0.5 block text-[13px] leading-snug text-[#AEB9DB]">{note}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function ChallengesPanel({
  levels,
  onStart,
  onClose,
}: {
  levels: Record<string, number>;
  onStart: (id: ChallengeId, level: number) => void;
  onClose: () => void;
}) {
  return (
    <div>
      <PanelHead title="챌린지" onClose={onClose} />
      <p className="px-4 text-[13px] text-[#AEB9DB]">깰 때마다 다음 단계가 열리고 끝이 없어요. 만들던 우주는 그대로 두었다가 돌려드려요.</p>
      <ul className="mt-2 px-2 pb-2">
        {CHALLENGES.map(({ id, label }) => {
          const done = levels[id] ?? 0;
          return (
            <li key={id}>
              <button
                type="button"
                onClick={() => onStart(id, done + 1)}
                className="flex min-h-12 w-full items-center justify-between gap-3 rounded-control px-2.5 text-left hover:bg-white/10"
              >
                <span className="font-bold">{label}</span>
                <span className="shrink-0 text-[13px] text-[#FFB86B]">{done + 1}단계 시작</span>
              </button>
              {done > 0 && (
                <div className="-mt-1 flex items-center gap-1 px-2.5 pb-1 text-[13px] text-[#AEB9DB]">
                  깬 단계
                  {[Math.max(1, done - 2), done - 1, done]
                    .filter((level, index, all) => level >= 1 && all.indexOf(level) === index)
                    .map((level) => (
                      <button
                        key={level}
                        type="button"
                        aria-label={`${label} ${level}단계 다시 하기`}
                        onClick={() => onStart(id, level)}
                        className="min-h-8 min-w-8 rounded-lg font-semibold tabular-nums text-[#DCE3FA] underline underline-offset-4 hover:bg-white/10"
                      >
                        {level}
                      </button>
                    ))}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function SavesPanel({
  session,
  title,
  onSave,
  onOpen,
  onExport,
  onScreenshot,
  onCard,
  onMessage,
  onClose,
}: {
  session: GravitySession;
  title: string;
  onSave: (name: string) => boolean;
  onOpen: (universe: Universe) => void;
  onExport: (universe: Universe) => void;
  onScreenshot: () => void;
  onCard: () => void;
  onMessage: (text: string) => void;
  onClose: () => void;
}) {
  const [saves, setSaves] = useState<SavedUniverse[]>([]);
  const [name, setName] = useState(title);
  const [editing, setEditing] = useState<{ id: string; name: string } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  useEffect(() => setSaves(listSaves()), []);

  const readFile = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > MAX_FILE_BYTES) return onMessage("파일이 너무 커요.");
    const result = parseUniverse(await file.text());
    if (result.ok) onOpen(result.universe);
    else onMessage(result.reason);
  };

  const copyLink = async () => {
    const code = encodeShared(session.universe(name || title));
    if (!code) {
      onMessage("천체가 1개에서 32개 사이일 때 주소로 나눌 수 있어요. 더 큰 우주는 파일로 보내세요.");
      return;
    }
    const url = shareLink(`${location.origin}${location.pathname}#u=${code}`);
    try {
      await navigator.clipboard.writeText(url);
      shared("copy");
      onMessage("주소를 복사했어요. 받은 사람도 이 우주를 이어서 볼 수 있어요.");
    } catch {
      onMessage("주소를 복사하지 못했어요.");
    }
  };

  return (
    <div>
      <PanelHead title="저장과 공유" onClose={onClose} />
      <div className="px-4 pb-4">
        <form
          className="flex gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            if (onSave(name.trim() || title)) setSaves(listSaves());
          }}
        >
          <input
            value={name}
            maxLength={24}
            aria-label="우주 이름"
            onChange={(event) => setName(event.target.value)}
            className="min-h-11 min-w-0 flex-1 rounded-control border border-white/30 bg-transparent px-3 text-base"
          />
          <TextButton primary type="submit">
            저장
          </TextButton>
        </form>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <TextButton onClick={copyLink}>
            <Link2 aria-hidden="true" />
            주소 복사
          </TextButton>
          <TextButton onClick={onCard}>
            <Share2 aria-hidden="true" />
            공유 이미지
          </TextButton>
          <TextButton onClick={onScreenshot}>
            <ImageIcon aria-hidden="true" />
            4K 사진
          </TextButton>
          <TextButton onClick={() => onExport(session.universe(name.trim() || title))}>
            <Download aria-hidden="true" />
            파일로 받기
          </TextButton>
          <TextButton className="col-span-2" onClick={() => fileRef.current?.click()}>
            <Upload aria-hidden="true" />
            파일 열기
          </TextButton>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            aria-label="우주 파일 고르기"
            className="hidden"
            onChange={(event) => {
              void readFile(event.target.files?.[0]);
              event.target.value = "";
            }}
          />
        </div>

        <h3 className="mt-4 text-[13px] font-bold text-[#AEB9DB]">이 브라우저에 저장한 우주</h3>
        {saves.length === 0 ? (
          <p className="mt-1 text-sm">아직 없어요. 마음에 드는 순간에 저장을 눌러 보세요.</p>
        ) : (
          <ul className="mt-1.5 space-y-1.5">
            {saves.map((save) => (
              <li key={save.id} className="flex items-center gap-2 rounded-control bg-white/5 p-1.5">
                {editing?.id === save.id ? (
                  <form
                    className="flex min-w-0 flex-1 items-center gap-1"
                    onSubmit={(event) => {
                      event.preventDefault();
                      renameSave(save.id, editing.name.trim() || save.universe.name);
                      setEditing(null);
                      setSaves(listSaves());
                    }}
                  >
                    <input
                      autoFocus
                      value={editing.name}
                      maxLength={24}
                      aria-label="새 이름"
                      onChange={(event) => setEditing({ id: save.id, name: event.target.value })}
                      onKeyDown={(event) => {
                        if (event.key !== "Escape") return;
                        event.stopPropagation();
                        setEditing(null);
                      }}
                      className="min-h-11 min-w-0 flex-1 rounded-control border border-white/30 bg-transparent px-3 text-base"
                    />
                    <IconButton label="이름 저장" type="submit">
                      <Check aria-hidden="true" />
                    </IconButton>
                  </form>
                ) : (
                  <>
                    <button type="button" onClick={() => onOpen(save.universe)} className="flex min-w-0 flex-1 items-center gap-2.5 rounded-lg text-left">
                      {save.picture && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={save.picture} alt="" className="h-11 w-[70px] shrink-0 rounded-lg object-cover" />
                      )}
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-bold">{save.universe.name}</span>
                        <span className="block text-xs text-[#AEB9DB]">천체 {save.universe.bodies.length}개</span>
                      </span>
                    </button>
                    <IconButton label={`${save.universe.name} 이름 바꾸기`} onClick={() => setEditing({ id: save.id, name: save.universe.name })}>
                      <Pencil aria-hidden="true" />
                    </IconButton>
                    <IconButton
                      label={`${save.universe.name} 지우기`}
                      onClick={() => {
                        removeSave(save.id);
                        setSaves(listSaves());
                      }}
                    >
                      <Trash2 aria-hidden="true" />
                    </IconButton>
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

export function SettingsPanel({
  session,
  quality,
  showNumbers,
  onQuality,
  onNumbers,
  onMusic,
  onClose,
}: {
  session: GravitySession;
  quality: "auto" | "0" | "1" | "2";
  showNumbers: boolean;
  onQuality: (value: "auto" | "0" | "1" | "2") => void;
  onNumbers: (value: boolean) => void;
  onMusic: (value: number) => void;
  onClose: () => void;
}) {
  const [tilt, setTilt] = useState(() => session.tilt);
  return (
    <div>
      <PanelHead title="설정" onClose={onClose} />
      <div className="px-4 pb-4">
        <fieldset>
          <legend className="text-[13px] text-[#AEB9DB]">화질</legend>
          <div className="mt-1 grid grid-cols-4 gap-1 rounded-control bg-white/5 p-1">
            {(
              [
                ["auto", "자동"],
                ["0", "낮음"],
                ["1", "보통"],
                ["2", "높음"],
              ] as const
            ).map(([value, label]) => (
              <label
                key={value}
                className="flex min-h-10 cursor-pointer items-center justify-center rounded-lg text-sm font-semibold has-[:checked]:bg-[#8AA8FF] has-[:checked]:text-[#0B1020] has-[:focus-visible]:outline has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-lime"
              >
                <input type="radio" name="gravity-quality" value={value} checked={quality === value} onChange={() => onQuality(value)} className="sr-only" />
                {label}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="mt-3">
          <Range
            label="보는 각도"
            min={0}
            max={1.2}
            value={tilt}
            ends={["바로 위에서", "비스듬히"]}
            onChange={(value) => {
              setTilt(value);
              session.setTilt(value);
            }}
          />
        </div>
        <MixRanges onMusic={onMusic} />
        <Toggle label="계산 정보 보기" checked={showNumbers} onChange={onNumbers} />
        <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 border-t border-white/10 pt-3 text-[13px] leading-[1.8]">
          {(
            [
              ["스페이스", "멈추기, 움직이기"],
              ["1~9", "천체 고르기"],
              ["Delete", "고른 천체 지우기"],
              ["Esc", "취소, 고르기 해제"],
              ["F", "고른 천체 따라가기"],
              ["+ -", "확대, 축소"],
              ["방향키", "화면 옮기기"],
              ["오른쪽 끌기", "보는 각도 돌리기"],
              ["Shift 끌기", "화면 옮기기"],
            ] as const
          ).map(([key, action]) => (
            <div key={key} className="contents">
              <dt className="font-semibold">{key}</dt>
              <dd className="text-right text-[#AEB9DB]">{action}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}

/** 물리엔진이 얼마나 정확히 도는지 바로 보는 창. */
export function NumbersPanel({ session }: { session: GravitySession }) {
  const [value, setValue] = useState<Debug | null>(null);
  useEffect(() => {
    const read = () => setValue(session.debug());
    read();
    const timer = setInterval(read, 400);
    return () => clearInterval(timer);
  }, [session]);
  if (!value) return null;
  const rows: [string, string][] = [
    ["초당 화면", value.fps.toFixed(0)],
    ["물리 단계", `${value.steps}번, ${value.cost.toFixed(1)}ms`],
    ["그리기 호출", String(value.calls)],
    ["전체 에너지", number(value.energy)],
    ["에너지 변화", `${(value.drift * 100).toExponential(1)}%`],
    ["운동량", `${number(value.momentumX)}, ${number(value.momentumY)}`],
    ["각운동량", number(value.angular)],
  ];
  return (
    <dl className="pointer-events-none grid grid-cols-[auto_1fr] gap-x-3 rounded-control bg-[#03050B]/70 px-3 py-2 text-xs leading-[1.7]">
      {rows.map(([term, text]) => (
        <div key={term} className="contents">
          <dt className="text-[#AEB9DB]">{term}</dt>
          <dd className="text-right font-semibold tabular-nums">{text}</dd>
        </div>
      ))}
    </dl>
  );
}

/** 천체 종류를 고르는 줄. */
export function Palette({
  tool,
  kinds,
  portraits,
  onPick,
}: {
  tool: BodyKind | null;
  kinds: readonly BodyKind[] | null;
  portraits: Partial<Record<BodyKind, string>>;
  onPick: (kind: BodyKind | null) => void;
}) {
  return (
    <div role="group" aria-label="만들 천체" className={cn("flex gap-0.5 overflow-x-auto overscroll-x-contain p-1 [scrollbar-width:none]", kinds && "justify-center")}>
      <button
        type="button"
        aria-pressed={tool === null}
        disabled={kinds !== null}
        onClick={() => onPick(null)}
        className={cn(
          "flex h-[68px] w-[58px] shrink-0 flex-col items-center justify-end gap-1 rounded-control pb-1.5 text-xs font-semibold hover:bg-white/10 disabled:hidden",
          tool === null && "bg-[#8AA8FF]/20 text-[#C5D3FF]",
        )}
      >
        <Crosshair className="mb-2 size-6" aria-hidden="true" />
        고르기
      </button>
      {KIND_INFO.filter(({ kind }) => !kinds || kinds.includes(kind)).map(({ kind, label }) => (
        <button
          key={kind}
          type="button"
          aria-pressed={tool === kind}
          onClick={() => onPick(kind)}
          className={cn(
            "flex h-[68px] w-[62px] shrink-0 flex-col items-center justify-end gap-0.5 rounded-control pb-1.5 text-xs font-semibold hover:bg-white/10",
            tool === kind && "bg-[#8AA8FF]/20 text-[#C5D3FF] ring-1 ring-inset ring-[#8AA8FF]/60",
          )}
        >
          {portraits[kind] ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={portraits[kind]} alt="" className="size-10 rounded-full" draggable={false} />
          ) : (
            <span className="size-10 rounded-full bg-white/10" aria-hidden="true" />
          )}
          <span className="whitespace-nowrap">{label}</span>
        </button>
      ))}
    </div>
  );
}
