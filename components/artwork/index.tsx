import type { ArtworkId } from "@/lib/catalog/types";
import { screamArtworks, screamGrounds } from "./dont-scream";
import { inkArtworks, inkGrounds } from "./ink-hero";
import { isobox, rewindtape, searchgrid, sightcone, timethief, twolines } from "./time-thief";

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

/** 감시 화면 세 개. 켜 둔 복도에 누가 서 있다. NIGHT SHIFT. */
function monitors() {
  // 큰 화면은 자명고등학교 복도, 오른쪽은 퐁이랜드와 해무연구소.
  return (
    <>
      <rect width="400" height="300" fill="#07090B" />
      <rect x="12" y="46" width="234" height="208" rx="9" fill="#1A2226" />
      <g transform="translate(20 54)">
        <rect width="218" height="192" fill="#1D4236" />
        <path d="M0 0H218L136 62H82z" fill="#0F241E" />
        <path d="M0 192H218L136 112H82z" fill="#4C7B68" />
        <path d="M82 112H136L146 122H72z" fill="#2F5648" />
        <path d="M218 0L136 62V112L218 192z" fill="#173329" />
        <path d="M218 36L186 55V110L218 131zM177 60L158 71V101L177 109z" fill="#1F3F7A" />
        <path d="M202 45V121M218 82L186 82M167 66V105M177 85H158" stroke="#0F241E" strokeWidth="3" />
        <path d="M22 52L56 68V132L22 166zM64 72L76 78V112L64 124z" fill="#2B6B58" />
        <path d="M30 76L46 81V104L30 104z" fill="#0F241E" />
        <path d="M8 34L52 53V70L8 56z" fill="#0F241E" />
        <path d="M17 45L42 55" stroke="#D5E8C8" strokeWidth="5" />
        <path d="M94 8L124 8L118 22H99z" fill="#EFFFE6" />
        <path d="M103 34H115L113 40H105z" fill="#EFFFE6" />
        <ellipse cx="109" cy="176" rx="29" ry="6" fill="#1D4236" />
        <path d="M99 148H107V176H99zM111 148H119V176H111z" fill="#0B1210" />
        <path d="M94 92L84 134M124 92L134 134" stroke="#0B1210" strokeWidth="10" strokeLinecap="round" />
        <circle cx="82" cy="141" r="5" fill="#CFC5B4" />
        <circle cx="136" cy="141" r="5" fill="#CFC5B4" />
        <path d="M93 88H125L131 156H87z" fill="#0B1210" />
        <path d="M100 88L109 101L118 88z" fill="#E6E9E1" />
        <path d="M106 98H112L114 119L109 125L104 119z" fill="#C23A3A" />
        <path d="M109 47C94 47 89 58 89 72V112L96 105L101 114L105 100H113L117 114L122 105L129 112V72C129 58 124 47 109 47z" fill="#050807" />
        <path d="M107 62Q104 78 107 97H111Q109 78 111 62z" fill="#CFC5B4" />
      </g>
      <rect x="15" y="49" width="228" height="202" rx="7" fill="none" stroke="#85E6BA" strokeWidth="6" />
      <circle cx="34" cy="68" r="6" fill="#E5484D" />
      <rect x="254" y="46" width="134" height="100" rx="9" fill="#1A2226" />
      <g transform="translate(260 52)">
        <rect width="122" height="88" fill="#2A1C44" />
        <path d="M0 0H122V12A10 9 0 0 1 102 12A10 9 0 0 1 81 12A10 9 0 0 1 61 12A10 9 0 0 1 41 12A10 9 0 0 1 20 12A10 9 0 0 1 0 12z" fill="#B63A3A" />
        <path d="M20 0H41V12A10 9 0 0 1 20 12zM61 0H81V12A10 9 0 0 1 61 12zM102 0H122V12A10 9 0 0 1 102 12z" fill="#EBDCC6" />
        <path d="M46 52C36 34 36 18 44 17S56 34 56 50M68 50C68 32 74 15 82 18S84 38 76 53" fill="#EDE4DA" stroke="#EDE4DA" strokeWidth="6" strokeLinejoin="round" />
        <path d="M47 45C42 34 42 25 45 24S52 36 52 46M71 45C72 34 77 24 80 26S78 38 75 46" fill="#D98C98" />
        <path d="M35 88C29 83 27 77 27 70C27 54 42 42 61 42S95 54 95 70C95 77 93 83 87 88z" fill="#EDE4DA" />
        <circle cx="48" cy="66" r="7" fill="#120B12" />
        <circle cx="74" cy="66" r="7" fill="#120B12" />
        <circle cx="48" cy="66" r="2.6" fill="#FF4B4B" />
        <circle cx="74" cy="66" r="2.6" fill="#FF4B4B" />
        <path d="M57 75H65L61 80z" fill="#C9566A" />
      </g>
      <rect x="254" y="154" width="134" height="100" rx="9" fill="#1A2226" />
      <g transform="translate(260 160)">
        <rect width="122" height="88" fill="#59614F" />
        <path d="M0 62H122V88H0z" fill="#3A4036" />
        <rect x="70" y="10" width="38" height="52" fill="#20261F" />
        <path d="M89 10V62" stroke="#59614F" strokeWidth="3" />
        <path d="M8 6H52L48 12H12z" fill="#F4F6DC" />
        <path d="M12 12H48L62 62H0z" fill="#747C64" />
        <g fill="none" stroke="#0C100D" strokeWidth="5" strokeLinecap="round">
          <path d="M36 60V72M24 78L36 72L48 78" />
        </g>
        <path d="M22 53H50V60H22zM23 28H30V54H23z" fill="#0C100D" />
      </g>
    </>
  );
}

