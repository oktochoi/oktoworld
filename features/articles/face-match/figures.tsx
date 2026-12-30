import { cn } from "@/lib/utils";

/** 글에 넣는 그림. 좁은 화면에서도 글자가 줄어들지 않게 되도록 HTML로 그린다. */
export function Figure({
  title,
  caption,
  children,
}: {
  title: string;
  caption?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <figure className="my-8 border-y border-ink py-5">
      <p className="font-bold leading-snug">{title}</p>
      <div className="mt-4">{children}</div>
      {caption && (
        <figcaption className="mt-4 text-[15px] leading-normal text-muted-foreground">
          {caption}
        </figcaption>
      )}
    </figure>
  );
}

/** 이름, 막대, 값을 한 줄에 놓는 가로 막대그래프. 막대는 항상 0에서 시작한다. */
export function Bars({
  rows,
  max,
  unit = "",
}: {
  rows: { label: string; value: number; note?: string; strong?: boolean }[];
  max: number;
  unit?: string;
}) {
  return (
    <ul className="space-y-2.5">
      {rows.map(({ label, value, note, strong }) => (
        <li key={label} className="text-[15px] leading-snug">
          <span className="flex justify-between gap-3">
            <span className={cn(strong && "font-bold")}>
              {label}
              {note && <span className="text-muted-foreground"> {note}</span>}
            </span>
            <span className="shrink-0 font-semibold tabular-nums">
              {value.toLocaleString("ko-KR")}
              {unit}
            </span>
          </span>
          <span aria-hidden="true" className="mt-1 block h-3 bg-ink/[0.07]">
            <span
              className={cn(
                "block h-full rounded-r",
                strong ? "bg-blue" : "bg-ink/55",
              )}
              style={{ width: `${(value / max) * 100}%` }}
            />
          </span>
        </li>
      ))}
    </ul>
  );
}

/** 차례대로 이어지는 단계. 넓으면 옆으로, 좁으면 아래로 놓는다. */
export function Steps({
  steps,
}: {
  steps: { name: string; data: string; body: string }[];
}) {
  return (
    <ol className="grid gap-px overflow-hidden rounded-cover bg-ink/25 sm:grid-cols-2 md:grid-cols-3">
      {steps.map(({ name, data, body }, index) => (
        <li key={name} className="bg-lilac p-4">
          <p className="flex items-baseline gap-2 font-bold leading-snug">
            <span aria-hidden="true" className="text-blue tabular-nums">
              {index + 1}
            </span>
            {name}
          </p>
          <p className="mt-1 text-[15px] leading-normal">{body}</p>
          <p className="mt-2 font-mono text-[13px] leading-snug">{data}</p>
        </li>
      ))}
    </ol>
  );
}

export function PipelineFigure() {
  return (
    <Figure
      title="사진 두 장이 점수가 되기까지"
      caption="각 칸의 마지막 줄은 그 단계가 끝났을 때 손에 남는 데이터입니다."
    >
      <Steps
        steps={[
          { name: "읽기", body: "방향을 세우고 긴 변을 1600px 아래로 줄입니다.", data: "가로 × 세로 × 4바이트" },
          { name: "얼굴 찾기", body: "얼굴이 있는 네모를 찾습니다. 여럿이면 고르게 합니다.", data: "네모 0~8개" },
          { name: "특징점 찍기", body: "눈, 코, 입, 윤곽의 자리를 찾습니다.", data: "478 × (x, y, z)" },
          { name: "정렬", body: "눈, 코, 입을 정해진 자리로 옮깁니다.", data: "128 × 128 × 3" },
          { name: "특징 추출", body: "신경망이 얼굴을 숫자 묶음으로 바꿉니다.", data: "실수 256개" },
          { name: "비교", body: "두 묶음의 방향을 비교하고 기준표에서 자리를 찾습니다.", data: "코사인 → 지수 1~99" },
        ]}
      />
    </Figure>
  );
}

export function MethodFigure() {
  return (
    <Figure
      title="남남을 1%만 잘못 묶을 때, 같은 사람을 알아본 비율"
      caption="합성 인물 186명의 사진 695장. 같은 사람 976쌍, 다른 사람 10,000쌍. 기울기 실험은 한 장만 기울인 약 500쌍입니다."
    >
      <Bars
        max={100}
        unit="%"
        rows={[
          { label: "픽셀 그대로 비교", value: 5.5 },
          { label: "픽셀 비교, 정렬한 뒤", value: 4.2 },
          { label: "신경망, 정렬 없이 한 장이 30° 기울었을 때", value: 61.7 },
          { label: "신경망, 정렬 없이", value: 83.3 },
          { label: "신경망, 정렬한 뒤", value: 98.2 },
          { label: "신경망, 정렬하고 좌우로 뒤집은 것과 평균", value: 98.7, strong: true },
        ]}
      />
    </Figure>
  );
}

