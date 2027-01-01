import Image from "next/image";
import type { ArtworkId } from "@/lib/catalog/types";
import { cn } from "@/lib/utils";
import { covers, hasCover, type CoverId } from "./covers";
import { screamArtworks, screamGrounds } from "./dont-scream";
import { inkArtworks, inkGrounds } from "./ink-hero";
import { isobox, rewindtape, searchgrid, sightcone, twolines } from "./time-thief";

/**
 * 콘텐츠 표지. 체험은 장면 사진(covers.ts)이고, 글은 여기에서 그리는 SVG다.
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

const artworks: Record<Exclude<ArtworkId, CoverId>, () => React.ReactNode> = {
  frames,
  dice,
  eye,
  absent,
  schedule,
  tube,
  residue,
  hearing,
  overlap,
  suitcase,
  waiting,
  coins,
  ruleboard,
  ...screamArtworks,
  ...inkArtworks,
  rewindtape,
  twolines,
  sightcone,
  searchgrid,
  isobox,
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
  ripples,
  beacon,
  grown,
  swamp,
  thousand,
  tape,
  impact,
  ticks,
  bounce,
  generations,
  shortcut,
  peaks,
  muscles,
  twoways,
  orbits,
  integrators,
  quadtree,
  planet,
  difference,
  flow,
  threshold,
  loops,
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
  buzzer: "on-dark bg-[#0A120E] text-paper",
  frames: onLilac,
  constellation: "on-dark bg-[#0B1430] text-paper",
  dice: onLilac,
  corridor: "on-dark bg-[#090B13] text-paper",
  eye: onLilac,
  monitors: "on-dark bg-[#0B1512] text-paper",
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
  timethief: "on-dark bg-[#101C40] text-paper",
  rewindtape: onLilac,
  twolines: onInk,
  sightcone: "on-dark bg-blue text-paper",
  searchgrid: "bg-apricot text-ink",
  isobox: "bg-lime text-ink",
  laserescape: "on-dark bg-[#0D1119] text-paper",
  nemesis: "on-dark bg-[#170A14] text-paper",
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
  echo: "on-dark bg-[#0C0E2A] text-paper",
  maze: "on-dark bg-[#14213F] text-paper",
  ripples: onInk,
  beacon: "on-dark bg-blue text-paper",
  grown: "bg-lime text-ink",
  swamp: "bg-apricot text-ink",
  thousand: onLilac,
  tape: "bg-apricot text-ink",
  impact: "on-dark bg-blue text-paper",
  ticks: "bg-lime text-ink",
  bounce: onLilac,
  walker: "on-dark bg-[#1A2A4A] text-paper",
  generations: "bg-lime text-ink",
  shortcut: "bg-apricot text-ink",
  peaks: "on-dark bg-blue text-paper",
  muscles: onLilac,
  twoways: onInk,
  gravity: "on-dark bg-[#050508] text-paper",
  orbits: "on-dark bg-blue text-paper",
  integrators: "bg-apricot text-ink",
  quadtree: "bg-lime text-ink",
  planet: "on-dark bg-[#10142A] text-paper",
  sentinel: "on-dark bg-[#26050F] text-paper",
  difference: "bg-lilac text-ink",
  flow: "on-dark bg-blue text-paper",
  threshold: "bg-apricot text-ink",
  loops: "bg-lime text-ink",
  faces: "on-dark bg-[#0A0D1A] text-paper",
  landmarks: onLilac,
  vectors: onLilac,
  browser: onLilac,
  hue: "bg-lime text-ink",
  wave: onInk,
};

export function Artwork({
  id,
  sizes = "(min-width: 1024px) 280px, (min-width: 768px) 33vw, (min-width: 640px) 50vw, 128px",
  eager = false,
  className,
  ...props
}: {
  id: ArtworkId;
  /** 사진 표지가 화면에서 차지하는 너비. */
  sizes?: string;
  /** 첫 화면에 보이는 큰 표지는 미루지 않고 받는다. */
  eager?: boolean;
} & Omit<React.SVGProps<SVGSVGElement>, "id">) {
  if (hasCover(id)) {
    return (
      <Image
        src={covers[id]}
        alt=""
        sizes={sizes}
        loading={eager ? "eager" : "lazy"}
        fetchPriority={eager ? "high" : undefined}
        className={cn("object-cover", className)}
      />
    );
  }
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 400 300"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      className={className}
      {...props}
    >
      {artworks[id]()}
    </svg>
  );
}
