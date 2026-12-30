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

/** 첫 세대의 주저앉은 몸과 달리는 몸. EVOLUTION. */
function maze() {
  const walls =
    "M56 24v36M164 24v36M272 24v36M56 60v36M92 60v36M128 60h36M200 60v36M236 60v36M272 60v36M308 60h36M344 60v36M56 96h36M56 96v36M92 96h36M128 96h36M128 96v36M164 96h36M236 96v36M272 96h36M308 96v36M344 96v36M92 132v36M164 132h36M164 132v36M200 132h36M236 132h36M272 132v36M308 132h36M344 132v36M20 168h36M56 168h36M92 168h36M128 168h36M128 168v36M164 168h36M236 168h36M236 168v36M272 168h36M308 168v36M56 204h36M92 204v36M164 204v36M200 204h36M200 204v36M272 204v36M308 204h36M20 240h36M92 240h36M128 240h36M164 240v36M236 240h36M272 240h36M308 240h36M344 240h36M20 24h360v252h-360z";
  return (
    <>
      <rect width="400" height="300" fill="#080B14" />
      <rect x="20" y="24" width="360" height="252" fill="#101630" />
      <path d="M38 42L38 78L38 114L38 150L74 150L74 114L110 114L110 150L146 150L146 114L182 114L218 114L218 78L218 42L254 42L254 78L254 114L290 114L290 150L326 150L326 186L362 186L362 222L326 222L290 222" fill="none" stroke="#D9FF72" strokeWidth="7" strokeLinejoin="round" strokeLinecap="round" opacity="0.4" />
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        <path d={walls} stroke="#04060D" strokeWidth="9" transform="translate(0 5)" />
        <path d={walls} stroke="#3A476E" strokeWidth="8" />
        <path d={walls} stroke="#6F82B8" strokeWidth="2" transform="translate(0 -2)" />
      </g>
      <circle cx="362" cy="258" r="12" fill="#FFE36E" fillOpacity="0.3" stroke="#FFE36E" strokeWidth="4" />
      <g transform="translate(218 42)">
        <circle r="12" fill="#FF526F" />
        <rect x="-8" y="-5" width="16" height="8" rx="3" fill="#0B0F1C" />
        <path d="M-4 -3v4M4 -3v4" stroke="#FF9BAD" strokeWidth="2.5" />
      </g>
      <g transform="translate(290 222)">
        <circle r="13" fill="#D9FF72" />
        <rect x="-9" y="-6" width="18" height="9" rx="3" fill="#0B0F1C" />
        <path d="M-4 -4v5M4 -4v5" stroke="#D9FF72" strokeWidth="3" />
      </g>
    </>
  );
}

function walker() {
  const eye = (x: number, y: number) => (
    <g key={x}>
      <circle cx={x} cy={y} r="13" fill={color.paper} stroke={color.ink} strokeWidth="4" />
      <circle cx={x + 4} cy={y - 1} r="6" fill={color.ink} />
    </g>
  );
  const limbs = "M150 122L112 170L84 206M150 122L168 176L142 222M258 122L236 176L272 208M258 122L300 160L334 214";
  return (
    <>
      <rect width="400" height="300" fill="#F5F5EF" />
      <path d="M50 0V300M100 0V300M150 0V300M200 0V300M250 0V300M300 0V300M350 0V300M0 50H400M0 100H400M0 150H400M0 200H400" stroke="#E3E5DD" strokeWidth="2" />
      <rect y="232" width="400" height="68" fill={color.blue} />
      <path d="M40 252v16M120 252v16M200 252v16M280 252v16M360 252v16" stroke={color.paper} strokeWidth="5" strokeLinecap="round" />
      <g className="art-press" strokeLinecap="round" strokeLinejoin="round" fill="none">
        <path d={limbs} stroke={color.ink} strokeWidth="38" />
        <path d="M150 116L258 116L206 84z" stroke={color.ink} strokeWidth="58" fill={color.ink} />
        <path d={limbs} stroke="#FFB05C" strokeWidth="28" />
        <path d="M150 116L258 116L206 84z" stroke="#FFB05C" strokeWidth="48" fill="#FFB05C" />
        <path d="M196 132L128 178" stroke="#FF655B" strokeWidth="17" />
        <path d="M204 134L166 184" stroke="#5A91FF" strokeWidth="10" />
        <path d="M212 134L240 182" stroke="#FF655B" strokeWidth="17" />
        <path d="M220 130L294 172" stroke="#5A91FF" strokeWidth="10" />
      </g>
      {[[84, 208], [142, 222], [272, 210], [334, 216]].map(([x, y]) => (
        <circle key={x} cx={x} cy={y} r="13" fill={color.ink} />
      ))}
      {eye(222, 84)}
      {eye(250, 84)}
      <path d="M356 232V150h-44l12 14l-12 14h44" fill="#B9F75D" stroke={color.ink} strokeWidth="5" strokeLinejoin="round" />
    </>
  );
}

