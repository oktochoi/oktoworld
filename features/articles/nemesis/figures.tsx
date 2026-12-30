import { Bars, Figure, Steps } from "../face-match/figures";

const BLUE = "#2946E8";
const ORANGE = "#D9622B";
const INK = "#151723";
const GRAY = "#8A8FA3";

/** 여러 선을 한 축에 그린다. 이름은 선 끝이 아니라 범례에 둔다. */
function Lines({ label, series, ticks, max, start, end, mark }: { label: string; series: { name: string; color: string; dashed?: boolean; values: number[] }[]; ticks: number[]; max: number; start: string; end: string; mark?: { at: number; text: string } }) {
  const n = series[0].values.length - 1;
  const x = (i: number) => 34 + (i / n) * 316;
  const y = (v: number) => 150 - (v / max) * 134;
  return (
    <div>
      <svg viewBox="0 0 360 172" role="img" aria-label={label} className="block w-full">
        {ticks.map((t) => (
          <g key={t}>
            <path d={`M34 ${y(t)}H350`} stroke={INK} strokeOpacity={t ? 0.12 : 0.6} />
            <text x="28" y={y(t) + 4} textAnchor="end" fontSize="11" fill={INK}>{t}</text>
          </g>
        ))}
        {mark && (
          <>
            <path d={`M${x(mark.at)} 10V150`} stroke={INK} strokeDasharray="3 4" />
            <text x={x(mark.at) + 5} y="18" fontSize="11" fill={INK}>{mark.text}</text>
          </>
        )}
        {series.map((s) => (
          <path key={s.name} d={s.values.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join("")} fill="none" stroke={s.color} strokeWidth="2.4" strokeLinejoin="round" strokeDasharray={s.dashed ? "6 4" : undefined} />
        ))}
        <text x="34" y="167" fontSize="11" fill={INK}>{start}</text>
        <text x="350" y="167" textAnchor="end" fontSize="11" fill={INK}>{end}</text>
      </svg>
      <ul className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-[14px]">
        {series.map((s) => (
          <li key={s.name} className="flex items-center gap-1.5">
            <span aria-hidden="true" className="w-5 border-t-[3px]" style={{ borderColor: s.color, borderStyle: s.dashed ? "dashed" : "solid" }} />
            {s.name}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function StatesFigure() {
  return (
    <Figure title="움직임이 표가 되고 표가 조준이 되기까지" caption="0.2초마다 한 번씩 이 과정을 거칩니다. 누른 키는 어디에도 들어가지 않습니다.">
      <Steps
        steps={[
          { name: "보기", body: "0.2초 전 플레이어의 자리와 빠르기를 봅니다.", data: "x, y, vx, vy" },
          { name: "이름 붙이기", body: "빠르기를 열 가지 움직임 가운데 하나로 바꿉니다.", data: "오른쪽, 위, 멈춤, 대시…" },
          { name: "맞혀 보기", body: "배우기 전에 먼저 예측하고 맞았는지 적습니다.", data: "정답 / 시도" },
          { name: "세기", body: "지금 움직임의 줄에서 다음 움직임의 칸에 1을 더합니다.", data: "10 × 10칸" },
          { name: "곱하기", body: "표를 여러 번 곱해 몇 걸음 뒤의 확률을 얻습니다.", data: "확률 10개" },
          { name: "겨누기", body: "확률마다 갈 거리를 곱해 더한 자리를 겨눕니다.", data: "x, y" },
        ]}
      />
    </Figure>
  );
}
export function PredictFigure() {
  return (
    <Figure title="0.2초 뒤의 움직임을 맞힌 비율" caption="모의 플레이어 8종이 60초씩 30판 싸운 기록. 판마다 구한 비율의 평균이며 95% 신뢰구간은 ±2.4~2.7%p입니다.">
      <Bars
        max={100}
        unit="%"
        rows={[
          { label: "직전 두 움직임을 보는 표", value: 49.8 },
          { label: "지금 움직임을 보는 표", value: 57.2 },
          { label: "지금 움직임을 보는 표 + 이어 간다는 믿음", value: 62.9, strong: true },
          { label: "늘 ‘하던 대로’라고만 말하기", value: 62.9 },
        ]}
      />
    </Figure>
  );
}
export function TurnFigure() {
  return (
    <Figure title="움직임이 바뀐 순간, 어디로 바뀌는지 맞힌 비율" caption="‘하던 대로’라고만 말하면 이 순간은 늘 틀립니다. 나머지 아홉 가운데 아무거나 고르면 11%입니다.">
      <Bars
        max={100}
        unit="%"
        rows={[
          { label: "일정한 방향", value: 71.7, strong: true },
          { label: "반복 원형", value: 34, strong: true },
          { label: "고정 회피", value: 33.6, strong: true },
          { label: "중간에 바꿈", value: 27.1, strong: true },
          { label: "공격적", value: 25.4, strong: true },
          { label: "방어적", value: 22.5, strong: true },
          { label: "신중한 회피", value: 18, strong: true },
          { label: "무작위", value: 16.1, strong: true },
        ]}
      />
    </Figure>
  );
}
export function RegretFigure() {
  return (
    <Figure title="1,000번 고르는 동안 쌓인 후회" caption="적중률이 10, 18, 25, 33, 45%인 다섯 전략. 2,000번 되풀이한 평균입니다. 아래 그림은 500번째에 순서를 거꾸로 뒤집었습니다.">
      <div className="space-y-6">
        <div>
          <p className="mb-1 text-[15px] font-semibold">상대가 그대로일 때</p>
          <Lines
            label="1,000번째의 후회: 탐욕 142, UCB1 85, 가끔 딴짓 46, 톰프슨 30"
            max={190}
            ticks={[0, 50, 100, 150]}
            start="처음"
            end="1,000번"
            series={[
              { name: "탐욕", color: GRAY, values: [0, 15, 29, 43, 58, 72, 86, 100, 114, 128, 142] },
              { name: "가끔 딴짓(ε=0.1)", color: INK, dashed: true, values: [0, 11, 18, 23, 27, 31, 34, 37, 40, 43, 46] },
              { name: "UCB1", color: ORANGE, values: [0, 15, 26, 37, 46, 53, 61, 67, 74, 79, 85] },
              { name: "톰프슨", color: BLUE, values: [0, 11, 17, 20, 23, 24, 26, 27, 28, 29, 30] },
            ]}
          />
        </div>
        <div>
          <p className="mb-1 text-[15px] font-semibold">중간에 상대가 바뀔 때</p>
          <Lines
            label="1,000번째의 후회: 가끔 딴짓 169, 톰프슨 132, 잊는 톰프슨 109, UCB1 98"
            max={190}
            ticks={[0, 50, 100, 150]}
            start="처음"
            end="1,000번"
            mark={{ at: 5, text: "뒤집힘" }}
            series={[
              { name: "가끔 딴짓(ε=0.1)", color: INK, dashed: true, values: [0, 11, 18, 23, 27, 31, 62, 93, 122, 147, 169] },
              { name: "UCB1", color: ORANGE, values: [0, 15, 26, 37, 46, 53, 66, 75, 83, 90, 98] },
              { name: "톰프슨", color: BLUE, values: [0, 11, 17, 20, 23, 24, 57, 85, 107, 122, 132] },
              { name: "잊는 톰프슨", color: BLUE, dashed: true, values: [0, 13, 23, 33, 43, 53, 69, 79, 89, 99, 109] },
            ]}
          />
        </div>
      </div>
    </Figure>
  );
}
export function DecideFigure() {
  return (
    <Figure title="NEMESIS가 한 번 결정하는 순서" caption="공격 하나가 끝나고 잠깐 쉰 다음마다 되풀이합니다.">
      <Steps
        steps={[
          { name: "쓸 수 있는 것", body: "대기 중이거나 아직 없는 공격을 지웁니다.", data: "공격 15 → n개" },
          { name: "성적", body: "행동마다 가장 기대되는 공격을 하나 고릅니다.", data: "0~1" },
          { name: "상황 점수", body: "거리, 체력, 위협, 가림을 곡선에 넣어 더합니다.", data: "행동 11개의 점수" },
          { name: "질림", body: "방금 했거나 자주 한 행동의 점수를 깎습니다.", data: "× 0.5, × (1 − 0.6r)" },
          { name: "확률", body: "소프트맥스로 점수를 확률로 바꿉니다.", data: "합이 1" },
          { name: "뽑기", body: "그 확률대로 하나를 뽑습니다.", data: "행동 1개" },
        ]}
      />
    </Figure>
  );
}
export function HeatFigure() {
  return (
    <Figure title="온도에 따라 1위 행동을 고른 비율" caption="같은 상황에서 20,000번 골랐습니다. 온도가 높으면 점수가 거의 뜻을 잃습니다. 행동은 열한 가지라 고르게 고르면 9%입니다.">
      <Bars
        max={100}
        unit="%"
        rows={[
          { label: "온도 0.02", value: 85 },
          { label: "온도 0.05", value: 63 },
          { label: "온도 0.12", note: "게임이 쓰는 값", value: 40, strong: true },
          { label: "온도 0.3", value: 21 },
          { label: "온도 1", value: 12 },
        ]}
      />
    </Figure>
  );
}
export function MeetFigure() {
  return (
    <Figure title="상대가 빨라질수록 답이 있는 경우" caption="거리 150~600px, 방향은 고르게 뽑은 20,000번. 탄환보다 느린 상대에게는 언제나 답이 있습니다.">
      <Bars
        max={100}
        unit="%"
        rows={[
          { label: "탄환의 0.95배", value: 100, strong: true },
          { label: "1.05배", value: 39.9, strong: true },
          { label: "1.3배", value: 27.9, strong: true },
          { label: "2배", value: 16.9, strong: true },
        ]}
      />
    </Figure>
  );
}
const MINDS: [string, random: number, linear: number, adaptive: number][] = [
  ["일정한 방향", 287, 414, 347],
  ["반복 원형", 280, 370, 350],
  ["중간에 바꿈", 280, 378, 333],
  ["공격적", 267, 329, 312],
  ["방어적", 207, 260, 221],
  ["무작위", 242, 254, 292],
  ["고정 회피", 239, 178, 327],
];
export function MindsFigure() {
  const x = (v: number) => `${((v - 100) / 350) * 100}%`;
  const dots = [
    { name: "무작위", color: GRAY, i: 1 },
    { name: "등속 예측", color: ORANGE, i: 2 },
    { name: "학습", color: BLUE, i: 3 },
  ] as const;
  return (
    <Figure title="60초 동안 준 피해" caption="50판의 평균. 95% 신뢰구간은 ±14~22입니다. 가로축은 100에서 시작합니다.">
      <ul className="space-y-3">
        {MINDS.map((row) => (
          <li key={row[0]} className="grid grid-cols-[84px_1fr] items-center gap-3 text-[15px]">
            <span>{row[0]}</span>
            <span role="img" aria-label={`무작위 ${row[1]}, 등속 예측 ${row[2]}, 학습 ${row[3]}`} className="relative mx-2 block h-6">
              <span className="absolute inset-x-0 top-1/2 h-px bg-ink/20" />
              {dots.map((d) => (
                <span key={d.name} title={`${d.name} ${row[d.i]}`} className="absolute top-1/2 size-[15px] -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-paper" style={{ left: x(row[d.i]), background: d.color }} />
              ))}
            </span>
          </li>
        ))}
        <li aria-hidden="true" className="grid grid-cols-[84px_1fr] gap-3 text-[13px]">
          <span />
          <span className="mx-2 flex justify-between tabular-nums">
            <span>100</span>
            <span>275</span>
            <span>450</span>
          </span>
        </li>
      </ul>
      <ul className="mt-2 flex flex-wrap gap-x-4 text-[14px]">
        {dots.map((d) => (
          <li key={d.name} className="flex items-center gap-1.5">
            <span aria-hidden="true" className="size-3 rounded-full" style={{ background: d.color }} />
            {d.name}
          </li>
        ))}
      </ul>
    </Figure>
  );
}
export function MemoryFigure() {
  return (
    <Figure title="처음 20초 동안 받은 피해" caption="같은 상대와 60초씩 세 판을 먼저 치른 적과 처음 만난 적. 50판의 평균이며 차이의 신뢰구간은 ±11~15입니다. 0을 넘어 뚜렷한 것은 고정 회피와 반복 원형뿐입니다.">
      <Bars
        max={140}
        rows={[
          { label: "고정 회피, 처음 만남", value: 68 },
          { label: "고정 회피, 기억함", value: 126, strong: true },
          { label: "반복 원형, 처음 만남", value: 102 },
          { label: "반복 원형, 기억함", value: 121, strong: true },
          { label: "중간에 바꿈, 처음 만남", value: 102 },
          { label: "중간에 바꿈, 기억함", value: 104, strong: true },
        ]}
      />
    </Figure>
  );
}
