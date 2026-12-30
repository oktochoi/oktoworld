"use client";

import { useMemo, useState } from "react";
import { GENES_PER_MUSCLE, RANGE } from "@/engines/evolution/genome";
import { PRESETS } from "@/engines/evolution/presets";
import { BLUE, Lab, ORANGE } from "@/features/articles/gravity/plot";
import { Slider } from "@/features/articles/face-match/slider";
import { Curves } from "./curves";
import { Track } from "./track";

const { creature } = PRESETS.find(({ id }) => id === "caterpillar")!;
const GAP = 0.44;
const place = creature.muscles.map(({ a, b }) => (creature.nodes[a].x + creature.nodes[b].x) / 2);
const back = Math.min(...place);
const top = creature.muscles.map(({ a }) => creature.nodes[a].y > 0.2);
const wrap = (value: number) => value - Math.floor(value);

/** 4번 글: 이웃한 근육의 시작 시점을 어긋나게 해 물결을 만든다. */
export function WaveProbe() {
  const [amplitude, setAmplitude] = useState(0.3);
  const [frequency, setFrequency] = useState(1.2);
  const [shift, setShift] = useState(0);
  const genes = useMemo(
    () =>
      creature.muscles.flatMap((_, i) => [
        (amplitude - RANGE.amplitude[0]) / (RANGE.amplitude[1] - RANGE.amplitude[0]),
        (frequency - RANGE.frequency[0]) / (RANGE.frequency[1] - RANGE.frequency[0]),
        wrap(((place[i] - back) / GAP) * (shift / 360) + (top[i] ? 0.5 : 0)),
      ]),
    [amplitude, frequency, shift],
  );
  const curve = (muscle: number) => Array.from({ length: 81 }, (_, i) => 100 * (1 + amplitude * Math.sin(2 * Math.PI * (frequency * (i / 40) + genes[muscle * GENES_PER_MUSCLE + 2]))));
  return (
    <Lab title="애벌레의 박자를 손으로 맞춰 보세요" note="배의 근육 넷과 등의 근육 셋이 모두 같은 식으로 늘고 줍니다. 이웃한 근육의 시작 시점만 어긋나게 할 수 있습니다.">
      <Track label="고른 박자로 움직이는 애벌레" creature={creature} genes={genes} />
      <div className="mt-4 grid gap-x-6 gap-y-2 sm:grid-cols-3">
        <Slider label={`이웃과의 위상차 ${shift}°`} value={shift} min={-180} max={180} step={6} onChange={setShift} />
        <Slider label={`진폭 ${Math.round(amplitude * 100)}%`} value={amplitude} min={0} max={0.3} step={0.01} onChange={setAmplitude} />
        <Slider label={`빠르기 ${frequency.toFixed(1)}Hz`} value={frequency} min={0.3} max={1.8} step={0.1} onChange={setFrequency} />
      </div>
      <div className="mt-3 rounded-control bg-paper p-3">
        <p className="font-semibold">배의 첫째와 둘째 근육의 길이</p>
        <Curves
          label="시간에 따른 두 근육의 목표 길이. 쉬는 길이가 100퍼센트"
          curves={[
            { name: "꼬리 쪽 근육", color: BLUE, values: curve(0) },
            { name: "그 앞의 근육", color: ORANGE, dashed: true, values: curve(1) },
          ]}
          from={0}
          xStep={0.025}
          xName="초"
          unit="%"
          min={60}
          max={140}
        />
      </div>
    </Lab>
  );
}