/** 스캐너에 비친 여행 가방. 색이 재질을 말해 준다. */
function airport() {
  return (
    <>
      <rect width="400" height="300" fill="#DDF1F0" />
      <path d="M0 252H400V300H0z" fill="#1D3B4A" />
      {[-10, 50, 110, 170, 230, 290, 350].map((x) => <path key={x} d={`M${x + 24} 252L${x} 300`} stroke="#3F6B7C" strokeWidth="6" />)}
      <path d="M162 62V38Q162 28 172 28H228Q238 28 238 38V62" fill="none" stroke="#55808C" strokeWidth="11" />
      <rect x="58" y="62" width="284" height="178" rx="26" fill="#BFDCDD" stroke="#55808C" strokeWidth="9" />
      <circle cx="104" cy="248" r="13" fill="#1D3B4A" />
      <circle cx="296" cy="248" r="13" fill="#1D3B4A" />
      <g style={{ mixBlendMode: "multiply" }}>
        <rect x="80" y="126" width="124" height="88" rx="9" fill="#6FA5EE" />
        <rect x="92" y="137" width="100" height="58" rx="4" fill="#4377D6" />
        <path d="M150 92C196 154 262 160 304 108C296 190 196 206 142 114z" fill="#F3A550" />
        <path d="M250 206C224 206 224 170 250 170C246 144 288 142 288 168L306 174 290 184C290 200 276 206 250 206z" fill="#A77BE8" />
        <path d="M84 88H132" stroke="#7CC48C" strokeWidth="17" strokeLinecap="round" />
      </g>
      <circle cx="272" cy="165" r="5" fill="#2B1C55" />
      <path d="M226 132H214V216H238M296 216H320V132H308" fill="none" stroke="#E4572E" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />
    </>
  );
}

/** 세 장의 색이 겹치는 곳. */
function overlap() {
  return (
    <>
      <rect width="400" height="300" fill="#DDF1F0" />
      <g style={{ mixBlendMode: "multiply" }}>
        <circle cx="150" cy="118" r="78" fill="#F5A04E" style={{ mixBlendMode: "multiply" }} />
        <circle cx="250" cy="118" r="78" fill="#7EA8F7" style={{ mixBlendMode: "multiply" }} />
        <circle cx="200" cy="186" r="78" fill="#D7F264" style={{ mixBlendMode: "multiply" }} />
      </g>
      <circle cx="200" cy="142" r="13" fill="none" stroke={color.ink} strokeWidth="6" />
    </>
  );
}

/** 네모로 꽉 채운 가방. 마지막 하나가 들어갈 자리를 찾는다. */
function suitcase() {
  const box = (x: number, y: number, w: number, h: number, fill: string) => <rect key={`${x}${y}`} x={x} y={y} width={w} height={h} rx="7" fill={fill} stroke={color.ink} strokeWidth="6" />;
  return (
    <>
      <rect width="400" height="300" fill={color.apricot} />
      <path d="M124 60V44Q124 34 134 34H182Q192 34 192 44V60" fill="none" stroke={color.ink} strokeWidth="10" />
      <rect x="40" y="60" width="236" height="184" rx="18" fill={color.paper} stroke={color.ink} strokeWidth="8" />
      {box(54, 74, 92, 74, color.blue)}
      {box(152, 74, 110, 40, color.lime)}
      {box(54, 154, 60, 76, color.lilac)}
      {box(120, 154, 142, 34, color.apricot)}
      {box(152, 120, 48, 28, color.ink)}
      <rect x="120" y="194" width="142" height="36" rx="7" fill="none" stroke={color.ink} strokeWidth="5" strokeDasharray="10 9" />
      <g transform="rotate(-16 336 128)">{box(300, 76, 38, 116, color.blue)}</g>
      <path d="M318 220Q306 244 286 226" fill="none" stroke={color.ink} strokeWidth="7" strokeLinecap="round" />
    </>
  );
}

/** 창구 셋과 그 앞의 구불구불한 한 줄. */
function waiting() {
  const people = [[92, 218], [142, 218], [192, 218], [242, 218], [292, 218], [322, 172], [276, 158], [226, 158], [176, 158]];
  return (
    <>
      <rect width="400" height="300" fill={color.blue} />
      {[84, 172, 260].map((x, i) => (
        <g key={x}>
          <rect x={x} y="58" width="60" height="46" rx="9" fill={i === 1 ? color.lime : color.paper} />
          <path d={`M${x + 14} 81H${x + 46}`} stroke={color.ink} strokeWidth="7" strokeLinecap="round" />
        </g>
      ))}
      <path d="M60 250H340Q366 250 366 220V156Q366 126 336 126H140" fill="none" stroke={color.paper} strokeOpacity="0.4" strokeWidth="6" strokeLinecap="round" />
      {people.map(([x, y], i) => <circle key={i} cx={x} cy={y} r="18" fill={i === 8 ? color.lime : i % 3 === 1 ? color.apricot : color.paper} stroke={color.ink} strokeWidth="5" />)}
    </>
  );
}

/** 계단처럼 오르는 월급과 그 위를 지나는 물가. */
function coins() {
  const piles = [1, 2, 3, 5, 7];
  return (
    <>
      <rect width="400" height="300" fill={color.lime} />
      {piles.map((n, i) => (
        <g key={n}>
          {Array.from({ length: n }, (_, k) => <rect key={k} x={58 + i * 60} y={226 - k * 22} width="50" height="19" rx="9.5" fill={i === 4 ? color.blue : color.paper} stroke={color.ink} strokeWidth="5" />)}
        </g>
      ))}
      <path d="M62 192C170 184 260 152 334 58" fill="none" stroke={color.ink} strokeWidth="8" strokeLinecap="round" strokeDasharray="1 17" />
      <path d="M40 251H360" stroke={color.ink} strokeWidth="7" strokeLinecap="round" />
    </>
  );
}

/** 게시판에 붙은 규칙들. 겹친 것 가운데 하나가 이긴다. */
function ruleboard() {
  const line = (y: number, tone: string, w: number) => (
    <g key={y}>
      <rect x="78" y={y} width="244" height="34" rx="9" fill={color.paper} />
      <circle cx="98" cy={y + 17} r="8" fill={tone} />
      <path d={`M120 ${y + 17}H${120 + w}`} stroke={color.ink} strokeWidth="8" strokeLinecap="round" />
    </g>
  );
  return (
    <>
      <rect width="400" height="300" fill={color.ink} />
      <rect x="54" y="52" width="292" height="196" rx="20" fill="#3B3F58" />
      {line(74, color.apricot, 118)}
      {line(118, color.apricot, 82)}
      {line(206, color.apricot, 100)}
      <g transform="rotate(-4 200 176)">
        <rect x="66" y="152" width="272" height="46" rx="11" fill={color.lime} stroke={color.ink} strokeWidth="6" />
        <path d="M86 175L96 185 114 163" fill="none" stroke={color.ink} strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M134 175H286" stroke={color.ink} strokeWidth="9" strokeLinecap="round" />
      </g>
    </>
  );
}

