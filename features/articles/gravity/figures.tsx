import { Bars, Figure } from "../face-match/figures";
import { cn } from "@/lib/utils";

const INK = "#151723";
const BLUE = "#2946E8";
const ORANGE = "#D9622B";

/** 두 물체 사이의 벡터. 만유인력의 식을 만들 때 쓴다. */
export function VectorFigure() {
  return (
    <Figure title="i가 j에게 끌리는 방향" caption="r은 i에서 j로 가는 화살표입니다. 길이로 나누면 방향만 남고, 그 방향으로 힘의 크기만큼 끌립니다.">
      <svg viewBox="0 0 360 210" role="img" aria-label="원점에서 두 물체로 가는 위치 벡터와 그 차이인 r 벡터" className="mx-auto block w-full max-w-md">
        <path d="M30 185H340M30 185V15" stroke={INK} strokeOpacity="0.35" strokeWidth="1.5" />
        <g strokeWidth="2" fill="none" stroke={INK} strokeOpacity="0.55" strokeDasharray="5 5">
          <path d="M30 185L92 118" />
          <path d="M30 185L278 58" />
        </g>
        <path d="M100 112L262 63" stroke={BLUE} strokeWidth="3.5" />
        <path d="M265 62l-15 -2l5 11z" fill={BLUE} />
        <path d="M100 112L146 98" stroke={ORANGE} strokeWidth="7" />
        <path d="M156 95l-15 -5l5 15z" fill={ORANGE} />
        <circle cx="92" cy="114" r="11" fill={INK} />
        <circle cx="284" cy="56" r="20" fill={INK} />
        <g fontSize="15" fontWeight="700" fill={INK}>
          <text x="68" y="100">i</text>
          <text x="312" y="50">j</text>
          <text x="196" y="66">r</text>
          <text x="118" y="126">F</text>
          <text x="40" y="150" fontWeight="500">x<tspan fontSize="11" dy="4">i</tspan></text>
          <text x="176" y="132" fontWeight="500">x<tspan fontSize="11" dy="4">j</tspan></text>
        </g>
      </svg>
    </Figure>
  );
}