/** 고리 두른 행성과 궤도. GRAVITY. */
function gravity() {
  const stars = [[42, 52], [96, 226], [138, 38], [258, 30], [352, 70], [370, 214], [302, 268], [30, 158], [214, 276]];
  return (
    <>
      <rect width="400" height="300" fill="#0B0E1F" />
      {stars.map(([x, y], i) => (
        <circle key={x} cx={x} cy={y} r={i % 3 ? 2 : 3.2} fill={color.paper} opacity={i % 2 ? 0.55 : 0.9} />
      ))}
      <g fill="none" stroke={color.lilac} strokeWidth="2.5" transform="rotate(-14 200 150)">
        <ellipse cx="200" cy="150" rx="176" ry="66" opacity="0.4" strokeDasharray="3 9" strokeLinecap="round" />
      </g>
      <circle cx="200" cy="150" r="62" fill={color.apricot} />
      <path d="M141 131q58 -17 118 0a62 62 0 0 1 3 13q-62 -14 -124 0a62 62 0 0 1 3 -13z" fill="#E98757" />
      <path d="M139 164q61 15 122 0a62 62 0 0 1 -7 16q-54 11 -108 0a62 62 0 0 1 -7 -16z" fill="#E98757" />
      <path d="M200 88a62 62 0 0 1 0 124a88 88 0 0 0 0 -124z" fill="#0B0E1F" opacity="0.35" />
      <g transform="rotate(-14 200 150)">
        <path d="M138 157C98 163 92 176 128 182c44 7 100 7 144 0c36 -6 30 -19 -10 -25" fill="none" stroke={color.paper} strokeWidth="9" strokeLinecap="round" />
      </g>
      <circle className="art-press" cx="352" cy="118" r="15" fill={color.lime} />
      <circle cx="52" cy="196" r="9" fill="#7F93FF" />
    </>
  );
}

/** 한 별을 도는 타원들. N-body 글. */
function orbits() {
  return (
    <>
      <rect width="400" height="300" fill={color.blue} />
      <g fill="none" stroke={color.paper} strokeWidth="5">
        <circle cx="160" cy="150" r="58" />
        <ellipse cx="196" cy="150" rx="122" ry="98" opacity="0.75" />
        <path d="M34 -10C74 90 74 210 34 310" opacity="0.45" strokeDasharray="4 13" strokeLinecap="round" />
      </g>
      <circle cx="160" cy="150" r="27" fill={color.lime} />
      <circle cx="201" cy="109" r="11" fill={color.paper} />
      <g className="art-press">
        <path d="M303 104L262 126" stroke={color.apricot} strokeWidth="9" strokeLinecap="round" />
        <path d="M245 135l25 -4l-10 -18z" fill={color.apricot} />
        <circle cx="307" cy="102" r="17" fill={color.apricot} />
      </g>
    </>
  );
}

/** 닫히는 궤도와 벌어지는 궤도. 수치적분 글. */
function integrators() {
  const spiral = Array.from({ length: 120 }, (_, i) => {
    const angle = (i / 119) * Math.PI * 5.2;
    const r = 50 + i * 1.02;
    return `${i ? "L" : "M"}${round(200 + Math.cos(angle) * r)} ${round(150 - Math.sin(angle) * r)}`;
  }).join("");
  return (
    <>
      <rect width="400" height="300" fill={color.apricot} />
      <path d={spiral} fill="none" stroke={color.paper} strokeWidth="7" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx="200" cy="150" r="50" fill="none" stroke={color.ink} strokeWidth="8" />
      <circle cx="200" cy="150" r="17" fill={color.blue} />
      <circle className="art-press" cx="250" cy="150" r="13" fill={color.ink} />
    </>
  );
}

