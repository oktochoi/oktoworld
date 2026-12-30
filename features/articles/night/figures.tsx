import { Bars, Figure, Steps } from "@/features/articles/face-match/figures";

const INK = "#151723";
const BLUE = "#2946E8";
const ORANGE = "#D9622B";

/** 1번 글: 깜빡임 방법의 순서. */
export function FlickerFigure() {
  const cells = ["가", "", "가", "", "나", "", "나", ""];
  let x = 6;
  return (
    <Figure title="한 바퀴 1.28초" caption="가는 원래 사진, 나는 한 곳이 달라진 사진입니다. 좁은 칸이 80밀리초의 빈 화면이고, 같은 사진을 두 번씩 보여 주어 언제 바뀌는지 짐작하지 못하게 합니다.">
      <svg viewBox="0 0 600 150" role="img" aria-label="가 사진 240밀리초, 빈 화면 80밀리초를 두 번, 나 사진도 똑같이 두 번" className="block w-full">
        {cells.map((name, i) => {
          const w = name ? 108 : 36;
          const at = x;
          x += w + 2;
          return (
            <g key={i}>
              <rect x={at} y="14" width={w} height="74" rx="6" fill={name ? (name === "가" ? BLUE : ORANGE) : INK} fillOpacity={name ? 0.88 : 0.16} />
              {name && (
                <text x={at + w / 2} y="59" textAnchor="middle" fontSize="24" fontWeight="700" fill="#fff">
                  {name}
                </text>
              )}
              <text x={at + w / 2} y="110" textAnchor="middle" fontSize="15" fill={INK}>
                {name ? "240" : "80"}
              </text>
            </g>
          );
        })}
        <text x="592" y="138" textAnchor="end" fontSize="15" fill={INK}>
          시간(밀리초) →
        </text>
      </svg>
    </Figure>
  );
}
export function InterestFigure() {
  return (
    <Figure title="바뀐 곳을 찾을 때까지 번갈아 나온 횟수" caption="Rensink, O'Regan, Clark(1997)의 첫 번째 실험. 한 번이 0.64초이므로 위에서부터 0.9초, 4.7초, 10.9초입니다.">
      <Bars
        max={20}
        unit="번"
        rows={[
          { label: "빈 화면 없이 바로 바꿈", value: 1.4 },
          { label: "빈 화면, 사람들이 말한 곳이 바뀜", value: 7.3 },
          { label: "빈 화면, 아무도 말하지 않은 곳이 바뀜", value: 17.1, strong: true },
        ]}
      />
    </Figure>
  );
}

