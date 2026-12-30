import { Figure } from "@/features/articles/face-match/figures";
import { BLUE, INK, ORANGE } from "@/features/articles/gravity/plot";
import { Curves } from "./curves";
import { BASICS, MUTATION, MUTATION_CURVES, PRESSURE, PRESSURE_CURVES, RIVALS, STRENGTH, WAVES } from "./data";

const GREEN = "#1B7F5C";
const VIOLET = "#7A4FD0";

export function BasicsFigure() {
  return (
    <Figure title="부품을 하나씩 빼면" caption="네발이, 40마리, 50세대. 씨앗 20개의 평균입니다. 세로는 그때까지 나온 가장 먼 거리입니다.">
      <Curves
        label="유전 알고리즘에서 부품을 뺀 결과. 온전한 쪽이 15.4미터, 엘리트를 빼면 12.8미터, 교배를 빼면 11.7미터, 선택을 빼면 6.6미터"
        curves={[
          { name: "모두 넣음", color: BLUE, values: BASICS.ga.best },
          { name: "엘리트 없음", color: GREEN, values: BASICS["no-elite"].best },
          { name: "교배 없음", color: ORANGE, values: BASICS["no-crossover"].best },
          { name: "선택 없음", color: INK, dashed: true, values: BASICS["no-selection"].best },
        ]}
      />
    </Figure>
  );
}

export function CrowdFigure() {
  return (
    <Figure title="1등보다 무리가 먼저 따라온다" caption="같은 실험의 1등과 평균입니다. 평균이 출발선에서 8m를 넘기까지 스무 세대 남짓 걸립니다.">
      <Curves
        label="세대마다 1등과 무리 평균이 간 거리"
        curves={[
          { name: "그때까지의 1등", color: BLUE, values: BASICS.ga.best },
          { name: "그 세대의 평균", color: ORANGE, values: BASICS.ga.mean },
        ]}
      />
    </Figure>
  );
}

export function RivalsFigure() {
  return (
    <Figure title="같은 2,000번을 어디에 쓸까" caption="네발이를 2,000번 달려 볼 수 있을 때 네 방법이 찾아낸 가장 먼 거리입니다. 씨앗 20개의 평균이고 40번을 한 세대로 세었습니다.">
      <Curves
        label="네 방법의 비교. 유전 알고리즘 15.4미터, 언덕 오르기 10.2미터, 진화 전략 9.3미터, 무작위 7.6미터"
        curves={[
          { name: "유전 알고리즘", color: BLUE, values: BASICS.ga.best },
          { name: "언덕 오르기", color: ORANGE, values: RIVALS.climb.best },
          { name: "진화 전략", color: GREEN, values: RIVALS.es.best },
          { name: "무작위", color: INK, dashed: true, values: RIVALS.random.best },
        ]}
      />
    </Figure>
  );
}

