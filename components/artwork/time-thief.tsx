/** TIME THIEF와 글 다섯 편의 표지. 공유 이미지에도 쓰므로 색은 값으로 적는다. */

const C = Math.sqrt(3) / 2;
/** 바닥의 자리를 등각 화면의 점으로 바꾼다. u는 한 칸의 길이다. */
const at = (x: number, z: number, y = 0, u = 38, ox = 200, oy = 102) =>
  `${Math.round((ox + (x - z) * C * u) * 10) / 10} ${Math.round((oy + (x + z) * 0.5 * u - y * u) * 10) / 10}`;

/** 옆에서 본 도둑. 모자와 외투, 뒤로 날리는 목도리. */
const thief = (coat: string, scarf: string, edge = "none") => (
  <g stroke={edge} strokeWidth={edge === "none" ? 0 : 4} strokeLinejoin="round">
    <path d="M-10 36L-24 74H-8L2 46L22 72H38L14 34z" fill={coat} />
    <path d="M-22 -26Q0 -40 20 -24L30 44Q2 56 -30 44z" fill={coat} />
    <path d="M-18 -24Q-56 -34 -84 -12Q-58 -16 -46 -4Q-32 -12 -14 -12z" fill={scarf} />
    <circle cx="3" cy="-46" r="24" fill={coat} />
    <path d="M-36 -52Q4 -70 42 -48Q6 -46 -36 -52z" fill={coat} />
    <path d="M-20 -58L-10 -88Q8 -94 24 -84L26 -56z" fill={coat} />
  </g>
);

/** 달빛 방의 도둑과 시계를 거슬러 뒤에 남은 두 분신. */
export function timethief() {
  return (
    <>
      <rect width="400" height="300" fill="#0B1030" />
      <circle cx="228" cy="142" r="118" fill="#172052" />
      <circle cx="228" cy="142" r="100" fill="none" stroke="#6E8BFF" strokeWidth="7" strokeDasharray="4 48.36" />
      <path d="M306 50A120 120 0 1 0 344 118" fill="none" stroke="#74D7FF" strokeWidth="9" strokeLinecap="round" />
      <path d="M288 58L309 47L311 72" fill="none" stroke="#74D7FF" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M0 236H400V300H0z" fill="#1B2458" />
      <path d="M0 236H400" stroke="#D9A441" strokeWidth="5" />
      <g transform="translate(70 166)" opacity="0.4">{thief("#3C6BD8", "#74D7FF", "#74D7FF")}</g>
      <g transform="translate(146 166)" opacity="0.72">{thief("#3C6BD8", "#74D7FF", "#74D7FF")}</g>
      <g transform="translate(234 162)">
        {thief("#3A4482", "#FF5A6E", "#C9D4FF")}
        <circle cx="13" cy="-42" r="5" fill="#FFE9A8" />
        <path d="M18 -8L54 -26" stroke="#C9D4FF" strokeWidth="15" strokeLinecap="round" />
        <path d="M18 -8L54 -26" stroke="#3A4482" strokeWidth="9" strokeLinecap="round" />
        <path d="M66 -62L88 -40L66 -14L44 -40z" fill="#FFD76A" />
        <path d="M66 -62L74 -40L66 -14L58 -40z" fill="#FFF6D2" />
      </g>
    </>
  );
}

/** 뒤로 도는 화살표를 따라 옅어지는 순간들. */
export function rewindtape() {
  return (
    <>
      <rect width="400" height="300" fill="#DCD5FF" />
      <path d="M44 184H356" stroke="#151723" strokeWidth="6" strokeLinecap="round" />
      {[0, 1, 2, 3, 4, 5, 6].map((i) => (
        <rect key={i} x={36 + i * 49} y={148} width="34" height="72" rx="7" fill={i < 3 ? "#2946E8" : "#F8F8F3"} stroke="#151723" strokeWidth="5" />
      ))}
      <path d="M330 130C312 60 176 48 158 122" fill="none" stroke="#151723" strokeWidth="11" strokeLinecap="round" />
      <path d="M136 98L157 126L184 104" fill="none" stroke="#151723" strokeWidth="11" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="151" cy="184" r="15" fill="#FFB68F" stroke="#151723" strokeWidth="5" />
    </>
  );
}

