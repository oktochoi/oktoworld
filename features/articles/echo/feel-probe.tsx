"use client";

import { useEffect, useRef, useState } from "react";
import { DT, MOVE } from "@/engines/echo/rules";
import { Puppet, drawEcho, drawPlayer, type Mood } from "@/features/games/echo/draw/jelly";
import { Sparks } from "@/features/games/echo/draw/sparks";
import { Action, Lab, useLoop } from "@/features/articles/gravity/plot";
import { Check } from "@/features/articles/motion/controls";

const W = 560;
const H = 360;
const RED = [255, 85, 119] as const;
const PARTS = [
  { id: "ease", label: "가속과 감속" },
  { id: "squash", label: "늘어나고 눌리는 몸" },
  { id: "sparks", label: "조각과 고리" },
  { id: "words", label: "떠오르는 글자" },
  { id: "shake", label: "부딪힐 때 화면 흔들림" },
  { id: "stop", label: "부딪힐 때 멈칫" },
] as const;
type Part = (typeof PARTS)[number]["id"];
const all = (on: boolean) => Object.fromEntries(PARTS.map(({ id }) => [id, on])) as Record<Part, boolean>;
const KEYS: Record<string, readonly [number, number]> = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };

/** 규칙은 하나뿐이고, 껐다 켜는 것은 모두 겉모습이다. 가속만 예외로 움직임을 바꾼다. */
class Toy {
  x = W / 2;
  y = H / 2;
  vx = 0;
  vy = 0;
  time = 0;
  left = 0;
  gem = { x: 420, y: 110 };
  foe = { x: 0, y: 0, vx: 0, vy: 0 };
  safe = 0;
  hold = 0;
  shake = 0;
  mood: Mood = "calm";
  moodLeft = 0;
  got = 0;
  bumps = 0;
  /** 지금 가려는 곳. 없으면 스스로 보석을 좇는다. */
  goal: { x: number; y: number } | null = null;
  keys = new Set<string>();
  me = new Puppet();
  other = new Puppet();
  flat = new Puppet();
  sparks = new Sparks();

  update(dt: number, on: Record<Part, boolean>) {
    if (this.hold > 0) this.hold -= dt;
    else {
      this.left += dt;
      while (this.left >= DT) {
        this.left -= DT;
        this.step(on);
      }
    }
    this.me.update(dt, this.vx, this.vy);
    this.other.update(dt, this.foe.vx, this.foe.vy);
    this.sparks.update(dt);
    this.shake = Math.max(0, this.shake - dt * 26);
    this.moodLeft -= dt;
  }
  private step(on: Record<Part, boolean>) {
    this.time += DT;
    const a = this.time * 0.9;
    const x = W / 2 + Math.cos(a) * 170;
    const y = H / 2 + Math.sin(a * 2) * 90;
    if (this.foe.x) [this.foe.vx, this.foe.vy] = [(x - this.foe.x) / DT, (y - this.foe.y) / DT];
    [this.foe.x, this.foe.y] = [x, y];
    let dx = 0;
    let dy = 0;
    for (const key of this.keys) {
      dx += KEYS[key][0];
      dy += KEYS[key][1];
    }
    if (!dx && !dy) {
      const to = this.goal ?? this.gem;
      dx = to.x - this.x;
      dy = to.y - this.y;
      if (Math.hypot(dx, dy) < 6) dx = dy = 0;
    }
    const far = Math.hypot(dx, dy) || 1;
    const moving = dx || dy;
    const gain = on.ease ? (moving ? MOVE.gain : MOVE.brake) : 1;
    this.vx += ((dx / far) * MOVE.speed - this.vx) * gain;
    this.vy += ((dy / far) * MOVE.speed - this.vy) * gain;
    this.x = Math.max(26, Math.min(W - 26, this.x + this.vx * DT));
    this.y = Math.max(26, Math.min(H - 26, this.y + this.vy * DT));
    if (this.safe > 0) this.safe -= DT;
    if (Math.hypot(this.x - this.gem.x, this.y - this.gem.y) < 40) {
      this.got++;
      if (on.sparks) {
        this.sparks.burst(this.gem.x, this.gem.y, 14, [255, 230, 103], 220, 0.45);
        this.sparks.ring(this.gem.x, this.gem.y, 12, 46, [255, 230, 103], 0.4);
      }
      if (on.words) this.sparks.text(this.gem.x, this.gem.y, "+100", "#FFF3B0", 20);
      this.mood = "happy";
      this.moodLeft = 0.35;
      // 황금비로 옮기면 가까운 자리에 거푸 나오지 않는다.
      this.gem = { x: 50 + ((this.got * 0.618034 + 0.3) % 1) * (W - 100), y: 50 + ((this.got * 0.754878 + 0.6) % 1) * (H - 100) };
    }
    if (this.safe <= 0 && Math.hypot(this.x - x, this.y - y) < 34) {
      this.bumps++;
      this.safe = 1.2;
      if (on.sparks) {
        this.sparks.burst(this.x, this.y, 28, RED, 340, 0.6);
        this.sparks.ring(this.x, this.y, 20, 110, [255, 255, 255], 0.5, 6);
      }
      if (on.words) this.sparks.text(this.x, this.y, "쿵!", "#fff", 24);
      if (on.shake) this.shake = 9;
      if (on.stop) this.hold = 0.09;
      this.mood = "ouch";
      this.moodLeft = 0.5;
    }
  }
  draw(canvas: HTMLCanvasElement, on: Record<Part, boolean>) {
    const context = canvas.getContext("2d");
    const width = canvas.clientWidth;
    if (!context || !width) return;
    const ratio = Math.min(2, devicePixelRatio || 1);
    const height = (width * H) / W;
    if (canvas.width !== Math.round(width * ratio)) {
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
    }
    const k = (width / W) * ratio;
    const t = this.time * 60;
    context.setTransform(k, 0, 0, k, Math.sin(t * 1.7) * this.shake * k, Math.cos(t * 2.3) * this.shake * k);
    context.fillStyle = "#191E38";
    context.fillRect(-20, -20, W + 40, H + 40);
    context.strokeStyle = "#262D4A";
    context.lineWidth = 2;
    context.beginPath();
    for (let x = 40; x < W; x += 40) {
      context.moveTo(x, 0);
      context.lineTo(x, H);
    }
    for (let y = 40; y < H; y += 40) {
      context.moveTo(0, y);
      context.lineTo(W, y);
    }
    context.stroke();
    this.sparks.drawBelow(context);
    const { x, y } = this.gem;
    context.fillStyle = "#FFE667";
    context.beginPath();
    context.moveTo(x - 10, y - 10);
    context.lineTo(x + 10, y - 10);
    context.lineTo(x + 15, y - 2);
    context.lineTo(x, y + 15);
    context.lineTo(x - 15, y - 2);
    context.fill();
    const mood = this.moodLeft > 0 ? this.mood : "calm";
    drawEcho(context, on.squash ? this.other : this.flat, { x: this.foe.x, y: this.foe.y, time: this.time, color: RED, soft: this.safe > 0 ? 1 : 0, tell: false });
    drawPlayer(context, on.squash ? this.me : this.flat, { x: this.x, y: this.y, time: this.time, mood: on.squash ? mood : "calm" });
    this.sparks.drawAbove(context);
  }
}