/** 넷으로 나뉘는 칸. Barnes-Hut 글. */
function quadtree() {
  const dots = [[95, 78], [160, 206], [232, 52], [268, 88], [244, 110], [262, 60], [310, 62], [322, 218], [224, 138], [258, 134], [276, 128]];
  return (
    <>
      <rect width="400" height="300" fill={color.lime} />
      <rect x="70" y="30" width="130" height="120" fill={color.paper} />
      <rect x="265" y="30" width="65" height="60" fill={color.paper} opacity="0.7" />
      <g fill="none" stroke={color.ink} strokeWidth="5">
        <rect x="70" y="30" width="260" height="240" />
        <path d="M200 30V270M70 150H330M265 30V150M200 90H330" />
        <path d="M232.5 30V150M297.5 90V150M200 120H330M200 60H265" strokeWidth="3" />
      </g>
      {dots.map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r="8" fill={color.blue} />
      ))}
    </>
  );
}

/** 노이즈가 반, 행성이 반. 절차적 생성 글. */
function planet() {
  const cells = Array.from({ length: 60 }, (_, i) => ({ x: 80 + (i % 6) * 20, y: 50 + Math.floor(i / 6) * 20, tone: ((i * 37 + (i % 7) * 23) % 10) / 10 }));
  return (
    <>
      <rect width="400" height="300" fill="#10142A" />
      <clipPath id="art-planet-left">
        <path d="M200 40a110 110 0 0 0 0 220z" />
      </clipPath>
      <g clipPath="url(#art-planet-left)">
        {cells.map(({ x, y, tone }) => (
          <rect key={`${x}-${y}`} x={x} y={y - 10} width="21" height="21" fill={color.paper} opacity={0.2 + tone * 0.75} />
        ))}
        <rect x="80" y="240" width="120" height="30" fill={color.paper} opacity="0.5" />
      </g>
      <path d="M200 40a110 110 0 0 1 0 220z" fill={color.blue} />
      <path d="M200 74c34 -8 58 6 52 30c-5 20 -30 12 -34 30c-3 14 -8 16 -18 14z" fill={color.lime} />
      <path d="M200 188c26 -12 66 -16 82 4c-8 22 -34 38 -54 40c-12 0 -10 -18 -28 -16z" fill={color.lime} />
      <path d="M238 132h52M224 158h44" stroke={color.paper} strokeWidth="10" strokeLinecap="round" />
      <path d="M200 26a124 124 0 0 1 0 248" fill="none" stroke="#7F93FF" strokeWidth="6" opacity="0.8" />
    </>
  );
}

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

/** 복도 끝의 귀신. 깜빡이면 온다. */
function corridor() {
  return (
    <>
      <rect width="400" height="300" fill="#1E2132" />
      <path d="M0 0H400L262 96H138z" fill="#10121C" />
      <path d="M0 300H400L262 196H138z" fill="#2B2F45" />
      <rect x="138" y="96" width="124" height="100" fill="#0B0D15" />
      {[
        "M18 44L66 74V178L18 206z",
        "M82 84L112 102V160L82 172z",
      ].map((d) => (
        <path key={d} d={d} fill={color.blue} />
      ))}
      <path d="M42 59V192M18 118L66 124M97 93V166" stroke="#1E2132" strokeWidth="5" />
      <path d="M382 42L334 74V252L382 288z" fill="#141622" />
      <path d="M318 86L290 104V212L318 232z" fill="#141622" />
      <path d="M200 74c-31 0-41 26-40 58l-5 74h90l-5-74c1-32-9-58-40-58z" fill="#07080D" />
      <path d="M176 156c-14 6-19 40-22 84l-6 46h104l-6-46c-3-44-8-78-22-84z" fill={color.paper} />
      <path d="M177 118c0-22 9-34 23-34s23 12 23 34-10 44-23 44-23-22-23-44z" fill="#C9CCC4" />
      <path d="M200 78c-22 0-32 22-32 50 0 30 2 58-4 84 14-8 18-40 18-66 0-24 4-44 18-60 14 16 18 36 18 60 0 26 4 58 18 66-6-26-4-54-4-84 0-28-10-50-32-50z" fill="#07080D" />
      <circle cx="190" cy="118" r="6.5" fill={color.lime} />
      <circle cx="210" cy="118" r="6.5" fill={color.lime} />
    </>
  );
}