/** 2번 글: 간격이 줄어드는 폭. 게임의 식 그대로다. */
export function DirectorFigure() {
  const X = (p: number) => 60 + p * 510;
  const Y = (s: number) => 190 - (s / 45) * 165;
  const mid = (p: number) => 33 - 12 * p;
  return (
    <Figure title="단독 근무의 사건 간격" caption="굵은 선이 평균이고 옅은 띠 안에서 무작위로 정해집니다. 시작의 24초는 비워 둡니다.">
      <svg viewBox="0 0 600 226" role="img" aria-label="간격의 평균이 33초에서 21초로 줄고 위아래로 28퍼센트 흔들린다" className="block w-full">
        {[0, 15, 30, 45].map((s) => (
          <g key={s}>
            <path d={`M60 ${Y(s)}H570`} stroke={INK} strokeOpacity={s ? 0.14 : 0.6} />
            <text x="52" y={Y(s) + 5} textAnchor="end" fontSize="15" fill={INK}>
              {s}초
            </text>
          </g>
        ))}
        <path d={`M${X(0.04)} ${Y(mid(0.04) * 1.28)}L${X(1)} ${Y(mid(1) * 1.28)}V${Y(mid(1) * 0.72)}L${X(0.04)} ${Y(mid(0.04) * 0.72)}Z`} fill={BLUE} fillOpacity="0.16" />
        <path d={`M${X(0.04)} ${Y(mid(0.04))}L${X(1)} ${Y(mid(1))}`} stroke={BLUE} strokeWidth="4" />
        <rect x={X(0)} y={Y(45)} width={X(0.04) - X(0)} height={165} fill={ORANGE} fillOpacity="0.4" />
        <text x={X(0.055)} y={Y(43)} fontSize="15" fill={INK}>
          조용한 24초
        </text>
        {[0, 1, 2, 3, 4, 5, 6].map((h) => (
          <text key={h} x={X(h / 6)} y="214" textAnchor="middle" fontSize="15" fill={INK}>
            {h}시
          </text>
        ))}
      </svg>
    </Figure>
  );
}
/** 2번 글: 이상현상의 상태. */
export function StateFigure() {
  const box = (x: number, y: number, name: string, sub: string, fill: string, ink = "#fff") => (
    <g key={name}>
      <rect x={x} y={y} width="128" height="56" rx="10" fill={fill} stroke={INK} strokeWidth="1.5" />
      <text x={x + 64} y={y + 24} textAnchor="middle" fontSize="16" fontWeight="700" fill={ink}>
        {name}
      </text>
      <text x={x + 64} y={y + 44} textAnchor="middle" fontSize="13" fill={ink}>
        {sub}
      </text>
    </g>
  );
  const arrow = (d: string, tip: string, label: string, x: number, y: number) => (
    <g key={label}>
      <path d={d} fill="none" stroke={INK} strokeWidth="2" />
      <path d={tip} fill={INK} />
      <text x={x} y={y} textAnchor="middle" fontSize="14" fill={INK}>
        {label}
      </text>
    </g>
  );
  return (
    <Figure title="사건 하나의 상태 기계" caption="문 앞은 위험한 사람에게만 있는 상태입니다. 다른 이상현상은 '나타남'에서 곧바로 두 끝 가운데 하나로 갑니다.">
      <svg viewBox="0 0 600 270" role="img" aria-label="기다림에서 나타남으로, 단계를 거쳐 고쳐짐이나 놓침 또는 문 앞으로 옮겨 간다" className="block w-full">
        {box(8, 104, "기다림", "2초마다 다시 검사", "#fff", INK)}
        {box(232, 104, "나타남", "단계 1, 2, 3", BLUE)}
        {box(460, 14, "고쳐짐", "화면이 돌아옴", "#fff", INK)}
        {box(460, 104, "놓침", "보고서에 남음", "#fff", INK)}
        {box(460, 200, "문 앞", "24초 안에 잠가야 함", ORANGE)}
        {arrow("M136 132H222", "M232 132l-12-6v12z", "자리가 비면", 182, 122)}
        {arrow("M360 116L452 54", "M460 48l-13 2 7 10z", "맞는 신고", 384, 68)}
        {arrow("M360 132H450", "M460 132l-12-6v12z", "시간 지남", 408, 124)}
        {arrow("M360 148L452 220", "M460 226l-6-12-8 10z", "마지막 단계", 372, 208)}
        <path d="M272 104V78H320V96" fill="none" stroke={INK} strokeWidth="2" />
        <path d="M320 106l-6-12h12z" fill={INK} />
        <text x="296" y="68" textAnchor="middle" fontSize="14" fill={INK}>
          다음 단계
        </text>
      </svg>
    </Figure>
  );
}
/** 2번 글: 가상 근무자의 결과. scripts/night-lab/results/guards.json. */
export function GuardFigure() {
  const levels = [
    { name: "수습", rows: [0, 99.5, 100, 100, 100, 100] },
    { name: "정식 근무", rows: [0, 31.5, 86.5, 98.5, 99.5, 100] },
    { name: "단독 근무", rows: [0, 0, 17.5, 59.5, 79.5, 95.5] },
  ];
  const marks = [0, 30, 50, 70, 85, 100];
  const colors = ["#8FA0F5", BLUE, ORANGE];
  const X = (v: number) => 56 + (v / 100) * 500;
  const Y = (v: number) => 186 - (v / 100) * 166;
  return (
    <Figure title="여섯 시까지 버틴 밤의 비율" caption="가로는 뚜렷한 이상현상을 볼 때마다 알아챌 확률입니다. 점마다 200밤. 100%를 알아채도 단독 근무가 100%가 아닌 것은 신고의 7%가 틀리고 방마다 도는 데 시간이 걸리기 때문입니다.">
      <svg viewBox="0 0 600 252" role="img" aria-label="알아채는 비율이 높을수록 오래 버티고 단독 근무가 가장 어렵다" className="block w-full">
        {[0, 50, 100].map((v) => (
          <g key={v}>
            <path d={`M56 ${Y(v)}H556`} stroke={INK} strokeOpacity={v ? 0.14 : 0.6} />
            <text x="48" y={Y(v) + 5} textAnchor="end" fontSize="15" fill={INK}>
              {v}%
            </text>
          </g>
        ))}
        {marks.map((m) => (
          <text key={m} x={X(m)} y="208" textAnchor="middle" fontSize="15" fill={INK}>
            {m}%
          </text>
        ))}
        {levels.map(({ name, rows }, i) => (
          <g key={name}>
            <path d={`M${rows.map((v, k) => `${X(marks[k])} ${Y(v)}`).join("L")}`} fill="none" stroke={colors[i]} strokeWidth="3" />
            {rows.map((v, k) => (
              <circle key={k} cx={X(marks[k])} cy={Y(v)} r="5" fill={colors[i]} stroke="#fff" strokeWidth="1.5" />
            ))}
            <circle cx={70 + i * 150} cy="236" r="6" fill={colors[i]} />
            <text x={82 + i * 150} y="241" fontSize="16" fill={INK}>
              {name}
            </text>
          </g>
        ))}
      </svg>
    </Figure>
  );
}

