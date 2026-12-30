import type { ArtworkId } from "@/lib/catalog/types";

/**
 * 콘텐츠 표지. 이미지 요청 없이 그리는 SVG이고 공유 이미지에도 같은 도형을 쓴다.
 * 공유 이미지 렌더러가 CSS 변수를 읽지 못하므로 색은 값으로 적는다.
 */
const color = {
  paper: "#F8F8F3",
  ink: "#151723",
  blue: "#2946E8",
  lime: "#D9FF72",
  apricot: "#FFB68F",
  lilac: "#DCD5FF",
};

const round = (value: number) => Math.round(value * 10) / 10;

/** 누르는 버저. 반응속도 테스트. */
function buzzer() {
  const rays = [18, 42, 66, 90, 114, 138, 162].map((degree) => {
    const angle = (degree * Math.PI) / 180;
    const point = (radius: number) => ({
      x: round(200 + Math.cos(angle) * radius),
      y: round(198 - Math.sin(angle) * radius),
    });
    return { degree, from: point(112), to: point(degree % 48 === 18 ? 168 : 146) };
  });

  return (
    <>
      <rect width="400" height="300" fill={color.blue} />
      <g className="art-burst">
        {rays.map(({ degree, from, to }) => (
          <line
            key={degree}
            x1={from.x}
            y1={from.y}
            x2={to.x}
            y2={to.y}
            stroke={color.paper}
            strokeWidth="9"
            strokeLinecap="round"
          />
        ))}
      </g>
      <path
        className="art-press"
        d="M116 204a84 84 0 0 1 168 0z"
        fill={color.lime}
      />
      <rect x="96" y="198" width="208" height="30" rx="10" fill={color.paper} />
      <rect x="66" y="228" width="268" height="90" rx="16" fill={color.ink} />
      <circle cx="104" cy="262" r="8" fill={color.apricot} />
      <rect x="126" y="257" width="64" height="10" rx="5" fill="#3A3D4E" />
    </>
  );
}

/** 공이 지나가는 다섯 프레임. 브라우저 시간 측정. */
function frames() {
  const heights = [196, 132, 96, 118, 178];
  return (
    <>
      <rect width="400" height="300" fill={color.lilac} />
      {heights.map((y, index) => {
        const x = 26 + index * 72;
        const current = index === 2;
        return (
          <g key={x}>
            <rect
              x={x}
              y="54"
              width="60"
              height="172"
              rx="10"
              fill={current ? color.blue : color.paper}
            />
            <circle
              cx={x + 30}
              cy={y}
              r="17"
              fill={current ? color.lime : color.ink}
            />
          </g>
        );
      })}
      {Array.from({ length: 25 }, (_, index) => (
        <line
          key={index}
          x1={26 + index * 14.5}
          x2={26 + index * 14.5}
          y1="248"
          y2={index % 5 === 0 ? 272 : 260}
          stroke={color.ink}
          strokeWidth="3"
          strokeLinecap="round"
        />
      ))}
    </>
  );
}

/** 이어지는 별자리. 별자리 기억. */
function constellation() {
  const stars: [number, number, number][] = [
    [52, 184, 9], [118, 104, 11], [206, 140, 9], [244, 204, 12], [344, 176, 9], [318, 108, 12],
  ];
  const dust: [number, number][] = [
    [40, 60], [96, 252], [176, 44], [188, 246], [272, 34], [372, 116], [366, 250], [30, 132], [168, 184], [284, 124],
  ];
  return (
    <>
      <rect width="400" height="300" fill={color.ink} />
      {dust.map(([x, y]) => (
        <circle key={x} cx={x} cy={y} r="2.5" fill="#8D91A8" />
      ))}
      <path
        d={`M${stars.map(([x, y]) => `${x} ${y}`).join("L")}`}
        fill="none"
        stroke={color.lime}
        strokeWidth="5"
        strokeLinejoin="round"
      />
      {stars.map(([x, y, radius], index) => (
        <circle
          key={x}
          cx={x}
          cy={y}
          r={radius}
          fill={index === stars.length - 1 ? color.apricot : color.paper}
        />
      ))}
      <circle
        cx="318"
        cy="108"
        r="23"
        fill="none"
        stroke={color.apricot}
        strokeWidth="3"
      />
    </>
  );
}

/** 굴러가는 주사위 두 개. 무작위 수. */
function dice() {
  const pips = (points: [number, number][], fill: string) =>
    points.map(([x, y]) => (
      <circle key={`${x},${y}`} cx={x} cy={y} r="11" fill={fill} />
    ));
  return (
    <>
      <rect width="400" height="300" fill={color.lilac} />
      <g transform="rotate(-14 142 162)">
        <rect x="76" y="96" width="132" height="132" rx="24" fill={color.blue} />
        {pips([[108, 128], [142, 162], [176, 196], [176, 128], [108, 196]], color.lime)}
      </g>
      <g transform="rotate(18 278 122)">
        <rect x="226" y="70" width="104" height="104" rx="20" fill={color.ink} />
        {pips([[254, 98], [302, 146]], color.paper)}
      </g>
    </>
  );
}

function hue() {
  return (
    <>
      <rect width="400" height="300" fill={color.lime} />
      <circle cx="152" cy="150" r="92" fill={color.blue} />
      <circle cx="248" cy="150" r="92" fill={color.apricot} />
      <path d="M200 71.5a92 92 0 0 1 0 157a92 92 0 0 1 0 -157z" fill={color.ink} />
    </>
  );
}

function wave() {
  return (
    <>
      <rect width="400" height="300" fill={color.ink} />
      {Array.from({ length: 17 }, (_, index) => {
        const x = 24 + index * 22;
        const first = 150 + Math.sin(index * 0.62) * 74;
        const second = 150 + Math.sin(index * 0.62 + 2.1) * 74;
        return (
          <g key={x}>
            <line
              x1={x}
              x2={x}
              y1={round(first)}
              y2={round(second)}
              stroke="#4A4D60"
              strokeWidth="3"
            />
            <circle cx={x} cy={round(first)} r="8" fill={color.lime} />
            <circle cx={x} cy={round(second)} r="8" fill={color.lilac} />
          </g>
        );
      })}
    </>
  );
}

const artworks: Record<ArtworkId, () => React.ReactNode> = {
  buzzer,
  frames,
  constellation,
  dice,
  hue,
  wave,
};

export function Artwork({
  id,
  ...props
}: { id: ArtworkId } & Omit<React.SVGProps<SVGSVGElement>, "id">) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 400 300"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      {...props}
    >
      {artworks[id]()}
    </svg>
  );
}