export function ConditionFigure() {
  return (
    <Figure
      title="같은 사람의 기준 사진과 비교한 코사인 유사도(중앙값)"
      caption="조건마다 합성 사진 96~186장. 서로 다른 사람끼리의 중앙값은 0.1 안팎이었습니다."
    >
      <Bars
        max={1}
        rows={[
          { label: "웹캠으로 찍은 사진", value: 0.98 },
          { label: "15년 뒤 모습", value: 0.937 },
          { label: "어두운 방", value: 0.907 },
          { label: "안경", value: 0.851 },
          { label: "옆에서 비추는 강한 빛", value: 0.834 },
          { label: "왼쪽으로 30° 돌린 얼굴", value: 0.813 },
          { label: "활짝 웃는 얼굴", value: 0.794 },
          { label: "선글라스", value: 0.746 },
          { label: "완전한 옆모습", value: 0.671 },
        ]}
      />
    </Figure>
  );
}

export function SizeFigure() {
  return (
    <Figure
      title="얼굴을 작게 줄이면 원본과 얼마나 멀어질까"
      caption="정면 사진 120장을 줄인 뒤 원본과 비교한 코사인의 중앙값입니다. 서비스는 24px보다 작으면 분석하지 않고, 48px보다 작으면 결과가 흔들린다고 알립니다."
    >
      <Bars
        max={1}
        rows={[
          { label: "얼굴 너비 16px", value: 0.646 },
          { label: "24px", value: 0.86 },
          { label: "32px", value: 0.948 },
          { label: "48px", value: 0.988, strong: true },
          { label: "64px", value: 0.995 },
          { label: "128px", value: 0.999 },
        ]}
      />
    </Figure>
  );
}

/** 역잔차 블록. 넓혔다가 채널별로 훑고 다시 좁힌다. */
export function BlockFigure() {
  const layers = [
    { name: "입력", width: 50, shape: "16×16×128", body: "" },
    { name: "1×1 합성곱", width: 100, shape: "16×16×256", body: "채널을 넓힌다" },
    { name: "3×3 채널별 합성곱", width: 100, shape: "16×16×256", body: "채널마다 따로 주변을 본다" },
    { name: "1×1 합성곱", width: 50, shape: "16×16×128", body: "다시 좁힌다" },
    { name: "채널 주의(SE)", width: 50, shape: "16×16×128", body: "중요한 채널을 키운다" },
  ];
  return (
    <Figure
      title="모델을 이루는 블록 하나"
      caption="막대의 길이는 채널 수입니다. 마지막에 입력을 그대로 더하므로 블록은 '달라져야 할 만큼'만 배우면 됩니다."
    >
      <div className="grid grid-cols-[1fr_28px] gap-2">
        <ol className="space-y-1.5">
          {layers.map(({ name, width, shape, body }, index) => (
            <li key={index} className="text-[15px] leading-snug">
              <span className="flex flex-wrap justify-between gap-x-3">
                <span>
                  <strong>{name}</strong> {body}
                </span>
                <span className="font-mono text-[13px]">{shape}</span>
              </span>
              <span aria-hidden="true" className="mt-1 flex h-4 justify-center">
                <span
                  className={cn("h-full rounded", index ? "bg-blue" : "bg-ink")}
                  style={{ width: `${width}%` }}
                />
              </span>
            </li>
          ))}
        </ol>
        <div aria-hidden="true" className="relative my-6">
          <span className="absolute inset-y-0 left-0 right-2 rounded-r-xl border-2 border-l-0 border-ink" />
        </div>
      </div>
      <p className="mt-2 text-center font-semibold">출력 = 입력 + 마지막 결과</p>
    </Figure>
  );
}