/** 3번 글: 빛이 화면에 닿기까지. */
export function SignalFigure() {
  return (
    <Figure title="화면이 낡아 보이는 까닭은 순서대로 쌓입니다" caption="셰이더의 줄 순서도 이것을 따릅니다. 센서의 잡음은 렌즈가 휘게 하지 못하고, 화면의 가로줄은 압축되지 않습니다.">
      <Steps
        steps={[
          { name: "방", body: "블렌더로 미리 구운 깨끗한 그림입니다.", data: "read(uv)" },
          { name: "렌즈", body: "곧은 선이 휘고 가장자리에서 색이 갈라집니다.", data: "좌표 p를 바꾼다" },
          { name: "센서", body: "어두운 곳일수록 점이 자글거립니다.", data: "색에 더한다" },
          { name: "전송", body: "가로줄이 옆으로 밀리고 눈이 내립니다.", data: "p.x를 줄마다 바꾼다" },
          { name: "압축", body: "색이 밝기보다 성기게 남아 뭉개집니다.", data: "넓은 칸의 색을 빌린다" },
          { name: "화면", body: "가로줄 무늬와 어두운 가장자리가 생깁니다.", data: "색에 곱한다" },
        ]}
      />
    </Figure>
  );
}
/** 3번 글: 왜곡식으로 휘게 한 격자. 게임의 식을 거꾸로 풀어 그린다. */
export function BendFigure() {
  const bend = (k: number, x: number, y: number) => {
    // 화면의 점 q는 그림의 q(1 + k q²)/(1 + k c²)를 읽는다. 그림의 점이 놓일 자리는 그 역이다. c는 귀퉁이까지의 거리.
    const r = Math.hypot(x, y);
    const corner = 1 + k * 1.5625;
    let [low, high] = [0, 1.25];
    for (let i = 0; i < 40; i++) {
      const q = (low + high) / 2;
      if ((q * (1 + k * q * q)) / corner < r) low = q;
      else high = q;
    }
    return r ? [(x / r) * low, (y / r) * low] : [0, 0];
  };
  const lines = (k: number) => {
    const steps = Array.from({ length: 21 }, (_, i) => -1 + i / 10);
    const path = (at: (s: number) => [number, number]) => `M${steps.map((s) => bend(k, ...at(s)).map((v) => (v * 78).toFixed(1)).join(" ")).join("L")}`;
    return Array.from({ length: 9 }, (_, i) => -1 + i / 4)
      .map((g) => path((s) => [g, s * 0.75]) + path((s) => [s, g * 0.75]))
      .join("");
  };
  return (
    <Figure title="k에 따라 휘는 격자" caption="모두 같은 모눈입니다. k가 0보다 크면 가운데가 부풀고(볼록), 작으면 네 귀퉁이가 늘어납니다(오목). NIGHT SHIFT는 0.12를 씁니다.">
      <ul className="grid grid-cols-3 gap-3 text-center">
        {[
          { k: -0.18, name: "오목" },
          { k: 0, name: "그대로" },
          { k: 0.6, name: "볼록" },
        ].map(({ k, name }) => (
          <li key={k}>
            <svg viewBox="-104 -84 208 168" aria-hidden="true" className="block w-full">
              <path d={lines(k)} fill="none" stroke={BLUE} strokeWidth="1.6" />
            </svg>
            <p className="mt-1 text-[15px] leading-snug">
              <strong>k = {k}</strong>
              <br />
              {name}
            </p>
          </li>
        ))}
      </ul>
    </Figure>
  );
}