/** 장갑판을 펼친 감시 로봇. 절대 움직이지 마. */
function sentinel() {
  const frame = (scale: number) =>
    [[-118, 100], [-160, 60], [-160, -66], [-112, -108], [112, -108], [160, -66], [160, 60], [118, 100]]
      .map(([x, y]) => `${round(200 + x * scale)},${round(150 + y * scale)}`)
      .join(" ");
  return (
    <>
      <rect width="400" height="300" fill="#141C28" />
      {[1.55, 1.08, 0.72].map((scale, index) => (
        <polygon
          key={scale}
          points={frame(scale)}
          fill={["#1C2736", "#121A26", "#090D14"][index]}
          stroke="#2C3A4D"
          strokeWidth="5"
        />
      ))}
      <path d="M28 92V216M372 92V216" stroke="#FF405E" strokeWidth="8" strokeLinecap="round" />
      <path d="M176 300L192 214H208L224 300z" fill="#42F5A7" />
      <path d="M200 0V60" stroke="#59656F" strokeWidth="14" />
      <g className="art-burst">
        {[0, 60, 120, 180, 240, 300].map((degree) => (
          <g key={degree} transform={`rotate(${degree} 200 138)`}>
            <path d="M186 100C172 74 178 54 188 44L200 30L212 44C222 54 228 74 214 100z" fill="#C3CDD8" />
            <path d="M200 84V56" stroke="#FF405E" strokeWidth="4" strokeLinecap="round" />
          </g>
        ))}
      </g>
      <circle cx="200" cy="138" r="46" fill="#1A212B" />
      <circle cx="200" cy="138" r="35" fill="#05080C" />
      <circle cx="200" cy="138" r="23" fill="none" stroke="#FF405E" strokeWidth="7" />
      <circle cx="200" cy="138" r="8" fill="#FFD9DF" />
      <path d="M0 196L400 168M0 232L400 250" stroke="#FF405E" strokeWidth="3" opacity="0.8" />
    </>
  );
}

/** 조금 어긋난 두 장면과 그 차이. 움직임 감지. */
function difference() {
  const person = (x: number) =>
    `M${x} 74a38 40 0 0 1 0 80a38 40 0 0 1 0 -80zM${x - 84} 300c0-84 34-128 84-128s84 44 84 128z`;
  return (
    <>
      <rect width="400" height="300" fill={color.lilac} />
      <path d={person(176)} fill={color.blue} />
      <path d={person(224)} fill={color.ink} />
      <g fill={color.lime}>
        {[[136, 98], [130, 116], [136, 134], [118, 196], [104, 218], [98, 240], [92, 262], [90, 284]].map(([x, y]) => (
          <rect key={`a${x}-${y}`} x={x} y={y} width="16" height="16" />
        ))}
        {[[250, 98], [256, 116], [250, 134], [268, 196], [282, 218], [288, 240], [294, 262], [296, 284]].map(([x, y]) => (
          <rect key={`b${x}-${y}`} x={x} y={y} width="16" height="16" />
        ))}
      </g>
      <path d="M44 74V40H78M322 40H356V74" stroke={color.ink} strokeWidth="8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </>
  );
}

/** 소용돌이를 따라 흐르는 화살표. Optical Flow. */
function flow() {
  const arrows = [70, 135, 200, 265, 330].flatMap((x) =>
    [54, 118, 182, 246].map((y) => {
      const [dx, dy] = [x - 200, y - 150];
      const angle = Math.atan2(dx * 0.9, -dy) + 0.35;
      const length = 16 + Math.min(20, Math.hypot(dx, dy) * 0.14);
      const [ux, uy] = [Math.cos(angle) * length, Math.sin(angle) * length];
      return { x: round(x - ux / 2), y: round(y - uy / 2), tx: round(x + ux / 2), ty: round(y + uy / 2) };
    }),
  );
  return (
    <>
      <rect width="400" height="300" fill={color.blue} />
      <circle cx="200" cy="150" r="118" fill="#3E59F0" />
      {arrows.map(({ x, y, tx, ty }, index) => (
        <g key={index} stroke={index % 3 ? color.paper : color.lime} fill={index % 3 ? color.paper : color.lime}>
          <path d={`M${x} ${y}L${tx} ${ty}`} strokeWidth="7" strokeLinecap="round" />
          <circle cx={tx} cy={ty} r="8" stroke="none" />
        </g>
      ))}
    </>
  );
}

