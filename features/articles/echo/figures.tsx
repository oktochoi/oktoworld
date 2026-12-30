import { DT, HIT, BODY } from "@/engines/echo/rules";
import { Bars, Figure } from "@/features/articles/face-match/figures";
import { FixedClock } from "@/features/games/echo/clock";

const INK = "#151723";
const BLUE = "#2946E8";
const ORANGE = "#D9622B";

/** 기록이 차면 그대로 분신에게 넘어가는 모습. */
export function HandoverFigure() {
  const x = (second: number) => 74 + second * 12.8;
  const rows = [
    { name: "지금의 나", from: 0, to: 40, color: BLUE },
    { name: "분신 1", from: 10, to: 40, color: ORANGE },
    { name: "분신 2", from: 20, to: 40, color: ORANGE },
    { name: "분신 3", from: 30, to: 40, color: ORANGE },
  ];
  return (
    <Figure title="다 찬 기록이 새 분신이 된다" caption="칸 하나가 10초짜리 기록이고 글자가 그 내용입니다. 위에서 다 적은 칸이 아래로 내려가 되풀이됩니다. 복사하지 않고 주인만 바뀝니다.">
      <svg viewBox="0 0 600 210" role="img" aria-label="10초마다 기록 하나가 새 분신으로 넘어가 반복된다" className="block w-full">
        {rows.map(({ name, from, to, color }, row) => (
          <g key={name}>
            <text x="0" y={34 + row * 44} fontSize="16" fontWeight="700" fill={INK}>
              {name}
            </text>
            {Array.from({ length: (to - from) / 10 }, (_, i) => (
              <g key={i}>
                <rect x={x(from + i * 10) + 2} y={12 + row * 44} width="124" height="32" rx="5" fill={color} fillOpacity={row ? (i ? 0.16 : 0.3) : 0.85} />
                <text x={x(from + i * 10) + 64} y={34 + row * 44} textAnchor="middle" fontSize="16" fontWeight="600" fill={row ? INK : "#fff"}>
                  {row ? ["가", "나", "다"][row - 1] : ["가", "나", "다", "라"][i]}
                </text>
              </g>
            ))}
          </g>
        ))}
        {[0, 10, 20, 30, 40].map((second) => (
          <g key={second}>
            <path d={`M${x(second)} 8V188`} stroke={INK} strokeOpacity="0.35" strokeDasharray="3 4" />
            <text x={x(second)} y="206" textAnchor={second === 40 ? "end" : "middle"} fontSize="15" fill={INK}>
              {second}초
            </text>
          </g>
        ))}
      </svg>
    </Figure>
  );
}

/** 마지막 5초만 남기는 고리. */
export function RingFigure() {
  const n = 20;
  const head = 7;
  const at = (i: number, r: number) => {
    const a = (i / n) * Math.PI * 2 - Math.PI / 2;
    return [Number((150 + Math.cos(a) * r).toFixed(1)), Number((134 + Math.sin(a) * r).toFixed(1))] as const;
  };
  return (
    <Figure title="자리를 돌려 쓰는 원형 버퍼" caption="진할수록 최근에 적은 칸입니다. 다음에 적을 자리에는 가장 오래된 것이 있습니다. 새로 만들거나 앞으로 당기는 칸이 하나도 없습니다. 실제로는 300칸입니다.">
      <svg viewBox="0 0 480 268" role="img" aria-label="고리 모양으로 늘어선 칸과 다음에 적을 자리를 가리키는 화살표" className="mx-auto block w-full max-w-[560px]">
        {Array.from({ length: n }, (_, i) => {
          const age = (head - 1 - i + n) % n;
          const [cx, cy] = at(i, 100);
          return <circle key={i} cx={cx} cy={cy} r="13" fill={BLUE} fillOpacity={(0.95 - age * 0.044).toFixed(2)} stroke={i === head ? ORANGE : INK} strokeWidth={i === head ? 4 : 1} />;
        })}
        <path d={`M150 134L${at(head, 80).join(" ")}`} stroke={ORANGE} strokeWidth="4" strokeLinecap="round" />
        <circle cx="150" cy="134" r="6" fill={ORANGE} />
        <g fontSize="16" fill={INK}>
          <text x="286" y="120" fontWeight="700">
            slotAt = {head}
          </text>
          <text x="286" y="144">
            여기에 덮어쓰고
          </text>
          <text x="286" y="166">
            한 칸 나아갑니다
          </text>
        </g>
      </svg>
    </Figure>
  );
}