/** 5번 글: 두 귀까지의 길. */
export function EarFigure() {
  return (
    <Figure title="오른쪽에서 난 소리가 두 귀에 닿는 길" caption="위에서 본 머리입니다. 왼쪽 귀까지는 머리를 돌아가야 해서 조금 늦고, 높은 소리는 머리 그늘에 가려 작아집니다.">
      <svg viewBox="0 0 520 250" role="img" aria-label="소리에서 오른쪽 귀로는 곧은 선, 왼쪽 귀로는 머리를 돌아가는 휜 선" className="mx-auto block w-full max-w-[640px]">
        <circle cx="190" cy="140" r="74" fill="#fff" stroke={INK} strokeWidth="3" />
        <path d="M176 68L190 48L204 68" fill="#fff" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
        <path d="M440 46L264 134" stroke={ORANGE} strokeWidth="4" strokeDasharray="7 6" />
        <path d="M440 46L214 70A74 74 0 0 0 116 134" fill="none" stroke={BLUE} strokeWidth="4" strokeDasharray="7 6" />
        <circle cx="264" cy="140" r="12" fill={ORANGE} />
        <circle cx="116" cy="140" r="12" fill={BLUE} />
        <circle cx="440" cy="46" r="13" fill={INK} />
        <g fontSize="16" fontWeight="600" fill={INK}>
          <text x="440" y="24" textAnchor="middle">
            소리
          </text>
          <text x="284" y="160">
            먼저, 크게
          </text>
          <text x="96" y="160" textAnchor="end">
            늦게,
          </text>
          <text x="96" y="181" textAnchor="end">
            작게
          </text>
          <text x="190" y="146" textAnchor="middle">
            머리
          </text>
        </g>
      </svg>
    </Figure>
  );
}
/** 5번 글: 고치기 전과 뒤의 크기. 데시벨은 0이 가장 크므로 막대 대신 자리로 보인다. */
export function MixFigure() {
  const rows = [
    { name: "문", before: -48.8, after: -32.3 },
    { name: "발소리", before: -50.1, after: -32.8 },
    { name: "끄는 소리", before: -51.3, after: -33.6 },
    { name: "문 두드림", before: -45.7, after: -27.6 },
    { name: "문 잠금", before: -46.2, after: -31.3 },
    { name: "경보", before: -31.6, after: -28.2 },
  ];
  const X = (db: number) => 100 + ((db + 55) / 35) * 480;
  const end = 20 + rows.length * 30;
  return (
    <Figure title="가장 큰 순간의 크기(dB)" caption="오른쪽으로 갈수록 큽니다. 세로선은 늘 깔려 있는 바탕 소리입니다. 고치기 전에는 모든 소리가 바탕의 왼쪽, 곧 그 아래에 묻혀 있었습니다.">
      <svg viewBox={`0 0 600 ${end + 60}`} role="img" aria-label="고치기 전에는 사건 소리가 바탕보다 20데시벨 넘게 작았고 고친 뒤에는 비슷하거나 크다" className="block w-full">
        {[-50, -40, -30, -20].map((db) => (
          <text key={db} x={X(db)} y={end + 22} textAnchor="middle" fontSize="15" fill={INK}>
            {db}
          </text>
        ))}
        <path d={`M${X(-24.9)} 8V${end}`} stroke={ORANGE} strokeWidth="3" strokeDasharray="6 5" />
        <path d={`M${X(-37)} 8V${end}`} stroke={BLUE} strokeWidth="3" />
        {rows.map(({ name, before, after }, i) => (
          <g key={name}>
            <text x="0" y={34 + i * 30} fontSize="16" fill={INK}>
              {name}
            </text>
            <path d={`M${X(before)} ${28 + i * 30}H${X(after)}`} stroke={INK} strokeOpacity="0.3" strokeWidth="2" />
            <circle cx={X(before)} cy={28 + i * 30} r="6" fill="#fff" stroke={ORANGE} strokeWidth="3" />
            <circle cx={X(after)} cy={28 + i * 30} r="7" fill={BLUE} />
          </g>
        ))}
        <g fontSize="16" fill={INK}>
          <circle cx="108" cy={end + 45} r="6" fill="#fff" stroke={ORANGE} strokeWidth="3" />
          <text x="122" y={end + 50}>
            고치기 전(바탕 −24.9)
          </text>
          <circle cx="338" cy={end + 45} r="7" fill={BLUE} />
          <text x="352" y={end + 50}>
            고친 뒤(바탕 −37.0)
          </text>
        </g>
      </svg>
    </Figure>
  );
}