/** 차원이 늘수록 무작위로 뽑은 두 방향은 직각에 몰린다. 각 차원 2만 쌍을 뽑은 실제 결과. */
const DIMENSIONS = [
  { d: 2, bins: [5.7, 5.5, 5.7, 5.5, 5.5, 5.2, 5.6, 5.4, 5.7, 5.6, 5.5, 5.8, 5.5, 5.7, 5.5, 5.6, 5.5, 5.5] },
  { d: 3, bins: [0.8, 2.3, 3.7, 5.1, 6.1, 7.3, 7.7, 8.6, 8.7, 8.5, 8.4, 7.6, 7, 6.4, 4.8, 3.7, 2.3, 0.9] },
  { d: 16, bins: [0, 0, 0, 0, 0.1, 1.8, 6.9, 16.1, 25.2, 24.5, 16.5, 6.8, 1.8, 0.2, 0, 0, 0, 0] },
  { d: 256, bins: [0, 0, 0, 0, 0, 0, 0, 0.3, 49.8, 49.7, 0.3, 0, 0, 0, 0, 0, 0, 0] },
];

export function DimensionFigure() {
  return (
    <Figure
      title="무작위로 뽑은 두 화살표는 몇 도로 벌어질까"
      caption="차원마다 2만 쌍을 뽑았습니다. 막대 하나가 10°이고 네 그림의 세로 눈금은 같습니다."
    >
      <div className="grid grid-cols-2 gap-x-6 gap-y-5">
        {DIMENSIONS.map(({ d, bins }) => (
          <div key={d}>
            <p className="font-semibold">{d}차원</p>
            <div
              role="img"
              aria-label={`${d}차원: 80°에서 100° 사이에 ${Math.round(bins[8] + bins[9])}%가 몰림`}
              className="mt-1 flex h-24 items-end gap-0.5 border-b border-ink"
            >
              {bins.map((value, index) => (
                <span
                  key={index}
                  title={`${index * 10}~${index * 10 + 10}°: ${value}%`}
                  className="flex h-full flex-1 items-end"
                >
                  <span
                    className="block w-full rounded-t-[3px] bg-blue"
                    style={{ height: `${value * 2}%` }}
                  />
                </span>
              ))}
            </div>
            <p className="flex justify-between text-[13px] tabular-nums">
              <span>0°</span>
              <span>90°</span>
              <span>180°</span>
            </p>
          </div>
        ))}
      </div>
    </Figure>
  );
}

/** 길이가 1인 두 화살표에서 각도에 따른 유클리드 거리와 코사인. */
export function DistanceFigure() {
  const at = (degree: number, value: number) =>
    `${36 + (degree / 180) * 300} ${140 - value * 60}`;
  const curve = (f: (radian: number) => number) =>
    `M${Array.from({ length: 61 }, (_, i) => at(i * 3, f((i * 3 * Math.PI) / 180))).join("L")}`;
  return (
    <Figure
      title="길이를 1로 맞추면 두 값은 함께 움직인다"
      caption="각도가 커질수록 거리는 늘고 코사인은 줄어듭니다. 오르내림이 한 번도 엇갈리지 않아서 어느 쪽으로 줄을 세워도 순서가 같습니다."
    >
      <svg
        viewBox="0 0 360 226"
        role="img"
        aria-label="0도에서 180도까지 거리는 0에서 2로 늘고 코사인은 1에서 -1로 줄어드는 그래프"
        className="mx-auto w-full max-w-[540px]"
        fontSize="12"
      >
        {[-1, 0, 1, 2].map((value) => (
          <g key={value}>
            <line
              x1="36"
              x2="336"
              y1={140 - value * 60}
              y2={140 - value * 60}
              className={value === 0 ? "stroke-ink" : "stroke-line"}
            />
            <text x="28" y={144 - value * 60} textAnchor="end">
              {value}
            </text>
          </g>
        ))}
        {[0, 90, 180].map((degree) => (
          <text key={degree} x={36 + (degree / 180) * 300} y="220" textAnchor="middle">
            {degree}°
          </text>
        ))}
        <path d={curve((r) => 2 * Math.sin(r / 2))} fill="none" className="stroke-blue" strokeWidth="2.5" />
        <path d={curve(Math.cos)} fill="none" stroke="#D9622B" strokeWidth="2.5" />
        <text x="250" y="24" fontWeight="700" textAnchor="end">거리</text>
        <text x="246" y="192" fontWeight="700" textAnchor="end">코사인</text>
      </svg>
    </Figure>
  );
}