/** 두 원의 만남을 점과 큰 원으로 바꾼 그림. */
export function RelativeFigure() {
  const r = 62;
  const c = [300, 118] as const;
  const y = 84;
  const half = Math.sqrt(r * r - (c[1] - y) ** 2);
  return (
    <Figure title="한쪽을 멈춰 세우고 보기" caption="분신에서 본 나는 r에서 출발해 d만큼 움직이는 점입니다. 분신은 반지름이 둘의 합인 원이 됩니다. 직선이 원과 만나는 두 곳 가운데 앞의 것이 처음 닿는 순간입니다.">
      <svg viewBox="0 0 480 220" role="img" aria-label="점이 직선으로 움직여 큰 원의 가장자리와 두 번 만난다" className="mx-auto block w-full max-w-[620px]">
        <circle cx={c[0]} cy={c[1]} r={r} fill={BLUE} fillOpacity="0.13" stroke={BLUE} strokeWidth="2" />
        <circle cx={c[0]} cy={c[1]} r="4" fill={BLUE} />
        <path d={`M${c[0]} ${c[1]}L${c[0] - half} ${y}`} stroke={BLUE} strokeWidth="2" strokeDasharray="4 5" />
        <path d={`M70 ${y}H424`} stroke={INK} strokeWidth="2.5" />
        <path d={`M424 ${y}l-13 -7v14z`} fill={INK} />
        <path d={`M${c[0]} ${c[1]}L70 ${y}`} stroke={INK} strokeOpacity="0.5" strokeDasharray="4 5" />
        <circle cx="70" cy={y} r="7" fill={INK} />
        <circle cx={c[0] - half} cy={y} r="7" fill={ORANGE} stroke="#fff" strokeWidth="2" />
        <circle cx={c[0] + half} cy={y} r="6" fill="#fff" stroke={ORANGE} strokeWidth="3" />
        <g fontSize="16" fill={INK} fontWeight="600">
          <text x="58" y={y - 16}>
            t = 0
          </text>
          <text x="410" y={y - 16} textAnchor="end">
            t = 1
          </text>
          <text x={c[0] - half - 8} y={y - 14} textAnchor="end">
            처음 닿음
          </text>
          <text x="164" y="122">
            r
          </text>
          <text x={c[0] - 40} y="116">
            R
          </text>
          <text x={c[0] + 8} y={c[1] + 24}>
            분신
          </text>
        </g>
      </svg>
    </Figure>
  );
}

const MISSED = [
  { label: "걷는 둘이 마주 옴, 한 걸음 11", value: 0.44 },
  { label: "대시와 걷기, 한 걸음 23.5", value: 2.04 },
  { label: "대시와 대시, 한 걸음 36", value: 4.95 },
  { label: "대시와 대시를 초당 30걸음으로, 72", value: 25.77 },
  { label: "대시의 여덟 배로 나는 총알, 144", value: 62.9 },
];
export function MissFigure() {
  return (
    <Figure title="반드시 닿는 길인데 끝점 검사가 놓친 비율" caption="줄마다 20만 번. 비껴간 거리와 첫 자리는 고르게 뽑았습니다. 연속 검사는 다섯 경우 모두 한 번도 놓치지 않았습니다. 판정 반지름의 합은 34입니다.">
      <Bars max={100} unit="%" rows={MISSED} />
    </Figure>
  );
}

/** 보이는 몸과 판정. 실제 비율로 그린다. */
export function HitboxFigure() {
  const sizes = [
    { size: 25, time: 35.2, name: "보이는 몸 그대로" },
    { size: 17, time: 53.2, name: "ECHO" },
    { size: 10, time: 80.9, name: "아주 작게" },
  ];
  return (
    <Figure title="판정의 크기와 버틴 시간" caption="같은 자동 조종이 같은 300판을 한 평균입니다. 옅은 초록이 보이는 몸, 파란 원이 판정입니다. 21에서는 43.0초, 14에서는 61.6초였습니다.">
      <ul className="grid grid-cols-3 gap-3 text-center">
        {sizes.map(({ size, time, name }) => (
          <li key={size}>
            <svg viewBox="-30 -30 60 60" aria-hidden="true" className="mx-auto block w-full max-w-[150px]">
              <circle r={BODY} fill="#D9FF72" stroke={INK} strokeWidth="1" />
              <circle r={size} fill={BLUE} fillOpacity="0.28" stroke={BLUE} strokeWidth="1.6" />
            </svg>
            <p className="mt-1 text-[15px] leading-snug">
              <strong>반지름 {size}</strong>
              <br />
              {name}
            </p>
            <p className="font-semibold tabular-nums">{time}초</p>
          </li>
        ))}
      </ul>
      <p className="sr-only">ECHO의 판정 반지름은 {HIT}입니다.</p>
    </Figure>
  );
}