/** 4번 글: 같은 MSE의 네 그림. scripts/night-lab/results/sameError.json. */
const SAME = [
  { key: "chair", name: "의자가 문 앞으로 옮겨짐", ssim: 0.971 },
  { key: "bright", name: "전체를 고르게 밝게", ssim: 0.974 },
  { key: "noise", name: "모든 칸에 잡음", ssim: 0.512 },
  { key: "blur", name: "흐리게", ssim: 0.784 },
];
const SAME_MSE = 134.5;
export function SameErrorFigure() {
  return (
    <Figure title={`정상 장면과의 MSE가 모두 ${SAME_MSE}인 네 그림`} caption="PSNR도 모두 26.8dB로 같습니다. 그림 아래의 수는 바로 다음에 이야기할 SSIM입니다. 1이면 똑같습니다.">
      <ul className="grid grid-cols-2 gap-3">
        {SAME.map(({ key, name, ssim }) => (
          <li key={key}>
            {/* 이미 작게 줄인 정적 그림이다. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/articles/image-difference/${key}.webp`} width={640} height={360} loading="lazy" alt={`로비, ${name}`} className="w-full rounded-control" />
            <p className="mt-1 text-[15px] leading-snug">
              {name}
              <br />
              <strong className="tabular-nums">SSIM {ssim.toFixed(3)}</strong>
            </p>
          </li>
        ))}
      </ul>
    </Figure>
  );
}
/** 4번 글: 네 방법의 결과. scripts/night-lab/results/detect.json. */
const DETECT = [
  { name: "문턱만", note: "T = 40", cover: 27.4, alarm: 38.8, blobs: 0.5 },
  { name: "흐린 뒤 문턱", note: "T = 14", cover: 58.7, alarm: 0, blobs: 0 },
  { name: "문턱과 열기·닫기", note: "T = 10", cover: 54.9, alarm: 36.2, blobs: 0.5 },
  { name: "흐리고 열고 닫고 작은 것 버리기", note: "T = 6", cover: 89.9, alarm: 0, blobs: 0 },
];
export function CleanFigure() {
  return (
    <Figure title="116쌍을 모두 찾아낸 네 방법의 차이" caption="파란 막대는 길수록, 검은 막대는 짧을수록 좋습니다. 문턱 T는 방법마다 116쌍을 하나도 놓치지 않는 값 가운데 헛짚음이 가장 적은 것을, 그것도 같으면 넓이를 가장 많이 덮는 것을 골랐습니다.">
      <ul className="space-y-4">
        {DETECT.map(({ name, note, cover, alarm, blobs }) => (
          <li key={name} className="text-[15px] leading-snug">
            <p className="font-bold">
              {name} <span className="font-normal text-muted-foreground">{note}</span>
            </p>
            {[
              { label: "달라진 넓이 가운데 표시한 비율", value: cover, fill: "bg-blue" },
              { label: `그대로인데 헛짚은 비율(평균 ${blobs}곳)`, value: alarm, fill: "bg-ink/70" },
            ].map(({ label, value, fill }) => (
              <div key={label} className="mt-1">
                <p className="flex justify-between gap-3">
                  <span>{label}</span>
                  <span className="font-semibold tabular-nums">{value}%</span>
                </p>
                <span aria-hidden="true" className="mt-0.5 block h-2.5 bg-ink/[0.07]">
                  <span className={`block h-full rounded-r ${fill}`} style={{ width: `${value}%` }} />
                </span>
              </div>
            ))}
          </li>
        ))}
      </ul>
    </Figure>
  );
}
/** 4번 글: 가장 작은 변화와 가장 큰 변화. scripts/night-lab/results/sizes.json. */
const SIZES = [
  { name: "경비실 앞, 멀리 나타난 방문자", changed: 0.05 },
  { name: "복도, 글자가 바뀐 비상구 표시", changed: 0.1 },
  { name: "로비, 글자가 바뀐 안내문", changed: 0.29 },
  { name: "로비, 옮겨 간 의자", changed: 2.1 },
  { name: "사무실, 한밤의 노을", changed: 36.4 },
  { name: "로비, 꺼진 불", changed: 94.9 },
];
export function SmallestFigure() {
  // 막대로 그리면 작은 것이 모두 0으로 보이므로 열 배마다 한 칸인 눈금 위의 자리로 나타낸다.
  const X = (v: number) => 20 + ((Math.log10(v) + 2) / 4) * 560;
  return (
    <Figure title="밝기가 12 넘게 달라진 화소의 비율" caption="눈금 한 칸이 열 배입니다. 맨 위와 맨 아래는 약 2,000배 차이가 납니다.">
      <svg viewBox={`0 0 600 ${SIZES.length * 46 + 34}`} role="img" aria-label={SIZES.map((s) => `${s.name} ${s.changed}%`).join(", ")} className="block w-full">
        {[0.01, 0.1, 1, 10, 100].map((v) => (
          <g key={v}>
            <path d={`M${X(v)} 6V${SIZES.length * 46 + 8}`} stroke={INK} strokeOpacity="0.16" />
            <text x={X(v)} y={SIZES.length * 46 + 28} textAnchor={v === 100 ? "end" : v === 0.01 ? "start" : "middle"} fontSize="15" fill={INK}>
              {v}%
            </text>
          </g>
        ))}
        {SIZES.map(({ name, changed }, i) => {
          const right = X(changed) > 330;
          return (
            <g key={name}>
              <circle cx={X(changed)} cy={26 + i * 46} r="8" fill={BLUE} />
              <text x={X(changed) + (right ? -16 : 16)} y={31 + i * 46} textAnchor={right ? "end" : "start"} fontSize="16" fill={INK}>
                {name} <tspan fontWeight="700">{changed}%</tspan>
              </text>
            </g>
          );
        })}
      </svg>
    </Figure>
  );
}