export function ThreadFigure() {
  const lanes = [
    {
      name: "화면(메인 스레드)",
      items: ["사진을 읽어 캔버스에 담는다", "픽셀을 보낸다", "선을 그리고 점수를 계산한다"],
    },
    {
      name: "분석(Web Worker)",
      items: ["모델과 WASM을 내려받는다", "얼굴과 특징점을 찾는다", "정렬하고 특징을 뽑는다"],
    },
  ];
  return (
    <Figure
      title="두 스레드가 나눠 하는 일"
      caption="두 스레드 모두 이용자의 브라우저 안에 있습니다. 서버는 파일만 보내 주고, 화살표는 서버로 돌아가지 않습니다."
    >
      <div className="grid gap-3 text-[15px] md:grid-cols-[150px_auto_1fr] md:items-center">
        <div className="rounded-control border-2 border-ink p-3">
          <p className="font-bold">정적 파일 서버</p>
          <p className="leading-snug">모델 2개, WASM 2개</p>
        </div>
        <p className="text-center font-semibold leading-tight">
          <span aria-hidden="true" className="md:hidden">↓</span>
          <span aria-hidden="true" className="hidden md:inline">→</span>
          <br />
          내려받기만
        </p>
        <div className="rounded-cover bg-lilac p-3">
          <p className="mb-2 font-bold">이용자의 브라우저</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {lanes.map(({ name, items }, lane) => (
              <div
                key={name}
                className={cn(
                  "rounded-control p-3",
                  lane ? "on-dark bg-ink text-paper" : "bg-paper",
                )}
              >
                <p className="font-bold">{name}</p>
                <ul className="mt-1 space-y-1 leading-snug">
                  {items.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <p className="mt-2 leading-snug">
            오가는 것: 픽셀 → / ← 특징점, 정렬한 얼굴, 숫자 256개
          </p>
        </div>
      </div>
    </Figure>
  );
}

export function DownloadFigure() {
  return (
    <Figure
      title="처음 한 번 내려받는 파일(MB)"
      caption="Chrome에서 실제로 받은 바이트입니다. WASM은 gzip으로 줄어든 크기이고, 합계는 13.7MB입니다. 두 번째 방문부터는 캐시에서 읽어 0바이트였습니다."
    >
      <Bars
        max={4}
        unit="MB"
        rows={[
          { label: "MediaPipe 실행 파일", value: 3.84 },
          { label: "ONNX Runtime 실행 파일", value: 3.81 },
          { label: "얼굴·특징점 모델", value: 3.76 },
          { label: "얼굴 특징 모델", value: 2.24, strong: true },
          { label: "MediaPipe 로더", value: 0.08 },
        ]}
      />
    </Figure>
  );
}

export function TimingFigure() {
  return (
    <Figure
      title="단계별로 걸린 시간(ms)"
      caption="Apple M4, 메모리 16GB, macOS의 Chrome. 768×768 사진 12장을 새 브라우저에서 다섯 번 반복한 중앙값입니다. 휴대폰에서는 재지 않았고, 더 느릴 것입니다."
    >
      <Bars
        max={140}
        unit="ms"
        rows={[
          { label: "특징점 모델 준비", value: 80 },
          { label: "특징 모델 준비", value: 130 },
          { label: "얼굴·특징점 찾기", note: "첫 번째", value: 63 },
          { label: "얼굴·특징점 찾기", note: "두 번째부터", value: 12, strong: true },
          { label: "정렬과 특징 추출", note: "첫 번째", value: 48 },
          { label: "정렬과 특징 추출", note: "두 번째부터", value: 33, strong: true },
        ].map((row) => ({ ...row, label: `${row.label}${row.note ? `, ${row.note}` : ""}`, note: undefined }))}
      />
    </Figure>
  );
}

/** 같은 분석을 20번 돌리는 0.7초 동안 화면이 몇 번 그려졌는지. */
export function FrameFigure() {
  return (
    <Figure
      title="분석을 20번 돌리는 0.7초 동안 그려진 화면"
      caption="세로줄 하나가 화면을 한 번 그린 것입니다. 메인 스레드에서 계산하면 끝날 때까지 한 번도 그리지 못했습니다."
    >
      {[
        { name: "Worker에서 분석", frames: 42, total: 696 },
        { name: "메인 스레드에서 분석", frames: 0, total: 681 },
      ].map(({ name, frames, total }) => (
        <div key={name} className="mb-4 last:mb-0">
          <p className="flex justify-between text-[15px]">
            <span className="font-semibold">{name}</span>
            <span className="tabular-nums">
              {frames}번 / {total}ms
            </span>
          </p>
          <div
            aria-hidden="true"
            className={cn(
              "mt-1 flex h-9 items-stretch gap-[2px] rounded",
              frames ? "bg-ink/[0.07]" : "bg-[#D9622B]",
            )}
          >
            {Array.from({ length: frames }, (_, index) => (
              <span key={index} className="flex-1 bg-blue" />
            ))}
          </div>
        </div>
      ))}
    </Figure>
  );
}
