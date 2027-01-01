/** INK HERO와 글 다섯 편의 표지. 공유 이미지에도 쓰므로 색은 값으로 적는다. */
const INK = "#263553";

/** 꼬불한 선 위에 네모와 원이 이어 붙는다. */
function strokebody() {
  const pts = [[52, 196], [108, 112], [176, 92], [232, 158], [292, 196], [350, 118]];
  return (
    <>
      <rect width="400" height="300" fill="#FFF1D2" />
      {pts.slice(1).map(([x, y], i) => {
        const [a, b] = pts[i];
        const [l, t] = [Math.hypot(x - a, y - b), (Math.atan2(y - b, x - a) * 180) / Math.PI];
        return <rect key={i} x={0} y={-24} width={Math.round(l)} height={48} transform={`translate(${a} ${b}) rotate(${Math.round(t * 10) / 10})`} fill={i % 2 ? "#FFB9A6" : "#A9DEFF"} stroke={INK} strokeWidth="5" />;
      })}
      {pts.map(([x, y], i) => <circle key={i} cx={x} cy={y} r="24" fill="#FFF8E9" fillOpacity="0.85" stroke={INK} strokeWidth="5" />)}
      <path d="M52 196C70 150 90 118 108 112S160 82 176 92S214 142 232 158S270 206 292 196S336 142 350 118" fill="none" stroke="#2946E8" strokeWidth="9" strokeLinecap="round" />
      {pts.map(([x, y], i) => <circle key={i} cx={x} cy={y} r="7" fill={INK} />)}
    </>
  );
}
/** 점이 빽빽한 줄과 몇 개만 남은 줄. */
function fewerdots() {
  const f = (x: number) => Math.round((Math.sin(x / 38) * 34 + Math.sin(x / 13) * 7) * 10) / 10;
  const few = [44, 84, 124, 178, 236, 298, 356];
  return (
    <>
      <rect width="400" height="300" fill="#2946E8" />
      {Array.from({ length: 53 }, (_, i) => 44 + i * 6).map((x) => <circle key={x} cx={x} cy={92 + f(x)} r="4.6" fill="#BFD0FF" />)}
      <path d="M200 138v24M188 152l12 12 12-12" fill="none" stroke="#FFCA45" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
      <path d={`M${few.map((x) => `${x} ${214 + f(x)}`).join("L")}`} fill="none" stroke="#FFF8E9" strokeWidth="7" strokeLinejoin="round" strokeLinecap="round" />
      {few.map((x) => <circle key={x} cx={x} cy={214 + f(x)} r="12" fill="#FFCA45" stroke={INK} strokeWidth="5" />)}
    </>
  );
}
/** 한쪽이 무거운 그림이 받침 위에서 기운다. */
function masscenter() {
  return (
    <>
      <rect width="400" height="300" fill="#A7DB6A" />
      <path d="M0 236H400V300H0z" fill="#7DB548" />
      <path d="M160 236L200 172L240 236z" fill="#FFF8E9" stroke={INK} strokeWidth="6" strokeLinejoin="round" />
      <g transform="rotate(13 200 166)">
        <path d="M64 150C120 170 280 170 336 150" fill="none" stroke={INK} strokeWidth="30" strokeLinecap="round" />
        <path d="M64 150C120 170 280 170 336 150" fill="none" stroke="#FFF8E9" strokeWidth="19" strokeLinecap="round" />
        <circle cx="300" cy="112" r="36" fill="#8390A8" stroke={INK} strokeWidth="6" />
        <circle cx="288" cy="100" r="9" fill="#C6D0E2" />
        <circle cx="86" cy="130" r="17" fill="#FFCA45" stroke={INK} strokeWidth="6" />
      </g>
      <g transform="translate(258 150)">
        <circle r="19" fill="#FFF8E9" />
        <path d="M0 0V-19A19 19 0 0 1 19 0zM0 0V19A19 19 0 0 1 -19 0z" fill="#EF5366" />
        <circle r="19" fill="none" stroke={INK} strokeWidth="5" />
        <path d="M0 26V84" stroke="#EF5366" strokeWidth="6" strokeDasharray="3 13" strokeLinecap="round" />
      </g>
    </>
  );
}
/** 높이 튀는 고무공과 바로 멎는 쇠공. */
function bouncers() {
  return (
    <>
      <rect width="400" height="300" fill="#FF8C92" />
      <path d="M0 246H400V300H0z" fill={INK} />
      <path d="M34 60C54 130 62 180 66 214C78 70 126 62 142 214C152 122 190 118 202 214" fill="none" stroke="#FFF8E9" strokeWidth="6" strokeDasharray="2 14" strokeLinecap="round" />
      <circle cx="104" cy="98" r="30" fill="#2946E8" stroke={INK} strokeWidth="6" />
      <path d="M80 88Q104 112 128 88" fill="none" stroke="#93A5FF" strokeWidth="6" strokeLinecap="round" />
      <path d="M306 40V170" stroke="#FFF8E9" strokeWidth="6" strokeDasharray="2 14" strokeLinecap="round" />
      <circle cx="306" cy="212" r="34" fill="#9AA6BC" stroke={INK} strokeWidth="6" />
      <path d="M288 200Q292 188 304 186" fill="none" stroke="#E6ECF6" strokeWidth="7" strokeLinecap="round" />
      <path d="M254 238l-14-12M358 238l14-12" stroke="#FFCA45" strokeWidth="7" strokeLinecap="round" />
    </>
  );
}
/** 같은 자리에 겹쳐 그린 여러 획. 하나만 X다. */
function puzzlelab() {
  return (
    <>
      <rect width="400" height="300" fill={INK} />
      {[0, 1, 2, 3, 4, 5].map((i) => {
        const [x, y] = [30 + (i % 3) * 118, 34 + Math.floor(i / 3) * 120];
        const bad = i === 4;
        const d = `M${x + 20} ${y + 78}Q${x + 24 + i * 3} ${y + 14 + i * 2} ${x + 54} ${y + 24 + (i % 2) * 7}T${x + 84} ${y + 78 - (bad ? 24 : 0)}`;
        return (
          <g key={i}>
            <rect x={x} y={y} width="104" height="106" rx="14" fill={bad ? "#FFB9BF" : "#FFF8E9"} />
            <path d={`M${x + 10} ${y + 86}h84`} stroke="#A7DB6A" strokeWidth="9" strokeLinecap="round" />
            <circle cx={x + 52} cy={y + 68} r="11" fill="#C4583F" />
            <path d={d} fill="none" stroke="#2946E8" strokeWidth="8" strokeLinecap="round" />
            <circle cx={x + 90} cy={y + 14} r="15" fill={bad ? "#EF5366" : "#A7DB6A"} stroke={INK} strokeWidth="5" />
            <path d={bad ? `M${x + 85} ${y + 9}l10 10m0-10l-10 10` : `M${x + 84} ${y + 14}l4 5 8-9`} fill="none" stroke={INK} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        );
      })}
    </>
  );
}
export const inkArtworks = { strokebody, fewerdots, masscenter, bouncers, puzzlelab };
export const inkGrounds = {
  inkhero: "on-dark bg-[#12294A] text-paper",
  strokebody: "bg-[#FFF1D2] text-ink",
  fewerdots: "on-dark bg-[#2946E8] text-paper",
  masscenter: "bg-[#A7DB6A] text-ink",
  bouncers: "bg-[#FF8C92] text-ink",
  puzzlelab: "on-dark bg-[#263553] text-paper",
};
