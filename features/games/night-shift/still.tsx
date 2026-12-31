"use client";

import { ANOMALIES, SPECIALS, type CameraId, type Effect, type SpecialId } from "@/engines/night/anomalies";
import { catalogs, type Theme } from "@/engines/night/themes";
import { cn } from "@/lib/utils";
import { patchFor,src } from "./film";

export interface Subject {
  theme?:Theme;
  camera: CameraId;
  frame: string | null;
  effect: Effect | null;
  name: string;
  note: string;
}
/** 기록과 도감에 적힌 이름표에서 그림을 찾는다. */
export function subject(id: string, camera?: CameraId, frame?: string | null,theme:Theme="lab"): Subject {
  if (id.startsWith("special/")) {
    const key = id.slice(8) as SpecialId;
    const { name, note } = SPECIALS[key];
    return { theme,camera: key === "cam09" ? "unknown" : "lobby", frame: key === "dolls" ? "doll" : key === "cam09" ? "someone" : null, effect: null, name, note:theme!=="lab"&&key==="cam09"?"보조 회선의 이름이 사라졌다":note };
  }
  const a = catalogs[theme].byId.get(id) ?? ANOMALIES[0];
  const last = a.progressionStages[a.progressionStages.length - 1];
  const stage = frame ? a.progressionStages.find((s) => s.frame === frame && (!s.camera||s.camera===camera)) : a.severity === 3 ? a.progressionStages[a.progressionStages.length - 2] : last;
  const home = a.cameraId === "any" ? (camera ?? "hallway") : a.cameraId;
  return { theme,camera: stage?.camera ?? (a.cameraId === "any" ? home : a.cameraId), frame: stage?.frame ?? null, effect: a.visualEffect === "patch" ? null : a.visualEffect, name: a.name, note: a.note };
}

const LOOK: Partial<Record<Effect, React.CSSProperties>> = {
  mirror: { transform: "scaleX(-1)" },
  flip: { transform: "scaleY(-1)" },
  negative: { filter: "invert(1)" },
  tilt: { transform: "rotate(11deg) scale(1.3)" },
  zoom: { transform: "scale(1.6)" },
  pulse: { filter: "brightness(.35)" },
  static: { filter: "contrast(1.6) saturate(.2)" },
  freeze: { filter: "grayscale(.7)" },
};

/** 게임과 같은 그림으로 정상 모습과 달라진 모습을 보여 준다. zoom이면 달라진 곳을 크게. */
export function Still({ of, normal, zoom, mark, className }: { of: Subject; normal?: boolean; zoom?: boolean; mark?: boolean; className?: string }) {
  const patch = of.frame ? patchFor(of.theme??"lab",of.camera,of.frame) : undefined;
  const focus = patch?.focus;
  let view: React.CSSProperties = {};
  if (zoom && focus) {
    const [x, y, w, h] = focus;
    const k = Math.min(4, Math.max(1, 0.62 / Math.max(w, h)));
    // 화면 밖이 드러나지 않게 가운데를 안쪽으로 묶는다.
    const cx = Math.min(1 - 0.5 / k, Math.max(0.5 / k, x + w / 2));
    const cy = Math.min(1 - 0.5 / k, Math.max(0.5 / k, y + h / 2));
    view = { transform: `translate(${(0.5 - cx * k) * 100}%, ${(0.5 - cy * k) * 100}%) scale(${k})`, transformOrigin: "0 0" };
  }
  return (
    <div className={cn("relative aspect-video overflow-hidden bg-black", className)}>
      <div className="absolute inset-0" style={view}>
        <div className="absolute inset-0" style={!normal && of.effect ? LOOK[of.effect] : undefined}>
          {/* 크기가 정해진 정적 그림이고 이미 WebP로 줄여 두었다. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={src(of.camera, "base",of.theme)} alt="" loading="lazy" decoding="async" className="absolute inset-0 size-full" />
          {!normal && patch && of.frame && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={src(of.camera, of.frame,of.theme)} alt="" loading="lazy" decoding="async" className="absolute max-w-none" style={{ left: `${patch.box[0] * 100}%`, top: `${patch.box[1] * 100}%`, width: `${patch.box[2] * 100}%`, height: `${patch.box[3] * 100}%` }} />
          )}
        </div>
        {mark && focus && focus[2] < 0.7 && (
          <span aria-hidden="true" className="absolute rounded-[40%] border-2 border-[#E6AD59]" style={{ left: `${Math.max(0, focus[0] - 0.012) * 100}%`, top: `${Math.max(0, focus[1] - 0.02) * 100}%`, width: `${(focus[2] + 0.024) * 100}%`, height: `${(focus[3] + 0.04) * 100}%` }} />
        )}
      </div>
    </div>
  );
}
