"use client";

import { useState } from "react";
import { indexFromCosine } from "@/engines/face/score";
import { BIN_START, BIN_WIDTH, DIFFERENT, SAME } from "../face-distribution";
import { Slider } from "./slider";

const HEIGHT = 128;
const TOP = 20;
const ORANGE = "#D9622B";

/** cosine보다 오른쪽에 있는 쌍의 비율(%). 막대 안은 고르게 퍼졌다고 본다. */
function above(bins: readonly number[], cosine: number) {
  return bins.reduce((sum, value, index) => {
    const start = BIN_START + index * BIN_WIDTH;
    const part = Math.min(1, Math.max(0, (start + BIN_WIDTH - cosine) / BIN_WIDTH));
    return sum + value * part;
  }, 0);
}

/** 실제 분포 위에서 기준선을 옮기며 두 종류의 실수가 어떻게 맞바뀌는지 본다. */
export function ThresholdProbe() {
  const [cosine, setCosine] = useState(0.45);
  const at = (value: number) => ((value - BIN_START) / (BIN_WIDTH * SAME.length)) * 100;
  const mistaken = above(DIFFERENT, cosine);
  const missed = 100 - above(SAME, cosine);

  return (
    <div className="my-8 rounded-cover bg-lilac p-5">
      <p className="text-lg font-bold leading-snug">
        기준선을 옮기며 두 실수를 맞바꿔 보기
      </p>
      <p className="mt-2 flex flex-wrap gap-x-5 text-[15px] font-semibold">
        <span className="flex items-center gap-2">
          <span aria-hidden="true" className="size-3 rounded-sm" style={{ background: ORANGE }} />
          서로 다른 사람 20,000쌍
        </span>
        <span className="flex items-center gap-2">
          <span aria-hidden="true" className="size-3 rounded-sm bg-blue" />
          같은 사람 4,799쌍
        </span>
      </p>
      <div
        role="img"
        aria-label="서로 다른 사람은 코사인 0.2 부근에, 같은 사람은 0.75 부근에 몰린 분포"
        className="relative mt-3 border-b border-ink"
        style={{ height: HEIGHT + TOP }}
      >
        <div className="absolute inset-0 flex items-end">
          {SAME.map((same, index) => (
            <span
              key={index}
              title={`${(BIN_START + index * BIN_WIDTH).toFixed(2)}부터: 다른 사람 ${DIFFERENT[index]}%, 같은 사람 ${same}%`}
              className="relative h-full flex-1"
            >
              <span
                className="absolute inset-x-px bottom-0 rounded-t-[3px] opacity-80"
                style={{ height: `${(DIFFERENT[index] / TOP) * HEIGHT}px`, background: ORANGE }}
              />
              <span
                className="absolute inset-x-px bottom-0 rounded-t-[3px] bg-blue opacity-80"
                style={{ height: `${(same / TOP) * HEIGHT}px` }}
              />
            </span>
          ))}
        </div>
        <span
          aria-hidden="true"
          className="absolute inset-y-0 w-0.5 bg-ink"
          style={{ left: `${at(cosine)}%` }}
        />
      </div>
      <div aria-hidden="true" className="relative h-5 text-[13px] tabular-nums">
        {[0, 0.5, 1].map((value) => (
          <span
            key={value}
            className="absolute -translate-x-1/2"
            style={{ left: `${at(value)}%` }}
          >
            {value}
          </span>
        ))}
      </div>
      <Slider
        label={`기준 코사인 ${cosine.toFixed(2)} (닮음 지수 ${indexFromCosine(cosine)})`}
        value={cosine}
        min={-0.1}
        max={0.95}
        step={0.01}
        onChange={setCosine}
      />
      <p role="status" className="leading-normal">
        남남인데 기준을 넘은 쌍 <strong>{mistaken.toFixed(1)}%</strong>, 같은
        사람인데 기준에 못 미친 쌍 <strong>{missed.toFixed(1)}%</strong>
      </p>
    </div>
  );
}