/** 기준선 아래의 떨림과 넘어선 봉우리. 오탐 줄이기. */
function threshold() {
  return (
    <>
      <rect width="400" height="300" fill={color.apricot} />
      <path d="M0 214L22 206L40 220L62 204L84 216L104 208L126 218L146 96L166 214L188 206L210 218L232 204L252 210L272 88L292 64L312 78L332 58L352 84L374 208L400 214V300H0z" fill={color.ink} />
      <path d="M0 150H400" stroke={color.blue} strokeWidth="8" strokeDasharray="20 14" />
      <circle cx="146" cy="96" r="24" fill="none" stroke={color.paper} strokeWidth="8" />
      <path d="M146 58V36M112 74L96 60M180 74L196 60" stroke={color.paper} strokeWidth="8" strokeLinecap="round" />
    </>
  );
}

/** 속도가 다른 세 고리. 브라우저 실시간 처리. */
function loops() {
  const ring = (y: number, count: number, fill: string) =>
    Array.from({ length: count }, (_, i) => (
      <rect key={i} x={round(52 + (i * 304) / count)} y={y} width={round(304 / count - 8)} height="42" rx="6" fill={fill} />
    ));
  return (
    <>
      <rect width="400" height="300" fill={color.lime} />
      <rect x="32" y="40" width="336" height="220" rx="20" fill={color.ink} />
      {ring(64, 12, color.blue)}
      {ring(129, 6, color.lilac)}
      {ring(194, 2, color.apricot)}
      <path d="M204 28V272" stroke={color.paper} strokeWidth="7" strokeLinecap="round" />
      <circle cx="204" cy="28" r="13" fill={color.paper} />
    </>
  );
}

/** 눈 둘레의 여섯 점. 깜빡임 인식. */
function eye() {
  const points = [[64, 156], [146, 84], [254, 84], [336, 156], [254, 218], [146, 218]];
  return (
    <>
      <rect width="400" height="300" fill={color.lilac} />
      <path d="M64 156C120 62 280 62 336 156C280 238 120 238 64 156z" fill={color.paper} />
      <circle cx="200" cy="150" r="60" fill={color.blue} />
      <circle cx="200" cy="150" r="27" fill={color.ink} />
      <circle cx="222" cy="130" r="10" fill={color.paper} />
      <path d="M146 84V218M254 84V218M64 156H336" stroke={color.ink} strokeWidth="4" strokeDasharray="4 10" strokeLinecap="round" />
      {points.map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r="12" fill={color.lime} stroke={color.ink} strokeWidth="5" />
      ))}
    </>
  );
}

/** 반쯤 겹친 두 얼굴. AI 닮은꼴 찾기. */
function faces() {
  const head = "c52 0 78 40 76 92c-2 62-34 104-76 104s-74-42-76-104c-2-52 24-92 76-92z";
  const features = (x: number, stroke: string) => (
    <path
      d={`M${x - 46} 128c10-10 26-10 36 0M${x + 12} 128c10-10 26-10 36 0M${x} 136v36M${x - 22} 202c12 11 32 11 44 0`}
      fill="none"
      stroke={stroke}
      strokeWidth="7"
      strokeLinecap="round"
    />
  );
  return (
    <>
      <rect width="400" height="300" fill={color.apricot} />
      <path d={`M146 50${head}`} fill={color.blue} />
      <path d={`M254 50${head}`} fill={color.lime} />
      <path d="M200 86c16 20 23 38 22 60c-1 32-9 52-22 72c-13-20-21-40-22-72c-1-22 6-40 22-60z" fill={color.ink} />
      {features(136, color.paper)}
      {features(264, color.ink)}
    </>
  );
}