/** 몸을 기울여 붉은 빛 사이를 빠져나가는 요원. LASER ESCAPE. */
function laserescape() {
  const beam = (x1: number, y1: number, x2: number, y2: number, tone = "#FF2548") => (
    <g key={`${x1}${y1}`} strokeLinecap="round">
      <path d={`M${x1} ${y1}L${x2} ${y2}`} stroke={tone} strokeOpacity="0.16" strokeWidth="44" />
      <path d={`M${x1} ${y1}L${x2} ${y2}`} stroke={tone} strokeOpacity="0.32" strokeWidth="26" />
      <path d={`M${x1} ${y1}L${x2} ${y2}`} stroke={tone} strokeWidth="13" />
      <path d={`M${x1} ${y1}L${x2} ${y2}`} stroke="#fff" strokeWidth="5" />
    </g>
  );
  const limb = (d: string, w: number) => (
    <g key={d} fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d={d} stroke="#A9BBDA" strokeWidth={w + 6} />
      <path d={d} stroke="#27344E" strokeWidth={w} />
    </g>
  );
  return (
    <>
      <rect width="400" height="300" fill="#0A1020" />
      <path d="M0 0L128 74V214L0 300M400 0L272 74V214L400 300M128 74H272M128 214H272M0 150H128M272 150H400" fill="none" stroke="#24345A" strokeWidth="5" />
      <rect x="128" y="74" width="144" height="140" fill="#101A33" />
      {beam(-20, 66, 420, 34)}
      {beam(92, -20, 130, 320)}
      <g transform="translate(236 176) rotate(17)">
        {limb("M-46 6L-84 44 -62 88", 22)}
        {limb("M46 6L92 -14 116 -58", 22)}
        <path d="M-56 4Q0 -16 56 4L44 74 48 150H-48L-44 74z" fill="#27344E" stroke="#A9BBDA" strokeWidth="6" strokeLinejoin="round" />
        <path d="M-40 22L-14 50V120M40 22L14 50V120" fill="none" stroke="#D9FF72" strokeWidth="6" strokeLinecap="round" />
        <circle cx="0" cy="26" r="10" fill="#fff" stroke="#D9FF72" strokeWidth="5" />
        <circle cx="117" cy="-62" r="15" fill="#121B2E" stroke="#D9FF72" strokeWidth="6" />
        <path d="M-36 -48C-40 -104 40 -104 36 -48L32 -22Q0 6 -32 -22z" fill="#33425F" stroke="#A9BBDA" strokeWidth="6" />
        <path d="M-31 -62H31L27 -40 7 -36 0 -42 -7 -36 -27 -40z" fill="#D9FF72" />
        <path d="M-24 -58H4" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
      </g>
      {beam(410, 150, 330, 320, "#36D8FF")}
    </>
  );
}

/** 관절 점이 차례로 이어진 몸. */
function keypoints() {
  const P = { h: [200, 88], l: [146, 142], r: [254, 142], el: [84, 170], er: [318, 118], wl: [52, 108], wr: [350, 56] };
  const d = (list: number[][]) => `M${list.map((p) => p.join(" ")).join("L")}`;
  return (
    <>
      <rect width="400" height="300" fill={color.lilac} />
      <g transform="translate(40 36) scale(0.8)">
      <path d="M146 142H254L236 360H164z" fill={color.blue} fillOpacity="0.16" />
      <path d={`${d([P.wl, P.el, P.l, P.r, P.er, P.wr])}M146 142L168 262M254 142L232 262`} fill="none" stroke={color.blue} strokeWidth="13" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx="200" cy="84" r="42" fill={color.paper} stroke={color.blue} strokeWidth="13" />
      {[P.l, P.r, P.el, P.er, P.wl, P.wr, [168, 254], [232, 254]].map(([x, y]) => (
        <circle key={`${x}${y}`} cx={x} cy={y} r="17" fill={color.lime} stroke={color.ink} strokeWidth="7" />
      ))}
      {[[185, 78], [215, 78], [200, 94]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="6" fill={color.ink} />)}
      </g>
    </>
  );
}

/** 팔의 캡슐과 빛 사이의 가장 짧은 거리. */
function capsule() {
  return (
    <>
      <rect width="400" height="300" fill="#0A1020" />
      <path d="M78 96L196 206L330 164" fill="none" stroke="#32508F" strokeWidth="74" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M78 96L196 206L330 164" fill="none" stroke={color.paper} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
      {[[78, 96], [196, 206], [330, 164]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="13" fill={color.paper} />)}
      <path d="M150 20L420 116" stroke="#FF2548" strokeOpacity="0.3" strokeWidth="36" strokeLinecap="round" />
      <path d="M150 20L420 116" stroke="#FF2548" strokeWidth="13" strokeLinecap="round" />
      <path d="M150 20L420 116" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
      <path d="M330 164L353 99" stroke={color.lime} strokeWidth="8" strokeDasharray="1 14" strokeLinecap="round" />
    </>
  );
}

/** 떨리는 값과 그 속을 지나는 고른 선. */
function jitter() {
  const y = [150, 128, 168, 140, 172, 134, 158, 146, 118, 132, 88, 104, 74, 98, 80, 112, 92, 150, 136, 190, 178, 214, 188, 206];
  return (
    <>
      <rect width="400" height="300" fill={color.lilac} />
      <path d={y.map((v, i) => `${i ? "L" : "M"}${8 + i * 17} ${v}`).join("")} fill="none" stroke={color.ink} strokeOpacity="0.45" strokeWidth="6" strokeLinejoin="round" />
      {y.map((v, i) => <circle key={i} cx={8 + i * 17} cy={v} r="7" fill={color.ink} />)}
      <path d="M-10 150C80 150 110 152 146 132S210 76 270 98 330 200 420 204" fill="none" stroke={color.blue} strokeWidth="15" strokeLinecap="round" />
    </>
  );
}

/** 크기와 자리가 다른 같은 자세 둘. */
function posematch() {
  const body = (x: number, y: number, s: number, fill: string, line: string) => (
    <g transform={`translate(${x} ${y}) scale(${s})`} fill="none" stroke={line} strokeWidth="17" strokeLinecap="round" strokeLinejoin="round">
      <path d="M-78 -86L-66 -22L-34 0H34L66 -22L78 -86" />
      <path d="M-34 0L-24 90H24L34 0z" fill={fill} />
      <circle cx="0" cy="-46" r="25" fill={fill} />
    </g>
  );
  return (
    <>
      <rect width="400" height="300" fill={color.blue} />
      <path d="M154 108L242 128M156 216L244 194" stroke={color.lilac} strokeWidth="6" strokeDasharray="1 14" strokeLinecap="round" />
      {body(108, 164, 1.02, color.blue, color.lime)}
      {body(296, 164, 0.66, color.blue, color.paper)}
    </>
  );
}

