import { Hand, OctagonAlert, Eye, Footprints, ShieldAlert, ZapOff } from "lucide-react";
import { cn } from "@/lib/utils";
import { multiplier, type GameState, type Phase } from "./controller";
import { MissionFigure, hasFigure } from "./mission-figure";
import { MISSION_TEXT, stepOf, type Mission } from "./missions";

/** 매 프레임 바뀌는 막대. React를 거치지 않고 직접 그린다. */
export interface GaugeRefs {
  effort: React.RefObject<HTMLDivElement | null>;
  suspicion: React.RefObject<HTMLDivElement | null>;
  mission: React.RefObject<HTMLDivElement | null>;
}

const EDGE: Partial<Record<Phase, string>> = {
  WARNING: "shadow-[inset_0_0_90px_rgb(255_209_102/0.55)]",
  FREEZE: "shadow-[inset_0_0_110px_rgb(255_64_94/0.6)]",
  MISSION: "shadow-[inset_0_0_80px_rgb(82_184_255/0.4)]",
};

const KEY_NAMES = { left: "왼손", both: "두 손", right: "오른손" };

function missionGauge(mission: Mission | null, progress: number) {
  if (mission?.steps) return `${stepOf(mission, progress)} / ${mission.steps}`;
  return mission?.kind === "still" ? "멈춤 유지" : "자세 유지";
}

function instruction(state: GameState, keys: boolean) {
  const { phase, scan, mission } = state;
  if (phase === "MOVE") {
    return { Icon: Footprints, tone: "text-[#42F5A7]", text: keys ? "누르고 있으면 나아가요" : "몸을 움직이세요" };
  }
  if (phase === "WARNING") return { Icon: OctagonAlert, tone: "text-[#FFD166]", text: "곧 봅니다. 멈추세요!" };
  if (phase === "FREEZE") return { Icon: Eye, tone: "text-[#FF8096]", text: "절대 움직이지 마!" };
  if (phase === "MISSION" && mission) {
    return { Icon: Hand, tone: "text-[#8AD0FF]", text: keys && mission.kind === "code" ? "순서대로 누르세요" : MISSION_TEXT[mission.kind] };
  }
  if (phase === "BLACKOUT") {
    if (scan === "on") return { Icon: Eye, tone: "text-[#FF8096]", text: "절대 움직이지 마!" };
    if (scan === "cue") return { Icon: OctagonAlert, tone: "text-[#FFD166]", text: "빛이 와요. 멈추세요!" };
    return { Icon: ZapOff, tone: "text-white", text: "정전이에요. 지금 움직이세요" };
  }
  return null;
}

