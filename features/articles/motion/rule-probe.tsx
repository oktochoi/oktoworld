"use client";

import { useMemo, useState } from "react";
import { Slider } from "../face-match/slider";
import { Check, Choice } from "./controls";
import { gaussian, seeded } from "./pictures";
import { FILTERS, RULES, createFilter, score, type FilterId, type RuleId } from "./rules";
import { SeriesChart } from "./series-chart";

const COUNT = 240;
const DT = 1000 / 30;
/** 처음 2초는 가만히 있으면서 기준을 잰다. */
const SPLIT = 60;
const MOVES = [[108, 142], [186, 214]];
const SPIKES = [76, 92, 158, 172, 226];
const truth = Array.from({ length: COUNT }, (_, i) =>
  MOVES.some(([from, to]) => i >= from && i < to),
);

/** 실제 영상이 아니라 계산으로 만든 신호다. */
function makeSeries(noise: number, twitch: boolean, spikes: boolean) {
  const random = seeded(11);
  return truth.map((moving, i) => {
    let value = noise * (1 + 0.28 * gaussian(random));
    if (moving) value += 0.055 + 0.03 * Math.sin(i * 0.5) + 0.008 * gaussian(random);
    if (twitch && i >= 30 && i < 35) value += 0.075;
    if (spikes && SPIKES.includes(i)) value += 0.085;
    return Math.max(0, value);
  });
}

/** 기준을 정하는 방법과 시간 필터를 바꾸며 오탐과 미탐을 센다. */
export function RuleProbe() {
  const [rule, setRule] = useState<RuleId>("sigma");
  const [filter, setFilter] = useState<FilterId>("none");
  const [noise, setNoise] = useState(7);
  const [twitch, setTwitch] = useState(false);
  const [spikes, setSpikes] = useState(true);

  const { values, threshold, guesses, result } = useMemo(() => {
    const values = makeSeries(noise / 1000, twitch, spikes);
    const threshold = RULES.find(({ id }) => id === rule)!.threshold(values.slice(0, SPLIT));
    const judge = createFilter(filter);
    const guesses = values.map((value, i) => i >= SPLIT && judge(value / threshold, DT));
    return { values, threshold, guesses, result: score(guesses, truth) };
  }, [rule, filter, noise, twitch, spikes]);

  return (
    <div className="my-8 rounded-cover bg-lilac p-5">
      <p className="text-lg font-bold leading-snug">기준과 필터를 바꿔 보기</p>
      <p className="mt-1 text-[15px] leading-normal">
        신호는 실제 영상이 아니라 계산으로 만든 것입니다. 8초 동안 두 번 움직입니다.
      </p>
      <SeriesChart
        values={values}
        threshold={threshold}
        guesses={guesses}
        truth={truth}
        split={SPLIT}
        label="8초 동안의 움직임 비율과 기준선, 실제로 움직인 구간과 판정"
      />
      <p role="status" className="mt-3 leading-normal">
        잘못 잡은 장면 <strong>{result.fp}장</strong> · 놓친 장면 <strong>{result.fn}장</strong> · 정밀도{" "}
        <strong>{Math.round(result.precision * 100)}%</strong> · 재현율{" "}
        <strong>{Math.round(result.recall * 100)}%</strong>
      </p>
      <div className="mt-3 space-y-3">
        <Choice label="기준을 정하는 방법" options={RULES} value={rule} onChange={setRule} />
        <Choice label="시간 필터" options={FILTERS} value={filter} onChange={setFilter} />
        <Slider label={`가만히 있을 때의 노이즈 ${(noise / 10).toFixed(1)}%`} value={noise} min={1} max={30} onChange={setNoise} />
        <div className="flex flex-wrap gap-x-6">
          <Check label="재는 동안 한 번 움찔하기" checked={twitch} onChange={setTwitch} />
          <Check label="한 장씩 튀는 값 넣기" checked={spikes} onChange={setSpikes} />
        </div>
      </div>
    </div>
  );
}