/** 드문드문 온 결과 사이를 촘촘한 화면이 채운다. */
function between() {
  const y = (x: number) => 150 + 58 * Math.sin((x - 20) / 58);
  return (
    <>
      <rect width="400" height="300" fill={color.ink} />
      {Array.from({ length: 19 }, (_, i) => 20 + i * 20).map((x) => (
        <circle key={x} cx={x} cy={y(x)} r="7" fill={color.lilac} />
      ))}
      {[20, 100, 180, 260, 340].map((x) => (
        <g key={x}>
          <path d={`M${x} 56V244`} stroke={color.paper} strokeOpacity="0.22" strokeWidth="4" />
          <circle cx={x} cy={y(x)} r="21" fill={color.lime} stroke={color.ink} strokeWidth="7" />
        </g>
      ))}
    </>
  );
}

/** 작은 기체 하나와 마주 선 여섯 장갑의 핵. NEMESIS. */
function nemesis() {
  return (
    <>
      <rect width="400" height="300" fill="#0B0F1E" />
      <path d="M0 236L150 186H400M40 300L168 190M196 300l-8-112M330 300L226 188M400 262L250 188" stroke="#253056" strokeWidth="4" fill="none" />
      <circle cx="256" cy="120" r="112" fill="#FF365E" fillOpacity="0.13" />
      {[0, 60, 120, 180, 240, 300].map((a) => (
        <g key={a} transform={`translate(256 120) rotate(${a + 14})`}>
          <path d="M52 -34L92 -46 112 -12 104 30 62 34 48 0z" fill={a % 120 ? "#3B4470" : "#56619A"} stroke="#0B0F1E" strokeWidth="5" />
          <path d="M70 -26L92 -34 102 -10" fill="none" stroke="#FF6B88" strokeWidth="5" strokeLinecap="round" />
        </g>
      ))}
      <path d="M256 70l43 25v50l-43 25-43-25V95z" fill="#171E3A" stroke="#7C88BF" strokeWidth="6" />
      <circle cx="256" cy="120" r="28" fill="#FF365E" />
      <circle cx="248" cy="112" r="10" fill="#FFD9E0" />
      <path d="M208 160L112 226" stroke="#FF365E" strokeWidth="5" strokeDasharray="3 13" strokeLinecap="round" />
      {[[186, 176], [160, 150], [206, 206], [138, 190]].map(([x, y]) => (
        <circle key={x} cx={x} cy={y} r="9" fill="#FFD9E0" stroke="#FF365E" strokeWidth="6" />
      ))}
      <g transform="translate(76 244) rotate(-34)">
        <path d="M-50 -8L-22 -6V6L-50 8l12-8z" fill="#FFD469" />
        <path d="M46 0L6 -17 -14 -40 -28 -36 -18 -10V10L-28 36l14 4L6 17z" fill="#DCEBFF" stroke="#0B0F1E" strokeWidth="5" strokeLinejoin="round" />
        <path d="M28 0L4 -8V8z" fill="#22B8DB" />
        <path d="M-14 -40l30 7M-14 40l30-7" stroke="#6BE8FF" strokeWidth="7" strokeLinecap="round" />
      </g>
    </>
  );
}

/** 앞서 달리는 나와 뒤따르는 과거의 나. ECHO. */
function echo() {
  const jelly = (x: number, y: number, turn: number, fill: string, line: string, me: boolean) => (
    <g key={`${x}`} transform={`translate(${x} ${y}) rotate(${turn})`}>
      {me && (
        <>
          <path d="M-4 -42Q-6 -64 -26 -70" fill="none" stroke="#fff" strokeWidth="14" strokeLinecap="round" />
          <path d="M-4 -42Q-6 -64 -26 -70" fill="none" stroke="#7FBF35" strokeWidth="6" strokeLinecap="round" />
          <circle cx="-27" cy="-70" r="11" fill="#FFE667" stroke="#fff" strokeWidth="5" />
        </>
      )}
      <ellipse rx="58" ry="46" fill={fill} fillOpacity={me ? 1 : 0.38} stroke={line} strokeWidth="7" />
      {[-4, 26].map((e) => (
        <g key={e}>
          <ellipse cx={e} cy="-8" rx={me ? 14 : 10} ry={me ? 17 : 14} fill={me ? "#fff" : "#0C0F20"} />
          {me && <ellipse cx={e + 5} cy="-7" rx="7.5" ry="9.5" fill="#1B2410" />}
        </g>
      ))}
      {me && <path d="M8 18q8 8 17 1" fill="none" stroke="#1B2410" strokeWidth="5" strokeLinecap="round" />}
    </g>
  );
  return (
    <>
      <rect width="400" height="300" fill="#101326" />
      <rect x="-30" y="26" width="460" height="248" rx="34" fill="#1B2140" stroke="#343D68" strokeWidth="7" />
      <path d="M200 26H396" stroke="#FF5577" strokeWidth="7" />
      <path d="M20 250C60 120 120 90 178 150S270 236 330 118" fill="none" stroke="#fff" strokeOpacity="0.25" strokeWidth="6" strokeDasharray="2 17" strokeLinecap="round" />
      {jelly(56, 208, -38, "#49DFFF", "#49DFFF", false)}
      {jelly(128, 128, 14, "#AC80FF", "#AC80FF", false)}
      {jelly(222, 186, 26, "#FF5577", "#FF5577", false)}
      {jelly(318, 124, -20, "#D9FF72", "#fff", true)}
      <g strokeLinejoin="round" stroke="#141225" strokeWidth="5">
        <path d="M344 208h26l12 15-25 29-25-29z" fill="#FFE667" />
        <path d="M350 208l-6 15 13 29 13-29-6-15z" fill="#FFF6B8" stroke="none" />
      </g>
    </>
  );
}

/** 앞서가는 사람과 길을 따지는 상대. MAZE. */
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