/** 4번 글: 같은 규칙에 얹은 느낌을 하나씩 껐다 켠다. */
export function FeelProbe() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const toy = useRef<Toy | null>(null);
  const [on, setOn] = useState(() => all(false));
  const [running, setRunning] = useState(true);
  const [seen, setSeen] = useState({ got: 0, bumps: 0 });
  useEffect(() => {
    toy.current = new Toy();
  }, []);
  const ref = useLoop(running, (dt) => {
    const game = toy.current;
    if (!game || !canvas.current) return;
    game.update(dt, on);
    game.draw(canvas.current, on);
    if (game.got !== seen.got || game.bumps !== seen.bumps) setSeen({ got: game.got, bumps: game.bumps });
  });
  const aim = (event: React.PointerEvent<HTMLElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    if (toy.current) toy.current.goal = { x: ((event.clientX - box.left) / box.width) * W, y: ((event.clientY - box.top) / box.height) * H };
  };
  const drop = () => {
    if (toy.current) toy.current.goal = null;
  };
  return (
    <Lab innerRef={ref} title="하나씩 켜 보세요" note="누른 채 끌면 그쪽으로 움직이고, 판을 누른 뒤에는 방향키도 쓸 수 있습니다. 놓아두면 스스로 보석을 모읍니다. 처음에는 모두 꺼져 있습니다.">
      <canvas
        ref={canvas}
        tabIndex={0}
        aria-label="보석을 모으는 젤리와 돌아다니는 분신"
        role="application"
        className="block aspect-[560/360] w-full cursor-pointer touch-none select-none rounded-control bg-[#191E38]"
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          aim(event);
        }}
        onPointerMove={(event) => event.currentTarget.hasPointerCapture(event.pointerId) && aim(event)}
        onPointerUp={drop}
        onPointerCancel={drop}
        onKeyDown={(event) => {
          if (!KEYS[event.key]) return;
          event.preventDefault();
          toy.current?.keys.add(event.key);
        }}
        onKeyUp={(event) => toy.current?.keys.delete(event.key)}
        onBlur={() => toy.current?.keys.clear()}
      />
      <p className="mt-3 font-semibold tabular-nums">
        보석 {seen.got}개, 부딪힘 {seen.bumps}번
      </p>
      <div className="mt-2 grid gap-x-4 sm:grid-cols-2">
        {PARTS.map(({ id, label }) => (
          <Check key={id} label={label} checked={on[id]} onChange={(value) => setOn({ ...on, [id]: value })} />
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <Action onClick={() => setOn(all(true))}>모두 켜기</Action>
        <Action onClick={() => setOn(all(false))}>모두 끄기</Action>
        <Action onClick={() => setRunning(!running)}>{running ? "멈추기" : "이어서"}</Action>
      </div>
    </Lab>
  );
}
