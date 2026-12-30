import { useEffect, useState } from "react";
import type { CameraId } from "@/engines/night/anomalies";
import { SCENES } from "@/engines/night/scenes";
import { src } from "@/features/games/night-shift/film";

/** 글에서 고를 수 있는 장면. 크고 뚜렷한 것부터 거의 안 보이는 것까지. */
export const PICKS = [
  { id: "chair", room: "lobby", frame: "chair-door", name: "로비, 자리를 옮긴 의자" },
  { id: "notice", room: "lobby", frame: "notice-stay", name: "로비, 글자가 바뀐 안내문" },
  { id: "bench", room: "lobby", frame: "bench-gone", name: "로비, 없어진 대기 의자" },
  { id: "extinguisher", room: "hallway", frame: "extinguisher-gone", name: "복도, 없어진 소화기" },
  { id: "exit", room: "hallway", frame: "exit-text", name: "복도, 바뀐 비상구 글자" },
  { id: "photo", room: "office", frame: "photo-empty", name: "사무실, 비어 버린 단체 사진" },
  { id: "table", room: "cafeteria", frame: "table-gone", name: "식당, 없어진 탁자" },
  { id: "pillar", room: "parking", frame: "pillar-gone", name: "주차장, 없어진 기둥" },
  { id: "suit", room: "laboratory", frame: "suit-gone", name: "실험실, 없어진 보호복" },
  { id: "mannequin", room: "storage", frame: "mannequin-turn", name: "창고, 돌아선 마네킹" },
] as const satisfies readonly { id: string; room: CameraId; frame: string; name: string }[];
export type Pick = (typeof PICKS)[number];

const read = (url: string) =>
  new Promise<HTMLImageElement>((done, fail) => {
    const image = new Image();
    image.onload = () => done(image);
    image.onerror = () => fail(new Error(url));
    image.src = url;
  });

export interface Pair {
  pick: Pick;
  before: HTMLCanvasElement;
  after: HTMLCanvasElement;
}
/** 게임이 쓰는 파일로 정상 장면과 달라진 장면을 만든다. 체험을 시작한 뒤에만 내려받는다. */
export function usePair(pick: Pick | null, width: number, height: number) {
  const [state, setState] = useState<{ pair: Pair | null; failed: boolean }>({ pair: null, failed: false });
  useEffect(() => {
    if (!pick) return;
    let alive = true;
    Promise.all([read(src(pick.room, "base")), read(src(pick.room, pick.frame))]).then(
      ([base, patch]) => {
        if (!alive) return;
        const [before, after] = [0, 1].map((changed) => {
          const canvas = document.createElement("canvas");
          canvas.width = width;
          canvas.height = height;
          const context = canvas.getContext("2d", { willReadFrequently: true })!;
          context.imageSmoothingQuality = "high";
          context.drawImage(base, 0, 0, width, height);
          if (changed) {
            const [x, y, w, h] = SCENES[pick.room].patches[pick.frame].box;
            context.drawImage(patch, x * width, y * height, w * width, h * height);
          }
          return canvas;
        });
        setState({ pair: { pick, before, after }, failed: false });
      },
      () => alive && setState({ pair: null, failed: true }),
    );
    return () => {
      alive = false;
    };
  }, [pick, width, height]);
  return { pair: state.pair?.pick === pick ? state.pair : null, failed: state.failed };
}