/** 반 걸음 가속, 한 걸음 이동, 반 걸음 가속. */
export function KickDriftFigure() {
  const rows: { name: string; cells: { text: string; wide: number; tone: string }[] }[] = [
    { name: "Euler", cells: [{ text: "위치 h", wide: 2, tone: "bg-lilac" }, { text: "속도 h", wide: 2, tone: "bg-apricot" }] },
    { name: "Semi-implicit", cells: [{ text: "속도 h", wide: 2, tone: "bg-apricot" }, { text: "위치 h", wide: 2, tone: "bg-lilac" }] },
    { name: "Velocity Verlet", cells: [{ text: "속도 h/2", wide: 1, tone: "bg-apricot" }, { text: "위치 h", wide: 2, tone: "bg-lilac" }, { text: "속도 h/2", wide: 1, tone: "bg-apricot" }] },
    { name: "Leapfrog", cells: [{ text: "위치 h/2", wide: 1, tone: "bg-lilac" }, { text: "속도 h", wide: 2, tone: "bg-apricot" }, { text: "위치 h/2", wide: 1, tone: "bg-lilac" }] },
  ];
  return (
    <Figure title="한 걸음 안에서 일어나는 일의 순서" caption="앞뒤가 대칭인 아래 두 방법은 시간을 거꾸로 돌려도 같은 길을 되짚어 옵니다. Euler의 두 칸은 모두 걸음이 시작될 때의 값으로 계산합니다.">
      <div className="space-y-3">
        {rows.map(({ name, cells }) => (
          <div key={name}>
            <p className="text-[15px] font-semibold">{name}</p>
            <div className="mt-1 flex gap-px">
              {cells.map(({ text, wide, tone }, i) => (
                <span key={i} className={cn("py-2 text-center text-[14px] font-semibold", tone)} style={{ flexGrow: wide, flexBasis: 0 }}>
                  {text}
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>
    </Figure>
  );
}

/** 실험 결과. scripts/gravity-lab/integrators.mjs */
export function EnergyFigure() {
  // 한 바퀴 256걸음, 1000바퀴. 세로는 10의 거듭제곱.
  const rows = [
    { name: "Euler", value: 1 },
    { name: "Semi-implicit Euler", value: 1.54e-2 },
    { name: "Velocity Verlet", value: 5.09e-4, strong: true },
    { name: "Leapfrog", value: 1.72e-4 },
    { name: "RK4", value: 3.06e-5 },
  ];
  const left = (value: number) => ((Math.log10(value) + 5) / 5) * 100;
  return (
    <Figure
      title="1,000바퀴 동안 가장 컸던 에너지 오차"
      caption="한 바퀴를 256걸음으로 나눈 이심률 0.36 궤도. 눈금이 열 배씩 커지는 로그 눈금이라 막대 대신 점으로 찍었습니다. 왼쪽일수록 정확합니다."
    >
      <div className="space-y-3">
        {rows.map(({ name, value, strong }) => (
          <div key={name} className="text-[15px] leading-snug">
            <span className="flex justify-between gap-3">
              <span className={cn(strong && "font-bold")}>{name}</span>
              <span className="font-semibold tabular-nums">{Number((value * 100).toPrecision(3))}%</span>
            </span>
            <span aria-hidden="true" className="relative mt-1.5 block h-3">
              <span className="absolute inset-x-0 top-1/2 h-px bg-ink/25" />
              <span
                className={cn("absolute top-0 size-3 -translate-x-1/2 rounded-full", strong ? "bg-blue" : "bg-ink/60")}
                style={{ left: `${Math.min(99, Math.max(1, left(value)))}%` }}
              />
            </span>
          </div>
        ))}
        <p aria-hidden="true" className="flex justify-between text-[13px] tabular-nums text-muted-foreground">
          {["0.001%", "0.01%", "0.1%", "1%", "10%", "100%"].map((tick) => (
            <span key={tick}>{tick}</span>
          ))}
        </p>
      </div>
    </Figure>
  );
}

/** 벤치마크 결과. scripts/gravity-lab/bench.mjs */
export function CrossoverFigure() {
  const data: [number, number, number][] = [
    [100, 0.0089, 0.0647],
    [200, 0.035, 0.1688],
    [300, 0.0787, 0.3007],
    [500, 0.2177, 0.6108],
    [700, 0.4264, 0.9702],
    [1000, 0.8707, 1.5805],
    [2000, 3.4818, 4.1983],
    [4000, 13.9501, 10.3973],
  ];
  const x = (n: number) => 46 + (Math.log10(n / 100) / Math.log10(40)) * 290;
  const y = (ms: number) => 190 - ((Math.log10(ms) + 2.3) / 3.6) * 172;
  const line = (column: 1 | 2) => data.map((row, i) => `${i ? "L" : "M"}${x(row[0]).toFixed(1)} ${y(row[column]).toFixed(1)}`).join("");
  return (
    <Figure
      title="천체 수에 따른 힘 계산 한 번의 시간"
      caption="Apple M4, Node 26에서 잰 중앙값. 가로와 세로 모두 로그 눈금이라 기울기가 곧 차수입니다. 2,000개와 4,000개 사이에서 순서가 뒤집힙니다."
    >
      <svg viewBox="0 0 360 225" role="img" aria-label="직접 합은 천체 100개에서 0.009밀리초, 4000개에서 14밀리초. Barnes-Hut은 0.065밀리초에서 10밀리초." className="block w-full">
        {[0.01, 0.1, 1, 10].map((ms) => (
          <g key={ms}>
            <path d={`M46 ${y(ms)}H340`} stroke={INK} strokeOpacity="0.15" />
            <text x="40" y={y(ms) + 4} fontSize="11" textAnchor="end" fill={INK}>
              {ms}ms
            </text>
          </g>
        ))}
        {[100, 300, 1000, 4000].map((n) => (
          <text key={n} x={x(n)} y="209" fontSize="11" textAnchor="middle" fill={INK}>
            {n.toLocaleString("ko-KR")}
          </text>
        ))}
        <path d={line(2)} fill="none" stroke={ORANGE} strokeWidth="2.5" />
        <path d={line(1)} fill="none" stroke={BLUE} strokeWidth="2.5" />
        {data.map(([n, a, b]) => (
          <g key={n}>
            <circle cx={x(n)} cy={y(b)} r="3.5" fill={ORANGE} />
            <circle cx={x(n)} cy={y(a)} r="3.5" fill={BLUE} />
          </g>
        ))}
        <text x="64" y="84" fontSize="12.5" fontWeight="700" fill={INK}>
          Barnes-Hut (θ 0.5)
        </text>
        <text x="190" y="140" fontSize="12.5" fontWeight="700" fill={INK}>
          직접 합
        </text>
      </svg>
    </Figure>
  );
}

export function LayoutFigure() {
  return (
    <Figure title="천체 1,000개의 힘을 한 번 계산하는 시간" caption="셋 다 같은 값을 구하는 O(N²)입니다. 마지막 방법은 쌍마다 벡터 객체를 새로 만들고, 같은 쌍을 두 번 계산합니다.">
      <Bars
        max={11.143}
        unit="ms"
        rows={[
          { label: "TypedArray, 쌍을 한 번씩", value: 0.871, strong: true },
          { label: "객체 배열, 쌍을 한 번씩", value: 1.543 },
          { label: "벡터 객체를 매번 만들기", value: 11.143 },
        ]}
      />
    </Figure>
  );
}

export function OctaveFigure() {
  return (
    <Figure title="1024 × 1024 화소를 fBm으로 채우는 시간" caption="Apple M4의 GPU, Chrome 159. 같은 그림을 80번 그리고 나눈 값의 중앙값입니다. 0에 가까운 값에는 화면을 채우는 기본 비용이 섞여 있습니다.">
      <Bars
        max={0.136}
        unit="ms"
        rows={[
          { label: "1겹", value: 0.032 },
          { label: "3겹", value: 0.045 },
          { label: "5겹", value: 0.059, strong: true },
          { label: "7겹", value: 0.074 },
          { label: "5겹에 비틀기", value: 0.081 },
          { label: "5겹을 세 번(법선)", value: 0.136 },
        ]}
      />
    </Figure>
  );
}

/** 정점에서 화소까지. */
export function PipelineFigure() {
  const steps = [
    ["자바스크립트", "정점과 uniform을 GPU에 올리고 그리라고 합니다", "한 번"],
    ["정점 셰이더", "정점마다 화면의 어디에 놓일지 계산합니다", "구 하나에 6,305번"],
    ["래스터라이저", "삼각형이 덮는 화소를 찾고 값을 이어 줍니다", "하드웨어"],
    ["프래그먼트 셰이더", "화소마다 색을 계산합니다", "지름 400px이면 약 126,000번"],
  ];
  return (
    <Figure title="구 하나가 화면에 나타나기까지" caption="반지름 200px의 구를 그릴 때 부르는 횟수입니다. 행성의 모습은 거의 전부 마지막 칸에서 만들어집니다.">
      <ol className="space-y-px overflow-hidden rounded-cover">
        {steps.map(([name, body, times], i) => (
          <li key={name} className="grid gap-x-4 bg-lilac p-4 leading-snug sm:grid-cols-[9rem_1fr_auto]">
            <span className="font-bold">
              <span aria-hidden="true" className="mr-2 text-blue">
                {i + 1}
              </span>
              {name}
            </span>
            <span className="text-[15px]">{body}</span>
            <span className="text-[14px] font-semibold tabular-nums">{times}</span>
          </li>
        ))}
      </ol>
    </Figure>
  );
}