export function Hud({
  state,
  keys,
  gauges,
}: {
  state: GameState;
  keys: boolean;
  gauges: GaugeRefs;
}) {
  const { phase, sector, sectorLength, position, timeLeftMs, strikes, allowed } = state;
  const seconds = Math.ceil(timeLeftMs / 1000);
  const left = Math.max(0, Math.ceil(sectorLength - position));
  const guide = instruction(state, keys);
  const watched = phase === "FREEZE" || state.scan === "on";
  const edge =
    EDGE[state.scan === "on" ? "FREEZE" : state.scan === "cue" ? "WARNING" : phase];

  return (
    <div className="pointer-events-none absolute inset-0 z-10 tabular-nums">
      <div
        aria-hidden="true"
        className={cn("absolute inset-0 transition-shadow duration-200", edge)}
      />

      <div className="absolute left-4 top-3 w-36 sm:left-5 sm:w-48">
        <p className="flex items-baseline justify-between text-sm">
          <span className="font-bold">{sector}구역</span>
          <span>
            {state.difficulty === "endless"
              ? `${Math.floor(state.distance)}m`
              : `문까지 ${left}m`}
          </span>
        </p>
        <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/20">
          <div
            className="h-full origin-left bg-[#42F5A7]"
            style={{ transform: `scaleX(${Math.min(1, position / sectorLength)})` }}
          />
        </div>
        <p
          role="img"
          aria-label={`들켜도 되는 횟수 ${Math.max(0, allowed - strikes)}번 남음`}
          className="mt-2 flex items-center gap-1"
        >
          {Array.from({ length: allowed }, (_, index) => (
            <ShieldAlert
              key={index}
              className={cn(
                "size-[18px]",
                index < allowed - strikes ? "text-white" : "text-white/25",
              )}
            />
          ))}
          {state.streak > 1 && (
            <span className="ml-1.5 text-sm font-bold text-[#FFD166]">
              연속 {state.streak} ×{multiplier(state.streak).toFixed(1)}
            </span>
          )}
        </p>
      </div>

      {Number.isFinite(timeLeftMs) && (
        <p
          aria-label={`남은 시간 ${seconds}초`}
          className={cn(
            "absolute inset-x-0 top-14 text-center text-2xl font-extrabold sm:top-2.5",
            seconds <= 10 && "text-[#FF8096]",
          )}
        >
          {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
        </p>
      )}

      {phase === "COUNTDOWN" && (
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <p className="text-lg font-bold">
            {sector > 1 && state.position === 0 ? `${sector}구역으로 들어갑니다` : "준비하세요"}
          </p>
          <p role="status" className="text-[96px] font-extrabold leading-none">
            {Math.max(1, Math.ceil(state.phaseLeftMs / 1000))}
          </p>
        </div>
      )}

      {phase === "CLEAR" && (
        <div className="absolute inset-x-4 top-[18%] mx-auto max-w-[360px] rounded-cover bg-[#090D14]/80 px-5 py-4 text-center">
          <p role="status" className="text-[34px] font-extrabold leading-tight md:text-[44px]">
            {sector}구역 탈출!
          </p>
          <p className="mt-1">다음 구역은 조금 더 까다로워요</p>
        </div>
      )}

      {guide && (
        <div className="absolute inset-x-0 bottom-0 flex flex-col items-center px-4 pb-4">
          {phase === "MISSION" && state.mission && (
            <MissionFigure
              kind={state.mission.kind}
              className={cn("mb-2 size-28 rounded-cover bg-[#090D14]/70 p-2 sm:size-36", keys && "mb-[72px]")}
            />
          )}
          <p
            role="status"
            className="flex items-center gap-2 rounded-t-control bg-[#090D14]/85 px-4 pb-1 pt-2.5 text-center text-lg font-extrabold leading-snug md:text-xl"
          >
            {!(phase === "MISSION" && state.mission && hasFigure(state.mission.kind)) && (
              <guide.Icon className={cn("size-6 shrink-0", guide.tone)} aria-hidden="true" />
            )}
            {guide.text}
          </p>
          {phase === "MISSION" && state.mission && keys && state.mission.kind === "code" && (
            <ol className="flex gap-1.5 bg-[#090D14]/85 px-4 py-1.5 font-bold">
              {state.mission.keys.map((pose, index) => (
                <li
                  key={index}
                  className={cn(
                    "rounded-control border border-[#52B8FF] px-2.5 py-1",
                    index < stepOf(state.mission!, state.missionProgress) && "bg-[#52B8FF] text-ink",
                  )}
                >
                  {KEY_NAMES[pose]}
                </li>
              ))}
            </ol>
          )}
          <div aria-hidden="true" className="w-full max-w-[340px] rounded-control bg-[#090D14]/85 px-4 pb-3.5 pt-2 text-[13px]">
            <div className="flex justify-between text-white/85">
              <span>
                {phase === "MISSION" ? missionGauge(state.mission, state.missionProgress) : watched ? "들킬 위험" : "움직임"}
              </span>
              <span>{Math.round(state.score).toLocaleString("ko-KR")}점</span>
            </div>
            <div className="relative mt-1 h-3 overflow-hidden rounded-full bg-white/20">
              <div
                ref={gauges.effort}
                className={cn(
                  "absolute inset-0 origin-left scale-x-0 bg-[#42F5A7]",
                  (watched || phase === "MISSION") && "hidden",
                )}
              />
              <div
                ref={gauges.suspicion}
                className={cn("absolute inset-0 origin-left scale-x-0 bg-[#FF405E]", !watched && "hidden")}
              />
              <div
                ref={gauges.mission}
                className={cn(
                  "absolute inset-0 origin-left scale-x-0 bg-[#52B8FF]",
                  phase !== "MISSION" && "hidden",
                )}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
