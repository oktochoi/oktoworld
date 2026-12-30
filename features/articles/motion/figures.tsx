import { Bars, Figure, Steps } from "../face-match/figures";

const MOVE = "#2946E8";
const STILL = "#D9622B";

/** 멈춤과 움직임 두 값을 나란히 놓는 막대. */
function Pairs({
  rows,
  max,
}: {
  rows: { label: string; still: number; moving: number }[];
  max: number;
}) {
  return (
    <>
      <ul className="mb-4 flex gap-5 text-[15px]">
        {[["가만히 있을 때", STILL], ["움직일 때", MOVE]].map(([name, color]) => (
          <li key={name} className="flex items-center gap-2">
            <span aria-hidden="true" className="size-3 rounded-sm" style={{ background: color }} />
            {name}
          </li>
        ))}
      </ul>
      <ul className="space-y-3">
        {rows.map(({ label, still, moving }) => (
          <li key={label} className="text-[15px] leading-snug">
            {label}
            {[[still, STILL, "가만히"], [moving, MOVE, "움직임"]].map(([value, color, name]) => (
              <span key={name} className="mt-0.5 grid grid-cols-[1fr_52px] items-center gap-2">
                <span aria-hidden="true" className="block h-3 bg-ink/[0.07]">
                  <span
                    className="block h-full rounded-r"
                    style={{ width: `${(Number(value) / max) * 100}%`, background: String(color) }}
                  />
                </span>
                <span className="text-right font-semibold tabular-nums">
                  <span className="sr-only">{name} </span>
                  {value}%
                </span>
              </span>
            ))}
          </li>
        ))}
      </ul>
    </>
  );
}

const CLIPS = "수어 영상 네 편(초당 25장, 96×72로 줄임)에서 눈으로 표시한 구간의 평균입니다.";

export function MotionPipelineFigure() {
  return (
    <Figure
      title="카메라 장면이 숫자 하나가 되기까지"
      caption="카메라가 새 장면을 줄 때마다 이 순서를 처음부터 끝까지 한 번 지나갑니다."
    >
      <Steps
        steps={[
          { name: "줄이기", body: "카메라 장면을 작은 캔버스에 그리고 픽셀을 읽습니다.", data: "96 × 72 × 4" },
          { name: "흑백", body: "색 세 개를 밝기 하나로 합칩니다.", data: "실수 6,912개" },
          { name: "흐리게", body: "이웃과 섞어 한 점짜리 노이즈를 누릅니다.", data: "실수 6,912개" },
          { name: "빼기", body: "밝기 변화를 맞춘 뒤 0.1초 전 장면과의 차이를 구합니다.", data: "|지금 − g × 0.1초 전|" },
          { name: "자르기", body: "차이가 12를 넘으면 1, 아니면 0. 혼자 튄 점은 지웁니다.", data: "0 또는 1, 6,912개" },
          { name: "세기", body: "몸이 있는 네모 안에서 1의 비율을 구합니다.", data: "0~1 사이 숫자 하나" },
        ]}
      />
    </Figure>
  );
}

export function PipelineEffectFigure() {
  return (
    <Figure
      title="센서 노이즈가 심할 때(σ = 12), 단계를 하나씩 더하면"
      caption={`움직였다고 본 픽셀의 비율. ${CLIPS} 노이즈는 계산으로 더했습니다.`}
    >
      <Pairs
        max={20}
        rows={[
          { label: "빼고 자르기만", still: 16.9, moving: 19.9 },
          { label: "+ 흐리게", still: 1.5, moving: 10.6 },
          { label: "+ 외톨이 점 지우기", still: 1.1, moving: 10.1 },
        ]}
      />
    </Figure>
  );
}

export function ExposureFigure() {
  return (
    <Figure
      title="화면 밝기가 ±12% 출렁일 때, 밝기 보정의 효과"
      caption={`움직였다고 본 픽셀의 비율. ${CLIPS} 밝기 변화와 약한 노이즈(σ = 2)는 계산으로 더했습니다.`}
    >
      <Pairs
        max={30}
        rows={[
          { label: "보정하지 않음", still: 16.2, moving: 28.2 },
          { label: "보정함", still: 1.1, moving: 10.0 },
        ]}
      />
    </Figure>
  );
}

