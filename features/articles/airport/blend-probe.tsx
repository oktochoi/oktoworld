"use client";

import { useEffect, useRef, useState } from "react";
import { Slider } from "../face-match/slider";
import { Lab } from "../gravity/plot";
import { Choice } from "../motion/controls";

type Rgb = readonly [number, number, number];
const PAPER: Rgb = [237, 249, 251];
/** 색과, 같은 물감이 빛의 세 성분을 삼키는 세기. 뒤의 값은 게임의 재질 표와 같은 꼴이다. */
const DISCS = [
  { name: "주황", x: 78, y: 66, rgb: [240, 138, 36] as Rgb, eat: [0.03, 0.36, 1.05] as Rgb },
  { name: "파랑", x: 122, y: 66, rgb: [47, 123, 232] as Rgb, eat: [1.15, 0.5, 0.05] as Rgb },
  { name: "보라", x: 100, y: 102, rgb: [138, 92, 240] as Rgb, eat: [0.42, 0.98, 0.03] as Rgb },
];
const R = 42;
const [W, H] = [200, 160];
const ORDERS = [{ id: "012", label: "주황 → 파랑 → 보라" }, { id: "210", label: "보라 → 파랑 → 주황" }, { id: "120", label: "파랑 → 보라 → 주황" }] as const;

const over = (s: Rgb, a: number, d: Rgb) => d.map((v, i) => s[i] * a + v * (1 - a)) as unknown as Rgb;
const eat = (k: Rgb, thick: number, d: Rgb) => d.map((v, i) => v * Math.exp(-k[i] * thick)) as unknown as Rgb;
const css = (c: Rgb) => `rgb(${c.map(Math.round).join(" ")})`;

/** 배율 1의 그림을 점마다 셈해 칠한다. */
function usePixels(width: number, height: number, at: (x: number, y: number) => Rgb) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const context = ref.current?.getContext("2d");
    if (!context) return;
    const image = context.createImageData(width, height);
    for (let y = 0; y < height; y++)
      for (let x = 0; x < width; x++) {
        const c = at(x, y);
        image.data.set([c[0], c[1], c[2], 255], (y * width + x) * 4);
      }
    context.putImageData(image, 0, 0);
  });
  return ref;
}

/** 같은 세 원판을 덮어 칠하기와 빛 삼키기로 겹친다. */
export function BlendProbe() {
  const [alpha, setAlpha] = useState(60);
  const [order, setOrder] = useState<(typeof ORDERS)[number]["id"]>("012");
  const list = [...order].map((i) => DISCS[+i]);
  const a = alpha / 100;
  const thick = a / 0.6;
  const inside = (d: (typeof DISCS)[number], x: number, y: number) => Math.hypot(x / 2 - d.x, y / 2 - d.y) < R;
  const paint = usePixels(W * 2, H * 2, (x, y) => list.reduce<Rgb>((c, d) => (inside(d, x, y) ? over(d.rgb, a, c) : c), PAPER));
  const light = usePixels(W * 2, H * 2, (x, y) => list.reduce<Rgb>((c, d) => (inside(d, x, y) ? eat(d.eat, thick, c) : c), PAPER));
  const one = list.reduce<Rgb>((c, d) => over(d.rgb, a, c), PAPER);
  const two = list.reduce<Rgb>((c, d) => eat(d.eat, thick, c), PAPER);
  const views = [
    { name: "덮어 칠하기 (source-over)", ref: paint, c: one },
    { name: "빛 삼키기 (스캐너)", ref: light, c: two },
  ];
  return (
    <Lab title="같은 색 세 장, 순서만 바꿔 보세요" note="화살표의 왼쪽이 가장 먼저 깔리는 색이에요. 세 원이 모두 겹치는 가운데의 색을 견줘요.">
      <Choice label="겹치는 순서" options={ORDERS} value={order} onChange={setOrder} />
      <div className="mt-3 grid grid-cols-2 gap-3">
        {views.map(({ name, ref, c }) => (
          <figure key={name}>
            <canvas ref={ref} width={W * 2} height={H * 2} role="img" aria-label={`${name}, 가운데 색 ${c.map(Math.round).join(", ")}`} className="block w-full rounded-control" />
            <figcaption className="mt-2 text-[14px] leading-snug">
              <b>{name}</b>
              <span className="mt-1 flex items-center gap-2 font-mono tabular-nums">
                <span aria-hidden="true" className="size-5 shrink-0 rounded border border-ink" style={{ background: css(c) }} />
                {c.map(Math.round).join(", ")}
              </span>
            </figcaption>
          </figure>
        ))}
      </div>
      <div className="mt-3"><Slider label={`한 장의 불투명도 ${alpha}%`} value={alpha} min={5} max={100} step={5} onChange={setAlpha} /></div>
      <p role="status" className="text-[15px] tabular-nums">
        {alpha === 100 ? "불투명도가 100%면 덮어 칠하기에서는 마지막 색만 남아요." : "왼쪽은 순서를 바꿀 때마다 가운데 색이 달라지고, 오른쪽은 그대로예요."}
      </p>
    </Lab>
  );
}