/** 144Hz 화면에서 걸음이 도는 장면과 보간. 게임의 시계로 그릴 때 직접 계산한다. */
export function StepFigure() {
  const clock = new FixedClock();
  let x = 0;
  let px = 0;
  const frames = Array.from({ length: 20 }, () => {
    const n = clock.advance(1 / 144);
    for (let i = 0; i < n; i++) {
      px = x;
      x += 330 * DT;
    }
    return { n, raw: x, smooth: px + (x - px) * clock.alpha };
  });
  const top = frames.at(-1)!.raw;
  const X = (i: number) => 24 + i * 29;
  const Y = (value: number) => 176 - (value / top) * 150;
  return (
    <Figure title="초당 144장면, 초당 60걸음" caption="점 하나가 한 장면에 그린 자리입니다. 아래의 네모는 그 장면에서 규칙을 계산했다는 표시입니다. 계산한 자리를 그대로 그리면 계단이 되고, 앞의 두 걸음 사이를 그리면 곧은 선이 됩니다. 대신 조금 늦습니다.">
      <svg viewBox="0 0 600 246" role="img" aria-label="그대로 그리면 계단 모양으로, 보간하면 곧게 움직인다" className="block w-full">
        <path d={`M14 ${Y(0)}H590`} stroke={INK} strokeOpacity="0.4" />
        {frames.map(({ n, raw, smooth }, i) => (
          <g key={i}>
            <rect x={X(i) - 4.5} y={Y(raw) - 4.5} width="9" height="9" fill={ORANGE} />
            <circle cx={X(i)} cy={Y(smooth)} r="5" fill={BLUE} />
            {n > 0 && <rect x={X(i) - 7} y="190" width="14" height="14" rx="2" fill={INK} />}
            <path d={`M${X(i)} 197v.01`} stroke={INK} strokeWidth="4" strokeLinecap="round" />
          </g>
        ))}
        <g fontSize="16" fill={INK}>
          <rect x="24" y="225" width="11" height="11" fill={ORANGE} />
          <text x="42" y="236">
            계산한 자리 그대로
          </text>
          <circle cx="218" cy="230" r="6" fill={BLUE} />
          <text x="231" y="236">
            두 걸음 사이를 이음
          </text>
          <rect x="410" y="224" width="13" height="13" rx="2" fill={INK} />
          <text x="430" y="236">
            한 걸음 계산
          </text>
        </g>
      </svg>
    </Figure>
  );
}

/** 늘어난 정도에 따른 몸의 모양. 게임이 쓰는 식 그대로다. */
export function SquashFigure() {
  const shapes = [
    { stretch: -0.3, name: "멈칫할 때" },
    { stretch: 0, name: "가만히" },
    { stretch: 330 / 1250, name: "걸을 때" },
    { stretch: 0.42, name: "대시할 때" },
  ];
  return (
    <Figure title="넓이를 거의 지키며 늘어나는 몸" caption="s는 늘어난 정도입니다. 파란 원은 네 경우 모두 똑같은 판정 영역입니다. 겉모습이 아무리 출렁여도 규칙은 달라지지 않습니다.">
      <ul className="grid grid-cols-4 gap-2 text-center">
        {shapes.map(({ stretch, name }) => {
          const long = 25 * (1 + stretch);
          const thin = 25 / (1 + stretch * 0.85);
          return (
            <li key={name}>
              <svg viewBox="-38 -38 76 76" aria-hidden="true" className="block w-full">
                <ellipse rx={long.toFixed(1)} ry={thin.toFixed(1)} fill="#D9FF72" stroke={INK} strokeWidth="2" />
                <circle r={HIT} fill="none" stroke={BLUE} strokeWidth="1.6" strokeDasharray="3 3" />
              </svg>
              <p className="text-[15px] leading-snug">
                {name}
                <br />
                <span className="font-semibold tabular-nums">s = {stretch.toFixed(2)}</span>
              </p>
            </li>
          );
        })}
      </ul>
    </Figure>
  );
}

/** 짧게 누른 키가 사라지는 비율. */
export function TapFigure() {
  return (
    <Figure title="지금 눌려 있는지만 물으면 사라지는 누름" caption="누르는 순간을 고르게 뽑아 10만 번씩 돌린 모의실험입니다. 눌린 일을 적어 두면 모든 경우에 0%입니다.">
      <Bars
        max={100}
        unit="%"
        rows={[
          { label: "10ms 누름, 1초에 30번 읽기", value: 69.9 },
          { label: "20ms 누름, 1초에 30번 읽기", value: 40.1 },
          { label: "30ms 누름, 1초에 30번 읽기", value: 9.9 },
          { label: "10ms 누름, 1초에 60번 읽기", value: 39.9 },
          { label: "20ms 누름, 1초에 60번 읽기", value: 0 },
        ]}
      />
    </Figure>
  );
}
