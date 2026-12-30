import type { Creature } from "@/engines/evolution/creature";
import { Body, STEP } from "@/engines/evolution/physics";
import { createTerrain, type Environment, type Terrain } from "@/engines/evolution/terrain";

export const MAX_RACERS = 6;
export const RACE_SECONDS = 15;

export interface Entrant {
  key: string;
  label: string;
  creature: Creature;
  genes: number[];
}
export interface Racer extends Entrant {
  body: Body;
  hue: number;
  /** 끝난 뒤의 등수. 1부터. */
  place: number;
}
export interface Race {
  racers: Racer[];
  environment: Environment;
  terrain: Terrain;
  phase: "ready" | "run" | "done";
  /** 출발까지 남은 시간(초). */
  countdown: number;
  steps: number;
}

/** 저마다 자기 레인에서 달린다. 바닥, 중력, 출발 자리, 시간이 모두 같다. */
export function createRace(entrants: Entrant[], environment: Environment, hueOf: (entrant: Entrant) => number): Race {
  const terrain = createTerrain(environment);
  return {
    racers: entrants.slice(0, MAX_RACERS).map((entrant) => {
      const body = new Body(entrant.creature, terrain, { gravity: environment.gravity });
      body.reset(entrant.genes);
      return { ...entrant, body, hue: hueOf(entrant), place: 0 };
    }),
    environment,
    terrain,
    phase: "ready",
    countdown: 3,
    steps: 0,
  };
}
export const RACE_STEPS = Math.round(RACE_SECONDS / STEP);

export function finishRace(race: Race) {
  race.phase = "done";
  const distance = ({ body }: Racer) => (body.broken ? -Infinity : body.distance);
  // 똑같이 갔으면 같은 등수다.
  for (const racer of race.racers) racer.place = 1 + race.racers.filter((other) => distance(other) > distance(racer) + 0.005).length;
}
