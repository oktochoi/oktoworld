"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { blur, clean, components, difference, dilate, erode, grain, gray, mse, psnr, ssim, type Gray, type Mask } from "@/engines/night/compare";
import { createRandom } from "@/engines/random";
import { Slider } from "@/features/articles/face-match/slider";
import { Action, Lab } from "@/features/articles/gravity/plot";
import { Check, Choice } from "@/features/articles/motion/controls";
import { PICKS, usePair, type Pick } from "./scene";

const W = 480;
const H = 270;
const pixels = (canvas: HTMLCanvasElement) => gray(canvas.getContext("2d")!.getImageData(0, 0, W, H).data, W, H);

/** 4번 글: 게임의 정상 장면과 달라진 장면을 단계별로 견준다. */
export function CompareProbe() {
  const [pick, setPick] = useState<Pick>(PICKS[0]);
  const [view, setView] = useState<"after" | "before" | "diff" | "ssim" | "mask">("mask");
  const [noise, setNoise] = useState(4);
  const [threshold, setThreshold] = useState(14);
  const [soft, setSoft] = useState(false);
  const [tidy, setTidy] = useState(false);
  const { pair, failed } = usePair(pick, W, H);
  const canvas = useRef<HTMLCanvasElement>(null);

  const two = useMemo(() => {
    if (!pair) return null;
    const random = createRandom(21);
    const dirty = (g: Gray) => (noise ? grain(g, noise, random) : g);
    const a = dirty(pixels(pair.before));
    const b = dirty(pixels(pair.after));
    const error = mse(a, b);
    return { a, b, error, similar: ssim(a, b) };
  }, [pair, noise]);
  const found = useMemo(() => {
    if (!two) return null;
    const [a, b] = soft ? [blur(two.a, 1.6), blur(two.b, 1.6)] : [two.a, two.b];
    const raw = difference(a, b, threshold);
    const mask = tidy ? clean(raw, 1, 2) : raw;
    return { a, b, mask, blobs: components(mask, tidy ? 14 : 1) };
  }, [two, soft, tidy, threshold]);

  useEffect(() => {
    const context = canvas.current?.getContext("2d");
    if (!context || !two || !found || !pair) return;
    const image = context.createImageData(W, H);
    const put = (i: number, r: number, g: number, b: number) => {
      image.data[i * 4] = r;
      image.data[i * 4 + 1] = g;
      image.data[i * 4 + 2] = b;
      image.data[i * 4 + 3] = 255;
    };
    for (let i = 0; i < W * H; i++) {
      const v = two.b.data[i];
      if (view === "before") put(i, two.a.data[i], two.a.data[i], two.a.data[i]);
      else if (view === "after") put(i, v, v, v);
      else if (view === "diff") {
        const d = Math.min(255, Math.abs(found.a.data[i] - found.b.data[i]) * 4);
        put(i, d, d, d);
      } else if (view === "ssim") {
        const s = Math.max(0, two.similar.map.data[i]) * 255;
        put(i, s, s, s);
      } else if (found.mask.data[i]) put(i, 255, 180, 77);
      else put(i, v * 0.45, v * 0.45, v * 0.45);
    }
    context.putImageData(image, 0, 0);
    if (view !== "mask") return;
    context.strokeStyle = "#6BE8FF";
    context.lineWidth = 1.5;
    for (const blob of found.blobs.slice(0, 60)) context.strokeRect(blob.x - 2.5, blob.y - 2.5, blob.width + 5, blob.height + 5);
  }, [two, found, view, pair]);

  const index = PICKS.findIndex((p) => p.id === pick.id);
  return (
    <Lab title="기계의 눈으로 다른 곳 찾기" note="NIGHT SHIFT의 정상 장면과 달라진 장면에 카메라 잡음을 넣고 견줍니다. 잡음을 0으로 두면 얼마나 쉬운 문제가 되는지도 보세요.">
      <div className="relative overflow-hidden rounded-control bg-black">
        <canvas ref={canvas} width={W} height={H} role="img" aria-label={`${pick.name}. ${found ? `덩어리 ${found.blobs.length}개` : ""}`} className="block aspect-video w-full" />
        {!pair && <p className="absolute inset-0 grid place-items-center text-white">{failed ? "그림을 불러오지 못했습니다" : "불러오는 중"}</p>}
      </div>
      <p role="status" className="mt-3 font-semibold tabular-nums">
        {two && found ? `MSE ${two.error.toFixed(1)}, PSNR ${Number.isFinite(psnr(two.error)) ? `${psnr(two.error).toFixed(1)}dB` : "무한대"}, SSIM ${two.similar.mean.toFixed(3)}. 찾은 덩어리 ${found.blobs.length.toLocaleString("ko-KR")}개.` : ""}
      </p>
      <div className="mt-3">
        <Choice
          label="무엇을 볼까"
          options={[{ id: "before", label: "정상" }, { id: "after", label: "달라진 장면" }, { id: "diff", label: "차이 ×4" }, { id: "ssim", label: "SSIM 지도" }, { id: "mask", label: "찾은 곳" }]}
          value={view}
          onChange={setView}
        />
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <Slider label={`장면: ${pick.name}`} min={0} max={PICKS.length - 1} value={index} onChange={(i) => setPick(PICKS[i])} />
        <Slider label={`카메라 잡음 σ = ${noise}`} min={0} max={12} value={noise} onChange={setNoise} />
        <Slider label={`문턱 ${threshold}`} min={1} max={60} value={threshold} onChange={setThreshold} />
        <div>
          <Check label="먼저 흐리기" checked={soft} onChange={setSoft} />
          <Check label="열고 닫고 작은 것 버리기" checked={tidy} onChange={setTidy} />
        </div>
      </div>
    </Lab>
  );
}