/** 한 줄이 둘로 갈라지고, 두 줄 위에 같은 사람이 선다. */
export function twolines() {
  const one = (x: number, y: number, fill: string) => (
    <g transform={`translate(${x} ${y})`} stroke="#F8F8F3" strokeWidth="5">
      <path d="M-24 40C-24 2 24 2 24 40z" fill={fill} />
      <circle cy="-10" r="18" fill={fill} />
    </g>
  );
  return (
    <>
      <rect width="400" height="300" fill="#151723" />
      <path d="M36 150H140C184 150 178 126 222 126H372" fill="none" stroke="#8FA2FF" strokeWidth="9" strokeLinecap="round" strokeDasharray="2 18" />
      <path d="M36 150H140C184 150 178 218 222 218H372" fill="none" stroke="#D9FF72" strokeWidth="9" strokeLinecap="round" />
      <circle cx="140" cy="150" r="15" fill="#151723" stroke="#D9FF72" strokeWidth="7" />
      {one(296, 90, "#3C55C8")}
      {one(296, 184, "#FF8A5C")}
    </>
  );
}

/** 기둥에 잘린 부채꼴 시야. 그늘에 숨은 점. */
export function sightcone() {
  return (
    <>
      <rect width="400" height="300" fill="#2946E8" />
      <path d="M78 150L316 52Q344 92 350 122L246 136V164L350 178Q344 208 316 248z" fill="#D9FF72" />
      <circle cx="238" cy="150" r="26" fill="#151723" />
      <circle cx="318" cy="150" r="15" fill="#FF8A5C" stroke="#F8F8F3" strokeWidth="5" />
      <circle cx="78" cy="150" r="36" fill="#F8F8F3" />
      <path d="M58 150Q80 126 104 150Q80 174 58 150z" fill="#151723" />
      <circle cx="86" cy="150" r="7" fill="#D9FF72" />
    </>
  );
}

/** 칸마다 번져 나간 탐색과 그 안에서 찾은 길. */
export function searchgrid() {
  const wall = new Set(["2,1", "2,2", "2,3", "5,0", "5,1", "5,3", "5,4"]);
  const far = (x: number, y: number) => Math.abs(x) + Math.abs(y - 2);
  return (
    <>
      <rect width="400" height="300" fill="#FFB68F" />
      {Array.from({ length: 40 }, (_, i) => [i % 8, Math.floor(i / 8)]).map(([x, y]) => (
        <rect
          key={`${x},${y}`} x={42 + x * 40} y={52 + y * 40} width="35" height="35" rx="5"
          fill={wall.has(`${x},${y}`) ? "#151723" : "#2946E8"}
          fillOpacity={wall.has(`${x},${y}`) ? 1 : Math.max(0.12, 0.62 - far(x, y) * 0.06)}
        />
      ))}
      <path d="M60 150H100V230H180V150H340" fill="none" stroke="#F8F8F3" strokeWidth="17" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M60 150H100V230H180V150H340" fill="none" stroke="#151723" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="60" cy="150" r="13" fill="#D9FF72" stroke="#151723" strokeWidth="5" />
      <path d="M340 128L360 150L340 172L320 150z" fill="#D9FF72" stroke="#151723" strokeWidth="5" strokeLinejoin="round" />
    </>
  );
}

/** 세 축의 길이가 같은 상자와 마름모 바닥. */
export function isobox() {
  const face = (points: string[], fill: string) => <path d={`M${points.join("L")}z`} fill={fill} stroke="#151723" strokeWidth="5" strokeLinejoin="round" />;
  const tiles = [0, 1, 2, 3].flatMap((x) => [0, 1, 2, 3].map((z) => [x, z]));
  return (
    <>
      <rect width="400" height="300" fill="#D9FF72" />
      {tiles.map(([x, z]) => (
        <path key={`${x},${z}`} d={`M${[at(x, z), at(x + 1, z), at(x + 1, z + 1), at(x, z + 1)].join("L")}z`} fill={(x + z) % 2 ? "#F8F8F3" : "#B9C4FF"} stroke="#2946E8" strokeWidth="3" strokeLinejoin="round" />
      ))}
      {face([at(1, 3), at(3, 3), at(3, 3, 2), at(1, 3, 2)], "#FFB68F")}
      {face([at(3, 1), at(3, 3), at(3, 3, 2), at(3, 1, 2)], "#E5794A")}
      {face([at(1, 1, 2), at(3, 1, 2), at(3, 3, 2), at(1, 3, 2)], "#FFE3D2")}
    </>
  );
}