const CELLS = 9;
const BACKS = [{ id: "white", label: "흰 바탕", rgb: [255, 255, 255] }, { id: "blue", label: "파란 바탕", rgb: [41, 70, 232] }, { id: "ink", label: "검은 바탕", rgb: [21, 23, 35] }] as const;
const GOLD: Rgb = [240, 138, 36];
/** 작은 그림 한 장. 칸마다 색과 알파가 있고, 투명한 칸의 색은 검정으로 저장돼 있다. */
const sprite = Array.from({ length: CELLS * CELLS }, (_, i) => (Math.hypot((i % CELLS) - 4, Math.floor(i / CELLS) - 4) < 3.4 ? [...GOLD, 1] : [0, 0, 0, 0]));
/** 네 칸의 값을 거리에 따라 섞는다. GPU가 텍스처를 늘릴 때 하는 일과 같다. */
function sample(x: number, y: number, ahead: boolean): number[] {
  const [x0, y0] = [Math.floor(x), Math.floor(y)];
  const out = [0, 0, 0, 0];
  for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
    const cell = sprite[Math.min(CELLS - 1, Math.max(0, y0 + j)) * CELLS + Math.min(CELLS - 1, Math.max(0, x0 + i))];
    const w = (i ? x - x0 : 1 - x + x0) * (j ? y - y0 : 1 - y + y0);
    for (let k = 0; k < 4; k++) out[k] += w * cell[k] * (ahead && k < 3 ? cell[3] : 1);
  }
  return out;
}
/** 작은 그림을 크게 늘릴 때 알파를 언제 곱하느냐에 따라 테두리가 달라진다. */
export function PremulProbe() {
  const [back, setBack] = useState<(typeof BACKS)[number]["id"]>("white");
  const under = BACKS.find((b) => b.id === back)!.rgb;
  const size = 270;
  const at = (x: number, y: number) => [((x + 0.5) / size) * CELLS - 0.5, ((y + 0.5) / size) * CELLS - 0.5] as const;
  const late = usePixels(size, size, (x, y) => {
    const [r, g, b, a] = sample(...at(x, y), false);
    return over([r, g, b], a, under);
  });
  const early = usePixels(size, size, (x, y) => {
    const c = sample(...at(x, y), true);
    return under.map((v, i) => c[i] + v * (1 - c[3])) as unknown as Rgb;
  });
  const half = [over([120, 69, 18], 0.5, under), over(GOLD, 0.5, under)];
  return (
    <Lab title="아홉 칸짜리 동그라미를 서른 배로 늘리면" note="두 그림의 재료와 늘리는 방법은 같아요. 알파를 곱하는 때만 달라요.">
      <Choice label="바탕" options={BACKS} value={back} onChange={setBack} />
      <div className="mt-3 grid grid-cols-2 gap-3">
        {[{ name: "섞은 뒤에 곱하기", ref: late }, { name: "곱한 뒤에 섞기 (premultiplied)", ref: early }].map(({ name, ref }, i) => (
          <figure key={name}>
            <canvas ref={ref} width={size} height={size} role="img" aria-label={`${name}, 테두리 한가운데의 색 ${half[i].map(Math.round).join(", ")}`} className="block w-full rounded-control" />
            <figcaption className="mt-2 text-[14px] leading-snug">
              <b>{name}</b>
              <span className="mt-1 flex items-center gap-2 font-mono tabular-nums">
                <span aria-hidden="true" className="size-5 shrink-0 rounded border border-ink" style={{ background: css(half[i]) }} />
                {half[i].map(Math.round).join(", ")}
              </span>
            </figcaption>
          </figure>
        ))}
      </div>
      <p role="status" className="mt-3 text-[15px]">
        {back === "ink" ? "검은 바탕에서는 새어 나온 검정이 잘 보이지 않아요. 그래서 이 버그는 어두운 화면에서 놓치기 쉬워요." : "왼쪽 테두리에 거무스름한 띠가 있어요. 안 보여야 할 투명한 칸의 검정이 섞여 나온 거예요."}
      </p>
    </Lab>
  );
}