/** 출발점에서 물결처럼 번지는 탐색과 한 줄로 파고드는 탐색. BFS와 DFS. */
function ripples() {
  const cells = Array.from({ length: 12 * 9 }, (_, i) => [i % 12, Math.floor(i / 12)]);
  return (
    <>
      <rect width="400" height="300" fill={color.ink} />
      {cells.map(([x, y]) => {
        const far = Math.abs(x - 3) + Math.abs(y - 5);
        return far < 7 ? <rect key={`${x}-${y}`} x={x * 32 + 10} y={y * 32 + 8} width="28" height="28" rx="5" fill={color.blue} opacity={round(1 - far * 0.12)} /> : <rect key={`${x}-${y}`} x={x * 32 + 10} y={y * 32 + 8} width="28" height="28" rx="5" fill="#23263A" />;
      })}
      <path d="M120 182H152V86H216V246H280V54H344V214" fill="none" stroke={color.lime} strokeWidth="9" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx="120" cy="182" r="13" fill={color.paper} />
      <circle cx="344" cy="214" r="13" fill={color.apricot} />
    </>
  );
}

/** 벽을 돌아 도착점의 빛을 향하는 길. A*. */
function beacon() {
  return (
    <>
      <rect width="400" height="300" fill={color.blue} />
      <g fill="none" stroke={color.paper} strokeWidth="3">
        {[34, 70, 106, 142, 178, 214].map((r, i) => (
          <circle key={r} cx="318" cy="82" r={r} opacity={round(0.6 - i * 0.09)} />
        ))}
      </g>
      <path d="M212 40V196H300" fill="none" stroke={color.ink} strokeWidth="20" strokeLinejoin="round" strokeLinecap="round" />
      <path d="M62 244L176 236L330 226L318 82" fill="none" stroke={color.lime} strokeWidth="10" strokeLinejoin="round" strokeLinecap="round" />
      <path d="M62 244L190 150" fill="none" stroke={color.paper} strokeWidth="6" strokeDasharray="2 15" strokeLinecap="round" />
      <circle cx="62" cy="244" r="20" fill={color.paper} stroke={color.ink} strokeWidth="6" />
      <path d="M318 48L328 72L352 82L328 92L318 116L308 92L284 82L308 72Z" fill={color.apricot} stroke={color.ink} strokeWidth="5" strokeLinejoin="round" />
    </>
  );
}

/** 자라나는 미로. 윌슨의 방법으로 실제로 만든 벽이다. */
function grown() {
  return (
    <>
      <rect width="400" height="300" fill={color.lime} />
      <path d="M30 31h340v238h-340zM64 31v34M132 31v34M234 31v34M302 31v34M98 65h34M132 65h34M166 65h34M166 65v34M200 65v34M234 65h34M302 65h34M336 65v34M30 99h34M98 99v34M132 99h34M166 99v34M234 99v34M268 99h34M302 99h34M302 99v34M30 133h34M98 133v34M132 133h34M166 133h34M200 133v34M234 133h34M268 133h34M336 133v34M30 167h34M98 167h34M98 167v34M132 167h34M166 167h34M234 167h34M268 167v34M302 167v34M336 167h34M64 201v34M132 201h34M132 201v34M166 201h34M166 201v34M200 201v34M234 201h34M268 201h34M302 201v34M336 201h34M30 235h34M64 235h34M98 235h34M200 235h34M268 235h34M268 235v34M336 235v34" fill="none" stroke={color.ink} strokeWidth="8" strokeLinecap="round" />
      <path d="M47 48L47 82L81 82L81 116L81 150L81 184L81 218L115 218L115 184L149 184L183 184L217 184L217 150L251 150L285 150L319 150L319 184L319 218L353 218L353 252" fill="none" stroke={color.blue} strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="47" cy="48" r="10" fill={color.paper} stroke={color.ink} strokeWidth="4" />
      <circle cx="353" cy="252" r="10" fill={color.apricot} stroke={color.ink} strokeWidth="4" />
    </>
  );
}

/** 늪을 가로지르는 짧은 길과 돌아가는 싼 길. */
function swamp() {
  return (
    <>
      <rect width="400" height="300" fill={color.apricot} />
      <path d="M150 96C190 62 262 78 276 126C292 176 262 218 206 214C146 210 112 174 118 140C121 120 132 110 150 96Z" fill={color.ink} />
      <g fill="none" stroke={color.lilac} strokeWidth="5" strokeLinecap="round" opacity="0.7">
        <path d="M152 126q14 -10 28 0t28 0M196 176q14 -10 28 0t28 0M150 164q10 -8 20 0" />
      </g>
      <path d="M52 150H348" stroke={color.paper} strokeWidth="8" strokeDasharray="3 17" strokeLinecap="round" />
      <path d="M52 150C62 262 130 262 200 262C274 262 340 256 348 150" fill="none" stroke={color.blue} strokeWidth="11" strokeLinecap="round" />
      <circle cx="52" cy="150" r="20" fill={color.lime} stroke={color.ink} strokeWidth="6" />
      <circle cx="348" cy="150" r="20" fill={color.paper} stroke={color.ink} strokeWidth="6" />
    </>
  );
}

/** 줄지어 선 수많은 미로. */
function thousand() {
  const row =
    "M20 27h50v50h-50zM40 27v10M30 37v10M50 37v10M60 37h10M30 47h10M30 47v10M40 47h10M50 47h10M50 47v10M30 57v10M40 57h10M50 57v10M60 57h10M60 57v10M30 67h10M50 67h10M82 27h50v50h-50zM112 27v10M122 27v10M82 37h10M92 37v10M102 37v10M112 37v10M102 47h10M122 47h10M122 47v10M82 57h10M102 57v10M112 57h10M92 67v10M102 67h10M102 67v10M122 67h10M144 27h50v50h-50zM154 27v10M154 37h10M174 37h10M184 37h10M184 37v10M154 47v10M164 47v10M174 47h10M184 47v10M154 57h10M154 57v10M164 57h10M144 67h10M154 67h10M174 67v10M184 67h10M206 27h50v50h-50zM216 27v10M216 37h10M216 37v10M226 37h10M246 37h10M216 47h10M216 47v10M226 47h10M236 47h10M226 57v10M236 57h10M246 57v10M216 67v10M226 67v10M236 67v10M246 67v10M268 27h50v50h-50zM308 27v10M278 37v10M288 37h10M288 37v10M268 47h10M288 47h10M288 47v10M298 47h10M298 47v10M278 57h10M278 57v10M298 57v10M308 57h10M268 67h10M278 67h10M308 67h10M330 27h50v50h-50zM360 27v10M370 27v10M340 37h10M340 37v10M360 37v10M340 47v10M350 47h10M360 47h10M360 47v10M340 57h10M350 57v10M370 57h10M370 57v10M330 67h10M350 67h10M360 67h10";
  return (
    <>
      <rect width="400" height="300" fill={color.lilac} />
      {[0, 1, 2, 3].map((i) => (
        <g key={i} transform={i % 2 ? `translate(400 ${i * 66})scale(-1 1)` : `translate(0 ${i * 66})`}>
          <path d={row} fill={color.paper} stroke={color.ink} strokeWidth="2.6" strokeLinecap="round" />
        </g>
      ))}
      <rect x="206" y="93" width="50" height="50" fill="none" stroke={color.blue} strokeWidth="7" strokeLinejoin="round" />
    </>
  );
}