/** 얼굴에 찍힌 점과 정렬 틀. AI가 두 얼굴을 비교하는 법. */
function landmarks() {
  const points: [number, number][] = [
    [152, 118], [184, 118], [216, 118], [248, 118], [200, 134], [200, 162], [182, 176], [218, 176],
    [170, 208], [200, 200], [230, 208], [200, 222], [134, 130], [140, 178], [164, 226], [200, 248], [236, 226], [260, 178], [266, 130], [200, 62], [156, 78], [244, 78],
  ];
  return (
    <>
      <rect width="400" height="300" fill={color.lilac} />
      <path d="M200 62c42 0 68 32 66 76c-2 58-30 110-66 110s-64-52-66-110c-2-44 24-76 66-76z" fill={color.paper} />
      <path d="M152 118H248M200 118V162M170 208H230M152 118L200 162L248 118M170 208L200 162L230 208" stroke={color.blue} strokeWidth="4" fill="none" strokeLinejoin="round" />
      {points.map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r="6.5" fill={color.ink} />
      ))}
      <path d="M96 74V40H130M270 40H304V74M304 226V260H270M130 260H96V226" stroke={color.ink} strokeWidth="8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </>
  );
}

/** 한 점에서 뻗은 두 화살표와 사이 각. 코사인 유사도. */
function vectors() {
  return (
    <>
      <rect width="400" height="300" fill={color.lilac} />
      {[70, 130, 190, 250].map((y) => (
        <path key={y} d={`M0 ${y}H400`} stroke={color.paper} strokeWidth="3" />
      ))}
      {[80, 150, 220, 290, 360].map((x) => (
        <path key={x} d={`M${x} 0V300`} stroke={color.paper} strokeWidth="3" />
      ))}
      <path d="M80 250L190.3 228.6A112 112 0 0 0 156.6 168.2z" fill={color.lime} />
      <path d="M80 250L318 204" stroke={color.blue} strokeWidth="12" strokeLinecap="round" />
      <path d="M296 182L336 200.5L305 231z" fill={color.blue} stroke={color.blue} strokeWidth="6" strokeLinejoin="round" />
      <path d="M80 250L244 75" stroke={color.ink} strokeWidth="12" strokeLinecap="round" />
      <path d="M214 74L262 56L248 105z" fill={color.ink} stroke={color.ink} strokeWidth="6" strokeLinejoin="round" />
      <circle cx="80" cy="250" r="13" fill={color.ink} />
    </>
  );
}