type End = { mean: number; sd: number; low: number; high: number; all: number[] };
/** 씨앗마다의 결과를 점으로 찍고 평균과 표준편차를 겹친다. 평균만 그리면 흩어짐이 사라진다. */
function Spread({ rows, label }: { rows: { name: string; end: End }[]; label: string }) {
  const top = Math.ceil(Math.max(...rows.map(({ end }) => end.high)) / 5) * 5;
  const x = (value: number) => `${(Math.max(0, value) / top) * 100}%`;
  return (
    <div role="img" aria-label={label}>
      <ul className="space-y-1.5">
        {rows.map(({ name, end }) => (
          <li key={name} className="grid grid-cols-[56px_1fr_84px] items-center gap-2 text-[14px] leading-snug">
            <span className="font-semibold">{name}</span>
            <span className="relative h-6 border-b border-ink/15">
              <span className="absolute top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-blue/25" style={{ left: x(end.mean - end.sd), width: `${((end.mean + end.sd - Math.max(0, end.mean - end.sd)) / top) * 100}%` }} />
              {end.all.map((value, i) => (
                <span key={i} className="absolute top-1/2 size-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-ink/45" style={{ left: x(value) }} />
              ))}
              <span className="absolute top-0.5 h-5 w-[3px] -translate-x-1/2 bg-blue" style={{ left: x(end.mean) }} />
            </span>
            <span className="text-right tabular-nums">
              {end.mean.toFixed(1)} ± {end.sd.toFixed(1)}
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-1 grid grid-cols-[56px_1fr_84px] gap-2 text-[13px]">
        <span />
        <span className="flex justify-between">
          <span>0m</span>
          <span>{top}m</span>
        </span>
        <span className="text-right">평균 ± 표준편차</span>
      </p>
    </div>
  );
}
const NOTE = "점 하나가 씨앗 하나, 파란 줄이 평균, 옅은 띠가 표준편차입니다. 네발이, 40마리, 50세대, 씨앗 20개.";

export function MutationFigure() {
  return (
    <Figure title="돌연변이 비율에 따른 50세대 뒤의 거리" caption={NOTE}>
      <Spread label="돌연변이 비율마다 도달한 거리의 분포" rows={(["r0", "r0.01", "r0.03", "r0.06", "r0.12", "r0.25", "r0.5", "r1"] as const).map((key) => ({ name: `${Number(key.slice(1)) * 100}%`, end: MUTATION[key] }))} />
    </Figure>
  );
}
export function StrengthFigure() {
  return (
    <Figure title="돌연변이 세기에 따른 50세대 뒤의 거리" caption={NOTE}>
      <Spread label="돌연변이 세기마다 도달한 거리의 분포" rows={(["s0.02", "s0.05", "s0.15", "s0.3", "s0.5"] as const).map((key) => ({ name: key.slice(1), end: STRENGTH[key] }))} />
    </Figure>
  );
}
export function PressureFigure() {
  return (
    <Figure title="토너먼트 크기에 따른 50세대 뒤의 거리" caption={NOTE}>
      <Spread label="토너먼트 크기마다 도달한 거리의 분포" rows={(["t1", "t2", "t3", "t5", "t10", "t20"] as const).map((key) => ({ name: `${key.slice(1)}마리`, end: PRESSURE[key] }))} />
    </Figure>
  );
}
export function DiversityFigure() {
  return (
    <Figure title="다양성은 처음 몇 세대에 사라진다" caption="1은 무작위로 흩어진 처음, 0은 모두 같은 상태입니다. 씨앗 20개의 평균입니다.">
      <Curves
        label="돌연변이 비율에 따른 유전적 다양성의 변화"
        unit=""
        max={1}
        curves={[
          { name: "돌연변이 0%", color: INK, dashed: true, values: MUTATION_CURVES.r0.diversity },
          { name: "3%", color: ORANGE, values: MUTATION_CURVES["r0.03"].diversity },
          { name: "12%", color: BLUE, values: MUTATION_CURVES["r0.12"].diversity },
          { name: "50%", color: GREEN, values: MUTATION_CURVES["r0.5"].diversity },
        ]}
      />
    </Figure>
  );
}
export function PressureCurves() {
  return (
    <Figure title="세게 고르면 빨리 오르고 일찍 멈출까" caption="토너먼트 크기에 따른 역대 1등입니다. 씨앗 20개의 평균입니다.">
      <Curves
        label="토너먼트 크기에 따른 세대별 최고 거리"
        curves={[
          { name: "1마리(고르지 않음)", color: INK, dashed: true, values: PRESSURE_CURVES.t1.best },
          { name: "2마리", color: ORANGE, values: PRESSURE_CURVES.t2.best },
          { name: "5마리", color: BLUE, values: PRESSURE_CURVES.t5.best },
          { name: "20마리", color: VIOLET, values: PRESSURE_CURVES.t20.best },
        ]}
      />
    </Figure>
  );
}
export function WaveFigure() {
  return (
    <Figure title="위상차가 방향과 거리를 정한다" caption="애벌레의 모든 근육에 같은 진폭(30%)과 빠르기를 주고 이웃 사이의 위상차만 바꾸어 12초 달린 거리입니다. 왼쪽과 오른쪽이 거의 뒤집힌 모양인 것은 몸이 좌우로 똑같기 때문입니다.">
      <Curves
        label="이웃한 근육의 위상차에 따라 애벌레가 간 거리. 마이너스 72도에서 8.6미터로 가장 멀다"
        from={-180}
        xStep={9}
        xName="위상차(도)"
        curves={[
          { name: "1.2Hz", color: BLUE, values: WAVES["caterpillar-0.6"] },
          { name: "0.8Hz", color: ORANGE, dashed: true, values: WAVES["caterpillar-0.35"] },
        ]}
      />
    </Figure>
  );
}