/** 구멍으로 본 줄무늬. 서로 다른 이동이 똑같아 보인다. */
export function ApertureFigure() {
  const moves = [
    { name: "오른쪽으로 이동", dx: 44, dy: 0 },
    { name: "아래로 이동", dx: 0, dy: 44 },
    { name: "비스듬히 이동", dx: 22, dy: 22 },
  ];
  return (
    <Figure
      title="구멍으로 보면 세 가지 이동이 똑같아 보입니다"
      caption="회색 줄이 파란 줄의 자리로 옮겨 갔습니다. 화살표는 실제로 움직인 방향입니다. 원 안만 보면 세 그림을 구별할 수 없습니다."
    >
      <div className="grid grid-cols-3 gap-3">
        {moves.map(({ name, dx, dy }) => {
          const id = `hole-${dx}-${dy}`;
          return (
            <div key={name}>
              <svg viewBox="0 0 160 160" role="img" aria-label={`${name}한 줄을 둥근 구멍으로 본 모습`} className="w-full">
                <defs>
                  <clipPath id={id}>
                    <circle cx="80" cy="80" r="62" />
                  </clipPath>
                </defs>
                <circle cx="80" cy="80" r="62" fill="#DCD5FF" />
                <g clipPath={`url(#${id})`} strokeWidth="12">
                  <path d="M-22 160L138 0" stroke="#151723" opacity="0.3" />
                  <path d="M22 160L182 0" stroke={MOVE} />
                </g>
                <circle cx="80" cy="80" r="62" fill="none" stroke="#151723" strokeWidth="3" />
                <g transform="translate(58 80)">
                  <path d={`M0 0L${dx} ${dy}`} stroke="#151723" strokeWidth="5" strokeLinecap="round" />
                  <circle cx={dx} cy={dy} r="7" fill="#151723" />
                </g>
              </svg>
              <p className="mt-1 text-center text-[14px] leading-snug">{name}</p>
            </div>
          );
        })}
      </div>
    </Figure>
  );
}

/** 창 안의 기울기가 흩어진 모양과 고윳값. */
export function EigenFigure() {
  const cases = [
    { name: "민무늬", note: "둘 다 작다", rx: 7, ry: 7, verdict: "알 수 없음" },
    { name: "모서리 한 줄", note: "하나만 크다", rx: 60, ry: 7, verdict: "한 방향만 안다" },
    { name: "꼭짓점, 얼룩", note: "둘 다 크다", rx: 56, ry: 44, verdict: "믿을 수 있음" },
  ];
  return (
    <Figure
      title="창 안의 기울기를 점으로 찍으면"
      caption="가로축은 가로 기울기, 세로축은 세로 기울기입니다. 타원의 두 반지름이 고윳값의 크기에 해당합니다. 개념을 보여 주는 그림이며 측정값이 아닙니다."
    >
      <div className="grid grid-cols-3 gap-3 text-center text-[14px] leading-snug">
        {cases.map(({ name, note, rx, ry, verdict }) => (
          <div key={name}>
            <svg viewBox="0 0 160 160" role="img" aria-label={`${name}: 고윳값 ${note}`} className="w-full">
              <path d="M80 8V152M8 80H152" stroke="#151723" strokeWidth="1.5" opacity="0.35" />
              <ellipse cx="80" cy="80" rx={rx} ry={ry} transform="rotate(-32 80 80)" fill={MOVE} fillOpacity="0.2" stroke={MOVE} strokeWidth="4" />
            </svg>
            <p className="font-bold">{name}</p>
            <p>{note}</p>
            <p>{verdict}</p>
          </div>
        ))}
      </div>
    </Figure>
  );
}

export function FlowSpeedFigure() {
  return (
    <Figure
      title="96×72 장면 한 쌍을 처리하는 시간"
      caption="Apple M4. 위 둘은 이 사이트의 TypeScript 코드를 Node 26에서, 아래 셋은 OpenCV 5.1을 Python에서 스레드 하나로 돌렸습니다. 언어와 구현이 달라 두 묶음을 서로 비교하면 안 됩니다."
    >
      <Bars
        max={2.3}
        unit="ms"
        rows={[
          { label: "프레임 차이 · TypeScript", note: "(전 과정)", value: 0.084, strong: true },
          { label: "루카스-카나데 · TypeScript", note: "(점 165개)", value: 2.229, strong: true },
          { label: "프레임 차이 · OpenCV", value: 0.005 },
          { label: "루카스-카나데 · OpenCV", note: "(점 165개)", value: 0.142 },
          { label: "파르네백 · OpenCV", note: "(모든 픽셀)", value: 0.349 },
        ]}
      />
    </Figure>
  );
}