/** 브라우저 창 안에서 도는 칩. 브라우저 AI. */
function browser() {
  const pins = [128, 152, 176, 200];
  return (
    <>
      <rect width="400" height="300" fill={color.lilac} />
      <rect x="58" y="44" width="284" height="216" rx="20" fill={color.ink} />
      <rect x="70" y="84" width="260" height="164" rx="10" fill={color.paper} />
      {[84, 104, 124].map((x, index) => (
        <circle key={x} cx={x} cy="64" r="6.5" fill={[color.apricot, color.lime, color.paper][index]} />
      ))}
      {pins.map((y) => (
        <path key={y} d={`M126 ${y + 2}H274`} stroke={color.ink} strokeWidth="7" strokeLinecap="round" />
      ))}
      {[164, 188, 212, 236].map((x) => (
        <path key={x} d={`M${x} 98V234`} stroke={color.ink} strokeWidth="7" strokeLinecap="round" />
      ))}
      <rect x="144" y="112" width="112" height="108" rx="14" fill={color.blue} />
      <path d="M172 158c6-6 14-6 20 0M208 158c6-6 14-6 20 0M180 186c12 9 28 9 40 0" stroke={color.lime} strokeWidth="7" fill="none" strokeLinecap="round" />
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

/** 세대가 내려갈수록 더 멀리 간다. */
function generations() {
  const small = (x: number, y: number, fill: string) => (
    <g key={`${x}-${y}`} strokeLinecap="round" strokeLinejoin="round">
      <path d={`M${x - 14} ${y - 20}l-9 20M${x - 10} ${y - 20}l7 20M${x + 14} ${y - 20}l-6 20M${x + 14} ${y - 20}l12 18`} stroke={color.ink} strokeWidth="7" fill="none" />
      <path d={`M${x - 14} ${y - 24}h28`} stroke={color.ink} strokeWidth="24" />
      <path d={`M${x - 14} ${y - 24}h28`} stroke={fill} strokeWidth="14" />
      <circle cx={x + 15} cy={y - 26} r="3.5" fill={color.ink} />
    </g>
  );
  const rows = [
    [70, [62, 84, 108]],
    [132, [70, 112, 158]],
    [194, [104, 164, 226]],
    [256, [168, 246, 336]],
  ] as const;
  return (
    <>
      <rect width="400" height="300" fill={color.lime} />
      {rows.map(([y, xs], row) => (
        <g key={y}>
          <path d={`M28 ${y}H372`} stroke={color.ink} strokeWidth="4" strokeLinecap="round" />
          <path d={`M40 ${y + 10}H${xs[2]}`} stroke={color.blue} strokeWidth="7" strokeLinecap="round" />
          {xs.map((x, i) => small(x, y, i === 2 ? "#FFB05C" : row === 3 ? "#FFD9AE" : color.paper))}
        </g>
      ))}
    </>
  );
}

/** 깃발까지 걷지 않고 공중을 돌아서 간다. */
function shortcut() {
  return (
    <>
      <rect width="400" height="300" fill={color.apricot} />
      <path d="M0 236H400" stroke={color.ink} strokeWidth="5" />
      <path d="M64 236V92" stroke={color.ink} strokeWidth="6" strokeLinecap="round" />
      <path d="M64 94h54l-14 17l14 17H64" fill={color.paper} stroke={color.ink} strokeWidth="5" strokeLinejoin="round" />
      <path d="M336 236V92" stroke={color.ink} strokeWidth="6" strokeLinecap="round" />
      <path d="M336 94h-54l14 17l-14 17h54" fill={color.lime} stroke={color.ink} strokeWidth="5" strokeLinejoin="round" />
      <path d="M84 214C130 30 214 30 236 118S176 214 172 150S262 78 318 214" fill="none" stroke={color.blue} strokeWidth="6" strokeLinecap="round" strokeDasharray="2 14" />
      <g transform="rotate(152 214 92)" strokeLinecap="round" strokeLinejoin="round" fill="none">
        <path d="M190 92l-20 34M194 92l8 38M236 92l-8 38M240 92l22 32" stroke={color.ink} strokeWidth="16" />
        <path d="M190 84h48" stroke={color.ink} strokeWidth="46" />
        <path d="M190 84h48" stroke={color.paper} strokeWidth="34" />
        <circle cx="236" cy="80" r="5" fill={color.ink} />
        <circle cx="220" cy="80" r="5" fill={color.ink} />
      </g>
    </>
  );
}

/** 낮은 언덕의 무리와 높은 언덕으로 건너간 하나. */
function peaks() {
  const ring = (x: number, y: number, r: number, k: number, fill: string) => <ellipse key={`${x}${r}`} cx={x} cy={y} rx={r} ry={r * k} fill={fill} transform={`rotate(-18 ${x} ${y})`} />;
  return (
    <>
      <rect width="400" height="300" fill={color.blue} />
      {ring(274, 116, 128, 0.82, "#3F5BEE")}
      {ring(274, 116, 94, 0.8, "#6C84F6")}
      {ring(274, 116, 60, 0.78, "#A9B7FB")}
      {ring(274, 116, 28, 0.75, color.paper)}
      {ring(104, 208, 72, 0.76, "#3F5BEE")}
      {ring(104, 208, 44, 0.74, "#6C84F6")}
      {[[92, 200], [112, 214], [86, 220], [120, 196], [104, 206], [136, 222], [70, 204]].map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r="8" fill={color.apricot} stroke={color.ink} strokeWidth="3" />
      ))}
      <path d="M124 188C150 120 196 92 254 112" fill="none" stroke={color.lime} strokeWidth="6" strokeLinecap="round" strokeDasharray="1 13" />
      <circle cx="274" cy="116" r="11" fill={color.lime} stroke={color.ink} strokeWidth="4" />
    </>
  );
}

/** 이웃한 근육이 차례로 줄어 물결이 된다. */
function muscles() {
  const x = [62, 128, 206, 276, 338];
  const lift = [0, 26, 44, 26, 0];
  return (
    <>
      <rect width="400" height="300" fill={color.lilac} />
      <path d="M40 84C70 34 100 34 130 84S190 134 220 84S280 34 310 84S350 124 366 102" fill="none" stroke={color.blue} strokeWidth="6" strokeLinecap="round" />
      <path d="M40 84H366" stroke={color.ink} strokeWidth="3" strokeDasharray="4 10" strokeLinecap="round" />
      <path d="M0 252H400" stroke={color.ink} strokeWidth="5" />
      <g strokeLinecap="round" strokeLinejoin="round" fill="none">
        <path d={`M${x.map((v, i) => `${v} ${228 - lift[i]}`).join("L")}`} stroke={color.ink} strokeWidth="50" />
        <path d={`M${x.map((v, i) => `${v} ${228 - lift[i]}`).join("L")}`} stroke="#FFB05C" strokeWidth="38" />
        {x.slice(1).map((v, i) => (
          <path key={v} d={`M${x[i] + 10} ${228 - lift[i]}L${v - 10} ${228 - lift[i + 1]}`} stroke={i % 2 ? "#5A91FF" : "#FF655B"} strokeWidth={[17, 9, 10, 17][i]} />
        ))}
      </g>
      {x.map((v, i) => (
        <circle key={v} cx={v} cy={228 - lift[i]} r="8" fill={color.ink} />
      ))}
    </>
  );
}