/** 고리로 이은 기록 테이프와 그 위를 되풀이하는 나. 리플레이 글. */
function tape() {
  const loop = "M92 150C92 78 176 70 200 150S308 222 308 150S224 78 200 150S92 222 92 150";
  return (
    <>
      <rect width="400" height="300" fill={color.apricot} />
      <path d={loop} fill="none" stroke={color.ink} strokeWidth="62" strokeLinejoin="round" />
      <path d={loop} fill="none" stroke={color.paper} strokeWidth="50" />
      <path d={loop} fill="none" stroke={color.ink} strokeWidth="9" strokeDasharray="1 21" strokeLinecap="round" />
      {[[116, 98, 0.35], [92, 158, 0.65], [128, 206, 1]].map(([x, y, a]) => (
        <circle key={x} cx={x} cy={y} r="29" fill={a === 1 ? color.lime : color.blue} fillOpacity={a} stroke={color.ink} strokeWidth="6" strokeOpacity={a} />
      ))}
      <circle cx="122" cy="201" r="5" fill={color.ink} />
      <circle cx="141" cy="201" r="5" fill={color.ink} />
      <path d="M125 214q7 6 14 0" fill="none" stroke={color.ink} strokeWidth="4" strokeLinecap="round" />
    </>
  );
}

/** 끊긴 자리 사이로 원을 뚫고 지나간 공. 충돌 글. */
function impact() {
  return (
    <>
      <rect width="400" height="300" fill={color.blue} />
      <circle cx="206" cy="156" r="92" fill="none" stroke={color.paper} strokeWidth="6" strokeDasharray="2 14" strokeLinecap="round" />
      <circle cx="206" cy="156" r="62" fill={color.ink} />
      <path d="M-10 118H410" stroke={color.paper} strokeWidth="5" opacity="0.5" />
      {[62, 344].map((x) => (
        <circle key={x} cx={x} cy="118" r="30" fill={color.lime} stroke={color.ink} strokeWidth="6" />
      ))}
      <path d="M122 118l-30 -13l10 13l-10 13zM282 118l-30 -13l10 13l-10 13z" fill={color.paper} />
      <path d="M157 118l-9 -30l22 14l12 -26l6 28l28 -10l-18 22" fill={color.apricot} stroke={color.ink} strokeWidth="5" strokeLinejoin="round" />
    </>
  );
}

/** 간격이 다른 두 줄의 눈금이 같은 자리에서 만난다. 고정 간격 글. */
function ticks() {
  return (
    <>
      <rect width="400" height="300" fill={color.lime} />
      <rect x="-10" y="54" width="420" height="82" fill={color.ink} />
      <rect x="-10" y="164" width="420" height="82" fill={color.paper} stroke={color.ink} strokeWidth="6" />
      <g strokeLinecap="round" strokeWidth="9">
        <path d="M40 78v34M200 78v34M360 78v34" stroke={color.paper} />
        <path d="M40 188v34M104 188v34M168 188v34M232 188v34M296 188v34M360 188v34" stroke={color.ink} />
      </g>
      <path d="M360 20V280" stroke={color.blue} strokeWidth="8" strokeDasharray="1 17" strokeLinecap="round" />
      {[95, 205].map((y) => (
        <circle key={y} cx="360" cy={y} r="25" fill={color.apricot} stroke={color.ink} strokeWidth="6" />
      ))}
    </>
  );
}

/** 떨어지며 늘어나고 닿으며 눌리는 젤리. 게임 필 글. */
function bounce() {
  return (
    <>
      <rect width="400" height="300" fill={color.lilac} />
      <rect y="238" width="400" height="62" fill={color.ink} />
      <path d="M44 214C74 46 128 40 178 214" fill="none" stroke={color.blue} strokeWidth="6" strokeDasharray="1 16" strokeLinecap="round" />
      <ellipse cx="56" cy="150" rx="26" ry="42" transform="rotate(14 56 150)" fill={color.blue} fillOpacity="0.35" />
      <circle cx="110" cy="80" r="33" fill={color.blue} fillOpacity="0.6" />
      <g stroke={color.ink} strokeWidth="7">
        <ellipse className="art-press" cx="258" cy="200" rx="86" ry="38" fill={color.lime} />
      </g>
      <circle cx="240" cy="190" r="7" fill={color.ink} />
      <circle cx="282" cy="190" r="7" fill={color.ink} />
      <path d="M250 208q11 9 22 0" fill="none" stroke={color.ink} strokeWidth="6" strokeLinecap="round" />
      <path d="M160 150l-20 -24M208 130l-6 -34M308 130l8 -34M356 150l22 -22" stroke={color.apricot} strokeWidth="10" strokeLinecap="round" />
    </>
  );
}

/** 첫 세대의 주저앉은 몸과 달리는 몸. EVOLUTION. */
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

/** 넷 가운데 하나가 사라졌다. 변화맹. */
function absent() {
  const chair = (x: number, fill: string, dashed = false) => (
    <g key={x} transform={`translate(${x} 0)`} fill={dashed ? "none" : fill} stroke={color.ink} strokeWidth={dashed ? 5 : 0} strokeDasharray={dashed ? "9 9" : undefined} strokeLinejoin="round">
      <rect x="0" y="86" width="60" height="66" rx="12" />
      <rect x="-5" y="164" width="70" height="20" rx="8" />
      {!dashed && <path d="M8 184V232M52 184V232" stroke={fill} strokeWidth="10" strokeLinecap="round" />}
    </g>
  );
  return (
    <>
      <rect width="400" height="300" fill={color.lilac} />
      <rect y="226" width="400" height="74" fill={color.ink} fillOpacity="0.1" />
      {chair(38, color.blue)}
      {chair(126, color.blue)}
      {chair(214, color.ink, true)}
      {chair(302, color.blue)}
    </>
  );
}

