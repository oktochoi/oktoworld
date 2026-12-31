import { Bars, Figure } from "../face-match/figures";
import { TEAL, VIOLET } from "./top-view";

const INK = "#151723";
/** 상태 배열 하나를 어떻게 나눠 쓰는가. 11층 기준. */
export function LayoutFigure() {
  const parts = [["도둑과 세계", 32, "#2946E8"], ["장치 10개 × 6", 60, TEAL], ["경비 13", 13, "#D9622B"], ["분신 3 × 8", 24, VIOLET]] as const;
  return (
    <Figure title="세계 전체가 숫자 129개로 된 줄 하나" caption="11층의 상태입니다. 층마다 장치와 경비의 수가 달라 68개에서 135개까지 바뀝니다. 벽처럼 변하지 않는 것은 넣지 않습니다.">
      <div className="flex h-12 overflow-hidden rounded-control" aria-hidden="true">
        {parts.map(([name, n, color]) => <span key={name} style={{ width: `${(n / 129) * 100}%`, background: color }} className="border-r-2 border-paper last:border-0" />)}
      </div>
      <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-[15px] sm:grid-cols-4">
        {parts.map(([name, n, color]) => <li key={name} className="flex items-baseline gap-2"><span aria-hidden="true" className="size-3 shrink-0 rounded-sm" style={{ background: color }} /><span>{name} <b className="tabular-nums">{n}</b></span></li>)}
      </ul>
    </Figure>
  );
}
export function CloneFigure() {
  return (
    <Figure title="한 순간을 베끼는 시간(µs)" caption="Apple M4, Node 26. 앞의 둘은 게임이 쓰는 숫자 129개의 배열이고, 뒤의 둘은 비슷한 내용을 이름표 달린 객체로 적은 것입니다. 다섯 묶음의 가운데 값입니다.">
      <Bars max={10} unit="µs" rows={[{ label: "잡아 둔 고리에 덮어쓰기", value: 0.03, strong: true }, { label: "slice로 새 배열 만들기", value: 0.18 }, { label: "JSON으로 바꿨다가 되읽기", value: 5.1 }, { label: "structuredClone", value: 9.9 }]} />
    </Figure>
  );
}
/** 되감을 때마다 갈라지는 시간선. */
export function BranchFigure() {
  return (
    <Figure title="되감을 때마다 시간선이 갈라진다" caption="가로는 게임 시각입니다. 점선은 버려진 미래입니다. 세계는 그 미래를 잊지만 그 안의 나는 분신의 기록으로 남아 같은 시각에 다시 나타납니다.">
      <svg viewBox="0 0 360 170" role="img" aria-label="첫 번째 시간선이 5초에서 2초로 돌아가 두 번째로, 두 번째가 6초에서 3초로 돌아가 세 번째로 갈라지는 그림" className="mx-auto block w-full max-w-[560px]" fontSize="12">
        {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((t) => <g key={t}><path d={`M${30 + t * 39} 18V146`} stroke={INK} strokeOpacity="0.1" /><text x={30 + t * 39} y="162" textAnchor="middle">{t}초</text></g>)}
        <g fill="none" strokeWidth="4" strokeLinecap="round">
          <path d="M30 36H108" stroke={INK} />
          <path d="M108 36H225" stroke={VIOLET} strokeDasharray="1 8" />
          <path d="M225 36C240 60 96 58 108 80" stroke={INK} strokeWidth="1.5" strokeDasharray="4 4" />
          <path d="M108 80H147" stroke={INK} />
          <path d="M147 80H264" stroke={TEAL} strokeDasharray="1 8" />
          <path d="M264 80C279 104 135 102 147 124" stroke={INK} strokeWidth="1.5" strokeDasharray="4 4" />
          <path d="M147 124H342" stroke={INK} />
        </g>
        <path d="M147 134H225" stroke={VIOLET} strokeWidth="5" />
        <path d="M147 142H264" stroke={TEAL} strokeWidth="5" />
        <text x="232" y="32" fontWeight="700">첫 번째 분신의 기록</text>
        <text x="272" y="76" fontWeight="700">두 번째 기록</text>
        <text x="346" y="118" textAnchor="end" fontWeight="700">지금의 세계</text>
      </svg>
    </Figure>
  );
}
export function OrderFigure() {
  const steps = [["움직이는 바닥", "바닥이 먼저 가고, 위에 선 나를 데려간다"], ["나", "입력을 읽어 걷고 만진다"], ["분신", "태어난 순서대로, 기록된 자리로 걷고 만진다"], ["장치", "발판, 문, 거울, 빛을 다시 구한다"], ["경비", "모두 움직인 뒤의 자리를 본다"], ["부딪힘", "빛과 경비에 닿았는가"], ["얻음", "잡히지 않았을 때만 줍고 나간다"], ["저장", "이 걸음의 끝을 고리에 적는다"]];
  return (
    <Figure title="한 걸음, 60분의 1초 안의 순서">
      <ol className="grid gap-px overflow-hidden rounded-cover bg-ink/25 sm:grid-cols-2">
        {steps.map(([name, body], i) => <li key={name} className="flex gap-3 bg-lilac p-3 text-[15px] leading-snug"><b className="text-blue tabular-nums">{i + 1}</b><span><b>{name}</b><br />{body}</span></li>)}
      </ol>
    </Figure>
  );
}
export function GateFigure() {
  return (
    <Figure title="200,000번 물었을 때 어디서 대답이 끝났는가" caption="경비와 도둑을 경비가 있는 전시실 여섯 곳의 아무 데나 놓고 물었습니다. 광선까지 쏘아야 했던 것은 5.9%뿐입니다.">
      <Bars max={100} unit="%" rows={[{ label: "너무 멀다", value: 69.5 }, { label: "시야각 밖이다", value: 24.6 }, { label: "벽이나 기둥에 가렸다", value: 1.7 }, { label: "보인다", value: 4.2, strong: true }]} />
    </Figure>
  );
}
export function OpenedFigure() {
  return (
    <Figure title="02층을 풀 때까지 펼친 상태의 수" caption="결정 하나를 12걸음(0.2초)으로 묶었습니다. 괄호 안은 찾은 길의 길이입니다. 한 번씩만 돌려도 언제나 같은 수가 나옵니다.">
      <Bars max={40602} rows={[{ label: "어림값 없이", note: "(9.4초)", value: 40602 }, { label: "어림값 1배", note: "(9.2초)", value: 7437 }, { label: "1.2배, 만들 때 쓰는 값", note: "(9.4초)", value: 4939, strong: true }, { label: "2배", note: "(9.6초)", value: 1701 }, { label: "4배", note: "(9.0초)", value: 345 }]} />
    </Figure>
  );
}
/** 등각에서 세 축이 화면에 눕는 방향과 길이. */
export function AxisFigure() {
  const u = 74;
  const c = Math.cos(Math.PI / 6) * u;
  const s = Math.sin(Math.PI / 6) * u;
  return (
    <Figure title="등각 투영의 세 축" caption="세 축은 화면에서 120°씩 벌어지고 모두 0.816배로 줄어듭니다. 바닥의 네모 칸은 가로가 세로의 √3배인 마름모가 됩니다.">
      <svg viewBox="0 0 360 196" role="img" aria-label="x축은 오른쪽 아래, z축은 왼쪽 아래, y축은 위로 뻗은 등각 좌표와 마름모 바닥 칸" className="mx-auto block w-full max-w-[560px]" fontSize="13">
        <g transform="translate(96 98)">
          <path d={`M0 0L${c} ${s}L0 ${2 * s}L${-c} ${s}Z`} fill="#DDE2FF" />
          <g strokeWidth="4" strokeLinecap="round" fill="none">
            <path d={`M0 0L${c} ${s}`} stroke="#D9622B" />
            <path d={`M0 0L${-c} ${s}`} stroke={TEAL} />
            <path d={`M0 0V${-u}`} stroke="#2946E8" />
          </g>
          <text x={c + 6} y={s + 5} fontWeight="700">x</text><text x={-c - 14} y={s + 5} fontWeight="700">z</text><text x="8" y={-u + 6} fontWeight="700">y</text>
          <path d="M16 9A18 18 0 0 0 0-18" fill="none" stroke={INK} /><text x="20" y="-8">120°</text>
        </g>
        <g transform="translate(266 60)">
          <path d="M0 0L73.5 42.4L0 84.8L-73.5 42.4Z" fill="#DDE2FF" stroke={INK} strokeWidth="1.5" />
          <path d="M-73.5 100H73.5" stroke={INK} /><path d="M86 0V84.8" stroke={INK} />
          <text y="118" textAnchor="middle">√2 = 1.414</text><text x="-2" y="46" textAnchor="middle">0.816</text>
        </g>
      </svg>
    </Figure>
  );
}
