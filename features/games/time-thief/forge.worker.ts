import { stage } from "@/engines/heist/endless";
import type { Kit } from "@/engines/heist/tuning";

/** 판을 짜고 풀어 보는 일은 많게는 1초가 걸리므로 화면과 다른 곳에서 한다. */
self.onmessage = ({ data }: MessageEvent<{ id: number; seed: number; depth: number; kit: Kit; energy: number }>) => {
  const { level, rooms, tries } = stage(data.seed, data.depth, data.kit, data.energy);
  self.postMessage({ id: data.id, level, rooms, tries });
};
