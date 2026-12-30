"use client";

import { useEffect, useRef } from "react";
import type { Creature } from "@/engines/evolution/creature";
import { Body, STEP } from "@/engines/evolution/physics";
import { EARTH, createTerrain } from "@/engines/evolution/terrain";
import { drawCreature, headOf } from "@/features/lab/evolution/draw/creature";
import { drawGround, drawShadow, drawTag, drawWall, meters, toScreen, worldSpace, type Camera, type Frame } from "@/features/lab/evolution/draw/stage";
import { useLoop } from "@/features/articles/gravity/plot";
import { cn } from "@/lib/utils";

const FLAT = createTerrain(EARTH);

/** 유전자 하나로 달리는 생명체. 게임과 같은 물리로 실제로 계산한다. */
export function Track({
  label,
  creature,
  genes,
  running = true,
  seconds = 12,
  wide = 5,
  className,
  onTick,
}: {
  label: string;
  creature: Creature;
  genes: readonly number[];
  running?: boolean;
  seconds?: number;
  /** 화면에 담는 너비(m). */
  wide?: number;
  className?: string;
  onTick?: (body: Body) => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const body = useRef<Body | null>(null);
  const camera = useRef<Camera>({ x: 0.5, y: 0, scale: 100 });
  const owed = useRef(0);

  useEffect(() => {
    body.current = new Body(creature, FLAT, { gravity: EARTH.gravity });
  }, [creature]);
  useEffect(() => {
    body.current?.reset(genes);
    owed.current = 0;
    camera.current.x = 0.5;
    paint();
    // paint는 언제나 최신 ref를 읽는다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [genes, creature]);

  const paint = () => {
    const element = canvas.current;
    const now = body.current;
    const context = element?.getContext("2d", { alpha: false });
    if (!element || !now || !context) return;
    const ratio = Math.min(2, devicePixelRatio || 1);
    const width = element.clientWidth;
    const height = element.clientHeight;
    if (!width) return;
    if (element.width !== Math.round(width * ratio)) {
      element.width = Math.round(width * ratio);
      element.height = Math.round(height * ratio);
    }
    const frame: Frame = { width, height, ratio, originX: width / 2, originY: height * 0.78 };
    const cam = camera.current;
    cam.scale = Math.min(width / Math.min(wide, width / 90), height / 2.1);
    drawWall(context, cam, frame, EARTH);
    drawGround(context, cam, frame, FLAT, EARTH);
    drawShadow(context, cam, frame, FLAT, creature, now);
    worldSpace(context, cam, frame);
    const head = headOf(creature);
    drawCreature(context, creature, now, { hue: creature.hue, lookX: Math.max(-1, Math.min(1, now.vx[head] * 0.4)) });
    const [x] = toScreen(cam, frame, now.centerX, 0);
    const [, y] = toScreen(cam, frame, 0, Math.max(...now.y) + 0.2);
    drawTag(context, frame, x, Math.max(26, y), meters(now.distance));
  };

  const host = useLoop(running, (dt) => {
    const now = body.current;
    if (!now) return;
    owed.current += dt;
    for (; owed.current >= STEP; owed.current -= STEP) if (now.time < seconds) now.step();
    camera.current.x += (Math.max(0.5, now.centerX) - camera.current.x) * 0.08;
    if (now.centerX < -1) camera.current.x += (now.centerX - camera.current.x) * 0.1;
    // 끝까지 달렸으면 잠깐 멈췄다가 처음부터 다시 달린다.
    if (now.time >= seconds) {
      now.time += dt;
      if (now.time > seconds + 1.2) {
        now.reset(genes);
        camera.current.x = 0.5;
      }
    }
    paint();
    onTick?.(now);
  });

  return (
    <div ref={host}>
      <canvas ref={canvas} role="img" aria-label={label} className={cn("block h-56 w-full rounded-control bg-paper sm:h-64", className)} />
    </div>
  );
}