export function TwitchFigure() {
  return (
    <Figure
      title="재는 동안 한 번 움찔하면 기준이 몇 배로 뛸까"
      caption="기준을 재는 장면 가운데 두 장을 실제로 움직인 장면의 값으로 바꾸고 다시 계산했습니다. 영상 네 편의 중앙값, 노이즈 σ = 12."
    >
      <Bars
        max={26}
        unit="배"
        rows={[
          { label: "평균 + 3 × 표준편차", value: 25.5 },
          { label: "처음 만든 기준", note: "(90번째 백분위수 포함)", value: 10 },
          { label: "중앙값 + 6 × MAD", value: 1.2 },
          { label: "지금 게임의 기준", value: 1, strong: true },
        ]}
      />
    </Figure>
  );
}

/** 16.7ms 안에 일이 들어가는 경우와 넘치는 경우. */
export function FrameBudgetFigure() {
  const rows = [
    { name: "가벼운 계산", jobs: [[0, 22], [100, 22], [200, 22], [300, 22]], late: [] as number[] },
    { name: "40ms짜리 계산", jobs: [[0, 22], [100, 240]], late: [200, 300] },
  ];
  return (
    <Figure
      title="화면 한 장에 허락된 시간"
      caption="세로선은 60Hz 화면이 새 그림을 가져가는 순간이며 16.7ms마다 옵니다. 주황색 선에서는 새로 그린 것이 없어 앞의 그림이 그대로 남습니다."
    >
      <div className="space-y-4">
        {rows.map(({ name, jobs, late }) => (
          <div key={name}>
            <p className="text-[15px] font-semibold">{name}</p>
            <svg viewBox="0 0 400 54" role="img" aria-label={late.length ? "계산이 길어 화면 두 장을 놓친다" : "모든 화면이 제때 그려진다"} className="mt-1 w-full">
              <rect y="16" width="400" height="24" fill="#151723" opacity="0.07" />
              {jobs.map(([x, width]) => (
                <rect key={x} x={x + 3} y="16" width={width} height="24" rx="3" fill={MOVE} />
              ))}
              {[0, 100, 200, 300, 399].map((x) => (
                <path key={x} d={`M${x || 1} 4V50`} stroke={late.includes(x) ? STILL : "#151723"} strokeWidth={late.includes(x) ? 5 : 2} />
              ))}
            </svg>
          </div>
        ))}
      </div>
    </Figure>
  );
}

export function LoopsFigure() {
  return (
    <Figure
      title="속도가 다른 세 가지 일"
      caption="데스크톱 1440px 화면에서 잰 값(Apple M4, Chrome 159). 셋은 서로를 기다리지 않습니다."
    >
      <Steps
        steps={[
          { name: "그리기", body: "화면 주사율에 맞춰 복도와 로봇을 그립니다. 판정은 가장 최근 값만 읽습니다.", data: "requestAnimationFrame, 59.9회/초" },
          { name: "움직임 재기", body: "카메라가 새 장면을 줄 때만 프레임 차이를 구합니다.", data: "requestVideoFrameCallback, 28.5회/초" },
          { name: "자세 찾기", body: "Worker에서 몸의 위치를 찾습니다. 바쁘면 건너뜁니다.", data: "Web Worker + WASM, 3.8회/초" },
        ]}
      />
    </Figure>
  );
}

export function ReadbackFigure() {
  return (
    <Figure
      title="카메라 장면을 그리고 픽셀을 읽는 시간"
      caption="Apple M4, Chrome 159, 640×480 합성 카메라. 브라우저가 시각을 0.1ms 단위로만 알려 주므로 작은 차이는 의미가 없습니다."
    >
      <Bars
        max={2.8}
        unit="ms"
        rows={[
          { label: "96×72 · 기본 설정", value: 2.6 },
          { label: "96×72 · willReadFrequently", value: 1, strong: true },
          { label: "320×240 · 기본 설정", value: 2 },
          { label: "320×240 · willReadFrequently", value: 1.3, strong: true },
          { label: "640×480 · 기본 설정", value: 1.3 },
          { label: "640×480 · willReadFrequently", value: 0.5, strong: true },
        ]}
      />
    </Figure>
  );
}