/** 왼쪽은 무리가 한 번씩, 오른쪽은 하나가 여러 번. */
function twoways() {
  const at = [0, 1, 2, 3, 4];
  return (
    <>
      <rect width="400" height="300" fill={color.ink} />
      <path d="M200 0H400V300H200z" fill={color.lilac} />
      <path d="M228 66H372V234H228z" fill={color.paper} />
      {at.map((i) => (
        <path key={i} d={`M34 ${54 + i * 48}C70 ${54 + i * 48} 90 ${40 + i * 52} ${[96, 128, 84, 158, 112][i]} ${54 + i * 48}`} fill="none" stroke={i === 3 ? color.lime : "#5B6078"} strokeWidth="6" strokeLinecap="round" />
      ))}
      {at.map((i) => (
        <circle key={i} cx={[96, 128, 84, 158, 112][i]} cy={54 + i * 48} r="11" fill={i === 3 ? color.lime : color.paper} />
      ))}
      <g fill="none" stroke={color.ink} strokeWidth="3">
        <path d="M228 66H372V234H228zM276 66V234M324 66V234M228 122H372M228 178H372" />
      </g>
      <rect x="277.5" y="123.5" width="45" height="53" fill={color.ink} />
      <path d="M252 94V206H300" fill="none" stroke={color.blue} strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M300 206H338" fill="none" stroke={color.blue} strokeWidth="8" strokeLinecap="round" />
      <path d="M328 194l14 12l-14 12" fill="none" stroke={color.blue} strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="252" cy="94" r="12" fill={color.blue} />
    </>
  );
}

const artworks: Record<ArtworkId, () => React.ReactNode> = {
  buzzer,
  frames,
  constellation,
  dice,
  corridor,
  eye,
  maze,
  walker,
  generations,
  shortcut,
  peaks,
  muscles,
  twoways,
  gravity,
  orbits,
  integrators,
  quadtree,
  planet,
  sentinel,
  difference,
  flow,
  threshold,
  loops,
  faces,
  landmarks,
  vectors,
  browser,
  hue,
  wave,
};

/** 표지와 이어지는 배경과 글자색. 표지 옆에 글을 둘 때 쓴다. */
const onInk = "on-dark bg-ink text-paper";
const onLilac = "bg-lilac text-ink";
export const artworkTone: Record<ArtworkId, string> = {
  buzzer: "on-dark bg-blue text-white",
  frames: onLilac,
  constellation: onInk,
  dice: onLilac,
  corridor: "on-dark bg-[#1E2132] text-paper",
  eye: onLilac,
  maze: "on-dark bg-[#080B14] text-paper",
  walker: "bg-[#F5F5EF] text-ink",
  generations: "bg-lime text-ink",
  shortcut: "bg-apricot text-ink",
  peaks: "on-dark bg-blue text-paper",
  muscles: onLilac,
  twoways: onInk,
  gravity: "on-dark bg-[#0B0E1F] text-paper",
  orbits: "on-dark bg-blue text-paper",
  integrators: "bg-apricot text-ink",
  quadtree: "bg-lime text-ink",
  planet: "on-dark bg-[#10142A] text-paper",
  sentinel: "on-dark bg-[#141C28] text-paper",
  difference: "bg-lilac text-ink",
  flow: "on-dark bg-blue text-paper",
  threshold: "bg-apricot text-ink",
  loops: "bg-lime text-ink",
  faces: "bg-apricot text-ink",
  landmarks: onLilac,
  vectors: onLilac,
  browser: onLilac,
  hue: "bg-lime text-ink",
  wave: onInk,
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
