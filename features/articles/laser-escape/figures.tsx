import { Bars, Figure, Steps } from "../face-match/figures";

const BLUE = "#2946E8";
const ORANGE = "#D9622B";
const INK = "#151723";
const GRAY = "#8A8FA3";

export function PoseSteps() {
  return (
    <Figure title="영상 한 장이 관절이 되기까지" caption="첫 장에서만 사람을 찾고, 그다음부터는 앞 장의 관절로 볼 자리를 정합니다.">
      <Steps
        steps={[
          { name: "사람 찾기", body: "얼굴을 실마리로 사람의 가운데와 크기, 기운 각도를 짐작합니다.", data: "224 × 224" },
          { name: "오려 내기", body: "몸이 바로 서고 가득 차도록 돌리고 늘려 오립니다.", data: "256 × 256 × 3" },
          { name: "관절 재기", body: "신경망이 점의 자리와 신뢰도를 숫자로 내놓습니다.", data: "점 33개 × 값 5개" },
          { name: "되돌리기", body: "오린 그림의 자리를 원래 영상의 자리로 되돌립니다.", data: "x, y는 0~1" },
          { name: "고르기", body: "앞 장들과 섞어 떨림을 줄입니다.", data: "약 18ms 늦음" },
          { name: "다음 자리", body: "보조 점으로 다음 장에서 오릴 곳을 정합니다.", data: "1번을 건너뜀" },
        ]}
      />
    </Figure>
  );
}
export function DelegateFigure() {
  return (
    <Figure title="입력 크기를 바꿔도 추론 시간은 거의 같습니다" caption="Apple M4, Chrome. 설정마다 160장을 넣고 앞의 10장을 뺀 평균입니다. 카메라에서 받는 시간은 들어 있지 않습니다.">
      <Bars
        max={14}
        unit="ms"
        rows={[
          { label: "CPU, 짧은 변 128", value: 11.06 },
          { label: "CPU, 짧은 변 256", value: 11.24, strong: true, note: "게임이 쓰는 크기" },
          { label: "CPU, 짧은 변 480", value: 11.89 },
          { label: "GPU, 짧은 변 128", value: 7.86 },
          { label: "GPU, 짧은 변 256", value: 6.28 },
          { label: "GPU, 짧은 변 480", value: 6.52 },
        ]}
      />
    </Figure>
  );
}
/** 몸을 이루는 도형. 게임의 판정 크기(어깨너비 1)를 그대로 옮긴다. */
export function BodyFigure() {
  const u = 58;
  const at = (x: number, y: number) => `${(180 + x * u).toFixed(1)} ${(74 + y * u).toFixed(1)}`;
  const limb = (a: string, b: string, r: number) => <path key={a + b} d={`M${a}L${b}`} stroke={BLUE} strokeWidth={r * 2 * u} />;
  const [l, r, el, er, wl, wr] = [at(-0.5, 0), at(0.5, 0), at(-0.98, 0.5), at(1.05, -0.3), at(-1.3, 1), at(1.3, -0.95)];
  return (
    <Figure title="게임이 보는 몸" caption="머리는 원, 팔은 뼈마다 캡슐, 몸통은 네 점을 이은 다각형입니다. 레이저는 이 가운데 머리를, 서서 할 때는 몸통까지 노립니다.">
      <svg viewBox="0 0 360 180" role="img" aria-label="원과 캡슐과 다각형으로 이루어진 상반신" className="mx-auto block w-full max-w-xl">
        <g strokeLinecap="round" fill="none" strokeOpacity="0.5">
          {limb(l, el, 0.102)}
          {limb(el, wl, 0.085)}
          {limb(r, er, 0.102)}
          {limb(er, wr, 0.085)}
        </g>
        <path d={`M${l}L${r}L${at(0.4, 1.5)}L${at(-0.4, 1.5)}z`} fill={BLUE} fillOpacity="0.3" stroke={BLUE} strokeWidth="2" />
        <circle cx="180" cy={74 - 0.72 * u} r={0.33 * 0.85 * u} fill={BLUE} fillOpacity="0.3" stroke={BLUE} strokeWidth="2" />
        {[l, r, el, er, wl, wr].map((p) => <circle key={p} cx={p.split(" ")[0]} cy={p.split(" ")[1]} r="4" fill={INK} />)}
        <g fontSize="12" fill={INK}>
          <text x="204" y="28">머리: 원</text>
          <text x="36" y="86">팔: 캡슐</text>
          <text x="212" y="140">몸통: 다각형</text>
        </g>
      </svg>
    </Figure>
  );
}
export function SmoothFigure() {
  return (
    <Figure title="똑같은 그림을 세 설정에 넣었을 때 코와 어깨의 떨림" caption="멈춘 그림에 장마다 새 잡음을 섞어 넣고, 한 장 사이에 옮겨 간 거리를 어깨너비로 나눈 것입니다. 손목은 0.37%와 2.17%였습니다.">
      <Bars
        max={1.2}
        unit="%"
        rows={[
          { label: "VIDEO, 1명", value: 0.13, strong: true, note: "내부 평활 켜짐" },
          { label: "VIDEO, 2명", value: 1.037, note: "꺼짐" },
          { label: "IMAGE", value: 1.037, note: "꺼짐" },
        ]}
      />
    </Figure>
  );
}
const TRADE = [
  { name: "거르지 않음", lag: 0, shake: 0.755, x: 8, y: 4 },
  { name: "이동 평균 3장", lag: 32, shake: 0.307, x: 8, y: -2 },
  { name: "이동 평균 5장", lag: 66, shake: 0.151, x: 0, y: 17, mid: true },
  { name: "이동 평균 9장", lag: 132, shake: 0.089, x: 10, y: 17, end: true },
  { name: "지수 평균 0.7", lag: 14, shake: 0.475, x: 8, y: 4 },
  { name: "지수 평균 0.4", lag: 48, shake: 0.249, x: 8, y: 4 },
  { name: "지수 평균 0.2", lag: 120, shake: 0.12, x: 12, y: -10, end: true },
  { name: "칼만 q=20", lag: 0, shake: 0.562, x: 8, y: 4 },
  { name: "칼만 q=2", lag: 0, shake: 0.391, x: 8, y: 4 },
  { name: "One Euro 0.5·10", lag: 22, shake: 0.103, x: -4, y: 18, own: true },
  { name: "One Euro 0.3·25", lag: 10, shake: 0.144, own: true, x: 0, y: 0, bare: true },
];
/** 떨림과 늦음. 왼쪽 아래일수록 좋다. */
export function TradeFigure() {
  const x = (v: number) => 40 + (v / 140) * 306;
  const y = (v: number) => 206 - (v / 0.8) * 190;
  return (
    <Figure title="떨림을 줄이면 얼마나 늦어지는가" caption="내부 평활을 끈 실제 코 좌표에 여러 필터를 건 결과입니다. 왼쪽 아래로 갈수록 좋습니다. 이름을 적지 않은 파란 점은 One Euro 0.3·25이며 10ms, 0.144%입니다.">
      <svg viewBox="0 0 360 244" role="img" aria-label="가로는 늦은 시간, 세로는 떨림. One Euro가 왼쪽 아래에 있다" className="block w-full">
        {[0, 0.2, 0.4, 0.6, 0.8].map((t) => (
          <g key={t}>
            <path d={`M40 ${y(t)}H350`} stroke={INK} strokeOpacity={t ? 0.12 : 0.6} />
            <text x="34" y={y(t) + 4} textAnchor="end" fontSize="11" fill={INK}>{t}</text>
          </g>
        ))}
        {[0, 50, 100].map((t) => <text key={t} x={x(t)} y="221" textAnchor="middle" fontSize="11" fill={INK}>{t}ms</text>)}
        <text x="350" y="238" textAnchor="end" fontSize="11" fill={INK}>움직일 때 늦음</text>
        <text x="46" y="12" fontSize="11" fill={INK}>떨림(어깨너비의 %)</text>
        {TRADE.map((p) => (
          <g key={p.name}>
            <circle cx={x(p.lag)} cy={y(p.shake)} r="5" fill={p.own ? BLUE : GRAY} stroke="#fff" strokeWidth="1.5" />
            {!p.bare && <text x={x(p.lag) + p.x} y={y(p.shake) + p.y} textAnchor={p.end ? "end" : p.mid ? "middle" : "start"} fontSize="11" fill={INK}>{p.name}</text>}
          </g>
        ))}
      </svg>
    </Figure>
  );
}
export function YawFigure() {
  const deg = [0, 15, 30, 45, 60];
  const rows = [
    { name: "만세", color: BLUE, values: [100, 99.2, 96.8, 92.4, 85.9] },
    { name: "두 팔 벌리기", color: ORANGE, values: [100, 99.5, 98, 94.7, 87.6] },
  ];
  const x = (i: number) => 40 + i * 76;
  const y = (v: number) => 140 - ((v - 80) / 20) * 122;
  return (
    <Figure title="똑같은 자세를 카메라 옆에서 볼 때의 점수" caption="두께가 없는 판판한 자세를 계산으로 돌린 값입니다. 실제 사람을 여러 각도에서 찍은 것이 아닙니다. 세로축은 80점에서 시작합니다.">
      <svg viewBox="0 0 360 166" role="img" aria-label="각도가 커질수록 점수가 내려가 60도에서 약 86점" className="block w-full">
        {[80, 90, 100].map((t) => (
          <g key={t}>
            <path d={`M40 ${y(t)}H350`} stroke={INK} strokeOpacity={t === 80 ? 0.6 : 0.12} />
            <text x="34" y={y(t) + 4} textAnchor="end" fontSize="11" fill={INK}>{t}</text>
          </g>
        ))}
        {deg.map((d, i) => <text key={d} x={x(i)} y="158" textAnchor="middle" fontSize="11" fill={INK}>{d}°</text>)}
        {rows.map((r) => (
          <g key={r.name}>
            <path d={r.values.map((v, i) => `${i ? "L" : "M"}${x(i)} ${y(v)}`).join("")} fill="none" stroke={r.color} strokeWidth="2.4" strokeDasharray={r.color === ORANGE ? "6 4" : undefined} />
            {r.values.map((v, i) => <circle key={i} cx={x(i)} cy={y(v)} r="4" fill={r.color} />)}
          </g>
        ))}
      </svg>
      <ul className="mt-1 flex flex-wrap gap-x-4 text-[14px]">
        {rows.map((r) => (
          <li key={r.name} className="flex items-center gap-1.5">
            <span aria-hidden="true" className="w-5 border-t-[3px]" style={{ borderColor: r.color, borderStyle: r.color === ORANGE ? "dashed" : "solid" }} />
            {r.name}
          </li>
        ))}
      </ul>
    </Figure>
  );
}
/** 세 시계가 도는 모습. */
export function ClockFigure() {
  const x = (ms: number) => 8 + ms * 2.55;
  const shots = [4, 37.3, 70.7, 104];
  return (
    <Figure title="카메라, 추론, 화면은 저마다의 박자로 돕니다" caption="카메라는 33.3ms마다 찍고 추론은 14ms가 걸리며 화면은 16.7ms마다 그린다고 놓은 그림입니다.">
      <svg viewBox="0 0 360 190" role="img" aria-label="세 줄의 시간표. 화면을 두 번 그리는 동안 추론은 한 번 끝난다" className="block w-full">
        {[34, 94, 154].map((y) => <path key={y} d={`M8 ${y}H352`} stroke={INK} strokeOpacity="0.2" />)}
        {shots.map((t, i) => (
          <g key={t}>
            <circle cx={x(t)} cy="34" r="6" fill={ORANGE} />
            <path d={`M${x(t)} 40L${x(t + 8)} 84`} stroke={INK} strokeOpacity="0.5" />
            <rect x={x(t + 8)} y="84" width={14 * 2.55} height="20" rx="4" fill={BLUE} />
            {i < 3 && <path d={`M${x(t + 22)} 104L${x(Math.ceil((t + 22) / 16.7) * 16.7)} 148`} stroke={INK} strokeOpacity="0.5" />}
          </g>
        ))}
        {Array.from({ length: 9 }, (_, i) => <rect key={i} x={x(i * 16.7) - 3} y="146" width="6" height="16" fill={INK} />)}
        <g fontSize="12" fill={INK} stroke="#F8F8F3" strokeWidth="5" paintOrder="stroke">
          <text x="8" y="14">카메라가 찍은 때</text>
          <text x="8" y="74">Worker의 추론</text>
          <text x="8" y="134">화면을 그린 때</text>
        </g>
        <text x="352" y="184" textAnchor="end" fontSize="11" fill={INK}>시간 →</text>
      </svg>
    </Figure>
  );
}
export function JudgeFigure() {
  return (
    <Figure title="맞았어야 할 공격을 놓친 비율" caption="가상의 몸과 레이저로 4,000번 견준 결과입니다. 추론 15fps, 결과가 120ms 늦게 오는 조건이며 실제 사람의 기록이 아닙니다.">
      <Bars
        max={25}
        unit="%"
        rows={[
          { label: "결과가 도착한 때의 레이저와 견줌", value: 22.6 },
          { label: "찍은 때의 레이저와 견줌", value: 6.4 },
          { label: "찍은 때와 견주고 두 장 사이도 이어서 봄", value: 0.8, strong: true },
        ]}
      />
    </Figure>
  );
}