const COLS = 20;
const ROWS = 12;
const START = [
  "....................",
  ".#.......#..........",
  ".....######......#..",
  ".....#######........",
  "..#..###.###........",
  ".....#######....#...",
  ".....#######........",
  "......#.####........",
  "............#.......",
  "..#..........##.#...",
  "......#......##.....",
  "...................#",
];
const first = (): Mask => ({ data: Uint8Array.from(START.join(""), (c) => (c === "#" ? 1 : 0)), width: COLS, height: ROWS });

/** 4번 글: 침식과 팽창을 칸 위에서 한 단계씩. */
export function MorphProbe() {
  const [mask, setMask] = useState(first);
  const [steps, setSteps] = useState<string[]>([]);
  const act = (name: string, f: (m: Mask) => Mask) => {
    setMask(f(mask));
    setSteps([...steps, name]);
  };
  const blobs = components(mask);
  const flip = (i: number) => setMask({ ...mask, data: mask.data.map((v, k) => (k === i ? 1 - v : v)) });
  return (
    <Lab title="깎고 불리기" note="칸을 누르면 켜고 끌 수 있습니다. 침식 다음에 팽창을 하면 점이 사라지고, 팽창 다음에 침식을 하면 구멍이 메워집니다.">
      <svg viewBox={`0 0 ${COLS * 20} ${ROWS * 20}`} role="img" aria-label={`켜진 칸 ${mask.data.reduce((a, b) => a + b, 0)}개, 덩어리 ${blobs.length}개`} className="block w-full rounded-control bg-paper">
        {Array.from(mask.data, (v, i) => (
          <rect key={i} x={(i % COLS) * 20 + 1} y={Math.floor(i / COLS) * 20 + 1} width="18" height="18" rx="3" fill={v ? "#2946E8" : "#151723"} fillOpacity={v ? 1 : 0.06} onClick={() => flip(i)} className="cursor-pointer" />
        ))}
        {blobs.map((b, i) => (
          <rect key={i} x={b.x * 20 - 0.5} y={b.y * 20 - 0.5} width={b.width * 20 + 1} height={b.height * 20 + 1} rx="4" fill="none" stroke="#D9622B" strokeWidth="2.5" pointerEvents="none" />
        ))}
      </svg>
      <p role="status" className="mt-3 font-semibold tabular-nums">
        덩어리 {blobs.length}개{blobs[0] ? `, 가장 큰 것 ${blobs[0].size}칸` : ""}. {steps.length > 0 && `지금까지: ${steps.slice(-6).join(" → ")}`}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Action onClick={() => act("침식", erode)}>침식</Action>
        <Action onClick={() => act("팽창", dilate)}>팽창</Action>
        <Action onClick={() => act("열기", (m) => dilate(erode(m)))}>열기</Action>
        <Action onClick={() => act("닫기", (m) => erode(dilate(m)))}>닫기</Action>
        <Action onClick={() => { setMask(first()); setSteps([]); }}>처음으로</Action>
      </div>
    </Lab>
  );
}
