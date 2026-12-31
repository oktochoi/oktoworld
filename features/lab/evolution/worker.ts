/// <reference lib="webworker" />
import { createEvolution, type Evolution } from "@/engines/evolution/evolution";
import { evaluate } from "@/engines/evolution/fitness";
import { Body } from "@/engines/evolution/physics";
import { createTerrain } from "@/engines/evolution/terrain";
import type { FromWorker, ToWorker } from "./client";

/** 진화는 모두 여기서 한다. 화면은 여기서 받은 유전자를 같은 물리로 다시 움직여 보여 줄 뿐이다. */
const post = (message: FromWorker) => self.postMessage(message);
let evolution: Evolution | null = null;
let current = 0;
/** 앞으로 낳을 세대 수. 0이면 쉰다. */
let left = 0;
/** 다음 한 세대에만 쓰는, 사람이 고른 부모. */
let favorite = -1;
let busy = false;

// 한 세대가 끝날 때마다 자리를 비워야 멈추라는 말을 들을 수 있다. setTimeout은 4ms씩 늦어진다.
const channel = new MessageChannel();
let wake: (() => void) | null = null;
channel.port1.onmessage = () => wake?.();
const breathe = () =>
  new Promise<void>((resolve) => {
    wake = resolve;
    channel.port2.postMessage(0);
  });

function cohort() {
  if (!evolution) return;
  post({
    type: "cohort",
    id: current,
    record: evolution.summary(),
    genes: evolution.genes.slice(),
    parents: evolution.parents.slice(),
    scores: evolution.evaluate(),
    checkpoint: evolution.checkpoint(),
  });
}

async function run() {
  if (busy) return;
  busy = true;
  try {
    while (left > 0 && evolution) {
      const running = evolution;
      running.advance(favorite);
      favorite = -1;
      const record = running.summary();
      left--;
      if (left > 0) post({ type: "progress", id: current, record, left });
      else cohort();
      await breathe();
      if (running !== evolution) break;
    }
  } finally {
    busy = false;
  }
  if (left > 0) void run();
}

self.onmessage = ({ data }: MessageEvent<ToWorker>) => {
  try {
    if (data.type === "open") {
      left = 0;
      favorite = -1;
      current = data.id;
      evolution = createEvolution(data.plan, data.from);
      cohort();
    } else if (data.type === "trial") {
      const results = data.runs.map(({ creature, genes, environment, seconds, budget }) => {
        const body = new Body(creature, createTerrain(environment), { gravity: environment.gravity, budget });
        return evaluate(body, genes, 0, seconds, { distance: 1, energy: 0, stability: 0 }, environment.gravity);
      });
      post({ type: "trial", token: data.token, results });
    } else if (data.id !== current) return;
    else if (data.type === "advance") {
      left += data.count;
      favorite = data.favorite ?? -1;
      void run();
    } else if (data.type === "stop") {
      // 하던 세대까지만 마치고 그 세대를 보여 준다.
      if (left > 0) {
        left = 0;
        cohort();
      }
    } else if (data.type === "tune") evolution?.tune(data.settings);
  } catch (reason) {
    post({ type: "failed", message: reason instanceof Error ? reason.message : String(reason) });
  }
};