/** 시간 위에 흩어진 사건과 그것을 정하는 주사위. */
function schedule() {
  const dots = [[70, 78], [118, 192], [158, 116], [206, 230], [248, 78], [286, 154], [322, 230], [352, 116]];
  return (
    <>
      <rect width="400" height="300" fill={color.blue} />
      {[78, 116, 154, 192, 230].map((y) => (
        <path key={y} d={`M34 ${y}H366`} stroke="#fff" strokeOpacity="0.28" strokeWidth="4" strokeLinecap="round" />
      ))}
      {dots.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={i === 5 ? 20 : 13} fill={i === 5 ? color.apricot : color.lime} />
      ))}
      <g transform="translate(66 236) rotate(-14)">
        <rect x="-40" y="-40" width="80" height="80" rx="18" fill={color.paper} stroke={color.ink} strokeWidth="6" />
        {[[-18, -18], [18, 18], [0, 0], [18, -18], [-18, 18]].map(([x, y]) => (
          <circle key={`${x}${y}`} cx={x} cy={y} r="7.5" fill={color.ink} />
        ))}
      </g>
    </>
  );
}

/** 볼록하게 휜 화면과 갈라진 세 색. */
function tube() {
  return (
    <>
      <rect width="400" height="300" fill="#0B1512" />
      <path d="M52 48Q200 22 348 48Q372 150 348 252Q200 278 52 252Q28 150 52 48Z" fill="#1B3A2E" stroke="#38775C" strokeWidth="7" />
      <g fill="none" stroke="#85E6BA" strokeOpacity="0.4" strokeWidth="3">
        <path d="M43 100Q200 86 357 100M40 150H360M43 200Q200 214 357 200" />
        <path d="M126 37Q112 150 126 263M200 35V265M274 37Q288 150 274 263" />
      </g>
      {[[-9, "#FF5A5A"], [0, "#7CFFB2"], [9, "#5A8CFF"]].map(([dx, fill]) => (
        <g key={fill} transform={`translate(${dx} 0)`} fill={fill as string} fillOpacity="0.72">
          <ellipse cx="200" cy="112" rx="20" ry="26" />
          <path d="M156 228V178Q156 146 200 146T244 178V228Z" />
        </g>
      ))}
      <path d="M46 176H354" stroke="#fff" strokeOpacity="0.5" strokeWidth="6" strokeDasharray="60 12 24 9" />
    </>
  );
}

/** 두 장을 겹쳐 남은 것만 네모로 짚는다. */
function residue() {
  const cells = [[4, 2], [5, 2], [4, 3], [5, 3], [6, 3], [3, 4], [4, 4], [5, 4], [6, 4], [4, 5], [5, 5]];
  return (
    <>
      <rect width="400" height="300" fill={color.apricot} />
      <rect x="54" y="34" width="250" height="196" rx="14" fill={color.paper} stroke={color.ink} strokeWidth="6" />
      <rect x="96" y="70" width="250" height="196" rx="14" fill={color.ink} />
      {Array.from({ length: 54 }, (_, i) => {
        const x = i % 9;
        const y = Math.floor(i / 9);
        const on = cells.some(([a, b]) => a === x && b === y + 1);
        return <rect key={i} x={109 + x * 25} y={85 + y * 28} width="21" height="23" rx="4" fill={on ? color.lime : "#fff"} fillOpacity={on ? 1 : 0.1} />;
      })}
      <rect x="176" y="105" width="116" height="126" rx="8" fill="none" stroke="#6BE8FF" strokeWidth="6" />
    </>
  );
}

/** 보이지 않는 곳에서 다가오는 소리. */
function hearing() {
  return (
    <>
      <rect width="400" height="300" fill="#1E2132" />
      <g fill="none" strokeLinecap="round" strokeWidth="9">
        <path d="M262 98Q292 150 262 202" stroke={color.apricot} />
        <path d="M298 72Q342 150 298 228" stroke={color.apricot} strokeOpacity="0.72" />
        <path d="M334 46Q392 150 334 254" stroke={color.apricot} strokeOpacity="0.42" />
        <path d="M62 122Q48 150 62 178" stroke={color.lilac} strokeOpacity="0.45" />
      </g>
      <circle cx="160" cy="150" r="74" fill={color.lilac} />
      <path d="M142 78L160 54L178 78Z" fill={color.lilac} />
      <rect x="74" y="126" width="24" height="48" rx="12" fill={color.blue} />
      <rect x="222" y="126" width="24" height="48" rx="12" fill={color.apricot} />
      <path d="M128 140h20M172 140h20" stroke="#1E2132" strokeWidth="8" strokeLinecap="round" />
    </>
  );
}

/** 상태에서 상태로 가는 화살표. 굵을수록 자주 간다. */
function transition() {
  return (
    <>
      <rect width="400" height="300" fill={color.lilac} />
      <g transform="translate(28 12) scale(0.86)">
      <g fill="none" stroke={color.ink} strokeLinecap="round" strokeLinejoin="round">
        <path d="M118 132C150 66 232 62 272 98" strokeWidth="18" />
        <path d="M238 84L276 102L272 60" strokeWidth="14" />
        <path d="M292 178C276 226 236 246 204 246" strokeWidth="6" />
        <path d="M222 232L202 246L222 260" strokeWidth="6" />
        <path d="M150 218C118 204 104 192 98 182" strokeWidth="6" />
        <path d="M118 184L96 180L98 204" strokeWidth="6" />
      </g>
      <circle cx="92" cy="138" r="40" fill={color.paper} stroke={color.ink} strokeWidth="6" />
      <circle cx="300" cy="134" r="52" fill={color.blue} />
      <circle cx="176" cy="236" r="30" fill={color.apricot} stroke={color.ink} strokeWidth="6" />
      <path d="M278 134h44M304 114l20 20l-20 20" fill="none" stroke={color.paper} strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    </>
  );
}

/** 어느 팔을 당길까. */
function levers() {
  const arms = [
    { x: 74, y: 118, fill: color.lilac },
    { x: 158, y: 92, fill: color.lilac },
    { x: 242, y: 196, fill: color.lime },
    { x: 326, y: 108, fill: color.lilac },
  ];
  return (
    <>
      <rect width="400" height="300" fill={color.ink} />
      <rect x="28" y="176" width="344" height="92" rx="20" fill={color.blue} />
      {arms.map((a) => (
        <g key={a.x}>
          <rect x={a.x - 26} y="196" width="52" height="16" rx="8" fill={color.ink} />
          <path d={`M${a.x} 204V${a.y}`} stroke={color.paper} strokeWidth="11" strokeLinecap="round" />
          <circle cx={a.x} cy={a.y} r="25" fill={a.fill} />
        </g>
      ))}
      <path d="M242 74v62M222 116l20 22l20-22" fill="none" stroke={color.lime} strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" />
    </>
  );
}

