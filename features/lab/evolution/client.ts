import type { Creature } from "@/engines/evolution/creature";
import type { Checkpoint, Generation, Plan } from "@/engines/evolution/evolution";
import type { Score } from "@/engines/evolution/fitness";
import type { Settings } from "@/engines/evolution/ga";
import type { Environment } from "@/engines/evolution/terrain";

export interface Trial {
  creature: Creature;
  genes: number[];
  environment: Environment;
  seconds: number;
  budget?: number;
}
export type ToWorker =
  | { type: "open"; id: number; plan: Plan; from?: Checkpoint }
  | { type: "advance"; id: number; count: number; favorite?: number }
  | { type: "stop"; id: number }
  | { type: "tune"; id: number; settings: Settings }
  | { type: "trial"; token: number; runs: Trial[] };

export interface Cohort {
  record: Generation;
  genes: Float64Array;
  parents: Uint16Array;
  scores: Score[];
  checkpoint: Checkpoint;
}
export type FromWorker =
  | ({ type: "cohort"; id: number } & Cohort)
  | { type: "progress"; id: number; record: Generation; left: number }
  | { type: "trial"; token: number; results: Score[] }
  | { type: "failed"; message: string };

export interface ClientEvents {
  onCohort(cohort: Cohort): void;
  onProgress(record: Generation, left: number): void;
  onFailed(): void;
}

/** Worker와 주고받는 말. 새 실험을 열면 옛 실험의 대답은 버린다. */
export function createClient({ onCohort, onProgress, onFailed }: ClientEvents) {
  const worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
  const waiting = new Map<number, { resolve: (scores: Score[]) => void; reject: (reason: Error) => void }>();
  let id = 0;
  let token = 0;
  const send = (message: ToWorker) => worker.postMessage(message);
  worker.onmessage = ({ data }: MessageEvent<FromWorker>) => {
    if (data.type === "trial") {
      waiting.get(data.token)?.resolve(data.results);
      waiting.delete(data.token);
    } else if (data.type === "failed") onFailed();
    else if (data.id !== id) return;
    else if (data.type === "cohort") onCohort(data);
    else onProgress(data.record, data.left);
  };
  worker.onerror = onFailed;
  return {
    open(plan: Plan, from?: Checkpoint) {
      send({ type: "open", id: ++id, plan, from });
    },
    advance: (count: number, favorite = -1) => send({ type: "advance", id, count, favorite }),
    stop: () => send({ type: "stop", id }),
    tune: (settings: Settings) => send({ type: "tune", id, settings }),
    trial: (runs: Trial[]) =>
      new Promise<Score[]>((resolve, reject) => {
        waiting.set(++token, { resolve, reject });
        send({ type: "trial", token, runs });
      }),
    dispose() {
      worker.terminate();
      waiting.forEach(({ reject }) => reject(new Error("closed")));
      waiting.clear();
    },
  };
}
