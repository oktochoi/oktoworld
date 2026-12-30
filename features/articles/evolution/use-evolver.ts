"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Creature } from "@/engines/evolution/creature";
import { DEFAULTS, breed, randomGenes, type Settings } from "@/engines/evolution/ga";
import { Body, STEP } from "@/engines/evolution/physics";
import { createRandom, type Random } from "@/engines/random";
import { EARTH, createTerrain } from "@/engines/evolution/terrain";

export type Metric = "distance" | "path" | "peak" | "high";
export interface Round {
  best: number;
  mean: number;
  /** 1등이 실제로 나아간 거리. */
  distance: number;
}
const FLAT = createTerrain(EARTH);
const SECONDS = 12;
const STEPS = Math.round(SECONDS / STEP);
const SMALL: Settings = { ...DEFAULTS, population: 24 };

function measure(body: Body, genes: Float64Array, offset: number, metric: Metric) {
  body.reset(genes, offset);
  let path = 0;
  let peak = 0;
  let high = 0;
  for (let i = 0; i < STEPS; i++) {
    const x = body.centerX;
    const y = body.centerY;
    body.step();
    if (metric === "distance") continue;
    const d = Math.hypot(body.centerX - x, body.centerY - y);
    path += d;
    peak = Math.max(peak, d / STEP);
    high = Math.max(high, body.centerY);
  }
  if (body.broken) return { score: -1000, distance: 0 };
  return { score: { distance: body.distance, path, peak, high }[metric], distance: body.distance };
}

/** 글 안에서 도는 작은 진화. 화면이 멈추지 않게 한 장면에 몇 마리씩만 잰다. */
export function useEvolver(creature: Creature, metric: Metric, seed: number, settings: Settings = SMALL) {
  const [rounds, setRounds] = useState<Round[]>([]);
  const [champion, setChampion] = useState<number[] | null>(null);
  const [left, setLeft] = useState(0);
  const state = useRef<{ genes: Float64Array; random: Random; body: Body; at: number; scores: { score: number; distance: number }[] } | null>(null);
  const size = creature.muscles.length * 3;

  useEffect(() => {
    const random = createRandom(seed);
    state.current = { genes: randomGenes(settings.population, size, random), random, body: new Body(creature, FLAT, { gravity: EARTH.gravity }), at: 0, scores: [] };
    setRounds([]);
    setChampion(null);
    setLeft(1);
    // 설정은 처음 값만 쓴다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [creature, metric, seed]);

  useEffect(() => {
    if (left <= 0) return;
    let frame = 0;
    const tick = () => {
      const now = state.current;
      if (!now) return;
      const began = performance.now();
      const count = now.genes.length / size;
      while (now.at < count && performance.now() - began < 9) now.scores.push(measure(now.body, now.genes, now.at++ * size, metric));
      if (now.at < count) {
        frame = requestAnimationFrame(tick);
        return;
      }
      const fitness = now.scores.map(({ score }) => score);
      const top = fitness.indexOf(Math.max(...fitness));
      const alive = fitness.filter((value) => value > -999);
      setChampion(Array.from(now.genes.subarray(top * size, (top + 1) * size)));
      // 갱신 함수는 나중에 불리므로 비우기 전의 값을 먼저 꺼내 둔다.
      const round = { best: fitness[top], mean: alive.reduce((a, b) => a + b, 0) / Math.max(1, alive.length), distance: now.scores[top].distance };
      setRounds((previous) => [...previous, round]);
      now.genes = breed(now.genes, fitness, settings.population, settings, 0, now.random).genes;
      now.at = 0;
      now.scores = [];
      setLeft((value) => value - 1);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [left, metric, settings, size]);

  const grow = useCallback((count: number) => setLeft((value) => value + count), []);
  return { rounds, champion, busy: left > 0, grow };
}