/** 공격과 도망을 저울에 단다. */
function verdict() {
  return (
    <>
      <rect width="400" height="300" fill={color.apricot} />
      <path d="M200 64V236M142 238H258" stroke={color.ink} strokeWidth="14" strokeLinecap="round" />
      <path d="M76 126L324 74" stroke={color.ink} strokeWidth="12" strokeLinecap="round" />
      <circle cx="200" cy="100" r="17" fill={color.paper} stroke={color.ink} strokeWidth="7" />
      <path d="M76 126L34 208M76 126L118 208M324 74L282 156M324 74L366 156" stroke={color.ink} strokeWidth="5" />
      <path d="M26 208H126A50 40 0 0 1 26 208Z" fill={color.ink} />
      <path d="M274 156H374A50 40 0 0 1 274 156Z" fill={color.ink} />
      <path d="M76 142L102 202H50Z" fill={color.blue} />
      <circle cx="324" cy="138" r="17" fill={color.paper} />
    </>
  );
}

/** 커지는 원이 달리는 상대에게 닿는 순간. */
function intercept() {
  return (
    <>
      <rect width="400" height="300" fill={color.blue} />
      <g fill="none" stroke={color.paper}>
        <circle cx="96" cy="206" r="70" strokeWidth="4" strokeOpacity="0.28" />
        <circle cx="96" cy="206" r="136" strokeWidth="4" strokeOpacity="0.45" />
        <circle cx="96" cy="206" r="203" strokeWidth="6" />
      </g>
      <path d="M176 86L356 184" stroke={color.lilac} strokeWidth="9" strokeDasharray="2 20" strokeLinecap="round" />
      <path d="M96 206L284 146" stroke={color.lime} strokeWidth="10" strokeLinecap="round" />
      <circle cx="96" cy="206" r="24" fill={color.ink} />
      <circle cx="158" cy="78" r="24" fill={color.lilac} />
      <circle cx="289" cy="146" r="30" fill={color.lime} stroke={color.ink} strokeWidth="8" />
    </>
  );
}

/** 몸은 같고 머리만 다른 다섯 적. */
function rivals() {
  const hex = "M0-40L35-20V20L0 40L-35 20V-20Z";
  const heads = [
    [104, 104, color.lilac],
    [200, 104, color.lilac],
    [296, 104, color.lilac],
    [152, 196, color.lilac],
    [248, 196, "#D9FF72"],
  ] as const;
  return (
    <>
      <rect width="400" height="300" fill="#0B0F1E" />
      {heads.map(([x, y, fill], i) => (
        <g key={i} transform={`translate(${x} ${y}) scale(1.04)`}>
          <path d={hex} fill={fill} />
          {i === 0 && <path d="M-15-9L15 9M-15 9L15-9" stroke="#0B0F1E" strokeWidth="8" strokeLinecap="round" />}
          {i === 1 && <path d="M-15-9H15M-15 9H15" stroke="#0B0F1E" strokeWidth="8" strokeLinecap="round" />}
          {i === 2 && <path d="M-16 0H14M4-12L16 0L4 12" fill="none" stroke="#0B0F1E" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />}
          {i === 3 && <path d="M-15 8L-5-8L5 8L15-8" fill="none" stroke="#0B0F1E" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />}
          {i === 4 && <circle r="13" fill="#0B0F1E" />}
        </g>
      ))}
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
  monitors,
  absent,
  schedule,
  tube,
  residue,
  hearing,
  airport,
  overlap,
  suitcase,
  waiting,
  coins,
  ruleboard,
  ...screamArtworks,
  ...inkArtworks,
  timethief,
  rewindtape,
  twolines,
  sightcone,
  searchgrid,
  isobox,
  laserescape,
  nemesis,
  transition,
  levers,
  verdict,
  intercept,
  keypoints,
  capsule,
  jitter,
  posematch,
  between,
  rivals,
  echo,
  maze,
  ripples,
  beacon,
  grown,
  swamp,
  thousand,
  tape,
  impact,
  ticks,
  bounce,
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
  monitors: "on-dark bg-[#07090B] text-paper",
  absent: onLilac,
  schedule: "on-dark bg-blue text-paper",
  tube: "on-dark bg-[#0B1512] text-paper",
  residue: "bg-apricot text-ink",
  hearing: "on-dark bg-[#1E2132] text-paper",
  airport: "bg-[#DDF1F0] text-ink",
  overlap: "bg-[#DDF1F0] text-ink",
  suitcase: "bg-apricot text-ink",
  waiting: "on-dark bg-blue text-paper",
  coins: "bg-lime text-ink",
  ruleboard: onInk,
  ...screamGrounds,
  ...inkGrounds,
  timethief: "on-dark bg-[#0B1030] text-paper",
  rewindtape: onLilac,
  twolines: onInk,
  sightcone: "on-dark bg-blue text-paper",
  searchgrid: "bg-apricot text-ink",
  isobox: "bg-lime text-ink",
  laserescape: "on-dark bg-[#0A1020] text-paper",
  nemesis: "on-dark bg-[#0B0F1E] text-paper",
  transition: onLilac,
  levers: onInk,
  verdict: "bg-apricot text-ink",
  intercept: "on-dark bg-blue text-paper",
  keypoints: onLilac,
  capsule: "on-dark bg-[#0A1020] text-paper",
  jitter: onLilac,
  posematch: "on-dark bg-blue text-paper",
  between: onInk,
  rivals: "on-dark bg-[#0B0F1E] text-paper",
  echo: "on-dark bg-[#101326] text-paper",
  maze: "on-dark bg-[#080B14] text-paper",
  ripples: onInk,
  beacon: "on-dark bg-blue text-paper",
  grown: "bg-lime text-ink",
  swamp: "bg-apricot text-ink",
  thousand: onLilac,
  tape: "bg-apricot text-ink",
  impact: "on-dark bg-blue text-paper",
  ticks: "bg-lime text-ink",
  bounce: onLilac,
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
