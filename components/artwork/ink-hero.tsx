/** INK HERO와 글 다섯 편의 표지. 공유 이미지에도 쓰므로 색은 값으로 적는다. */
const INK = "#263553";

/** 우산 같은 획 아래의 문덕. */
function inkhero() {
  const roof = "M92 176C96 84 168 52 214 60C278 70 312 116 318 180";
  return (
    <>
      <rect width="400" height="300" fill="#A9DEFF" />
      <path d="M0 214C80 180 150 206 220 196C290 186 340 200 400 184V300H0z" fill="#CDE9A6" />
      <path d="M0 244Q200 226 400 244V300H0z" fill="#A7DB6A" />
      <path d="M0 244Q200 226 400 244" fill="none" stroke={INK} strokeWidth="6" />
      {[[70, 40], [130, 22], [196, 30], [262, 18], [336, 44], [36, 104], [366, 112]].map(([x, y]) => (
        <path key={x} d={`M${x} ${y}C${x - 12} ${y + 20} ${x - 10} ${y + 30} ${x} ${y + 30}C${x + 10} ${y + 30} ${x + 12} ${y + 20} ${x} ${y}z`} fill="#55B9E8" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
      ))}
      <path d={roof} fill="none" stroke={INK} strokeWidth="30" strokeLinecap="round" />
      <path d={roof} fill="none" stroke="#2946E8" strokeWidth="19" strokeLinecap="round" />
      <path d="M104 150C114 98 168 66 212 72" fill="none" stroke="#9DAEFF" strokeWidth="4" strokeLinecap="round" />
      <path d="M178 214C168 244 150 246 134 246M192 220C188 246 178 254 168 256M214 220C218 246 228 254 238 256M228 214C238 244 256 246 272 246" fill="none" stroke="#46191B" strokeWidth="25" strokeLinecap="round" />
      <path d="M178 214C168 244 150 246 134 246M192 220C188 246 178 254 168 256M214 220C218 246 228 254 238 256M228 214C238 244 256 246 272 246" fill="none" stroke="#C4583F" strokeWidth="15" strokeLinecap="round" />
      {[[142, 248], [156, 246], [168, 239], [238, 239], [250, 246], [264, 248]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="2.6" fill="#E89B7B" />)}
      <path d="M168 212C160 192 140 178 142 148C144 116 176 102 204 102C236 103 262 120 262 152C262 178 246 192 238 212C230 228 176 228 168 212z" fill="#C4583F" stroke="#46191B" strokeWidth="6" strokeLinejoin="round" />
      <path d="M153 146C156 128 166 118 180 114" fill="none" stroke="#E89B7B" strokeWidth="6" strokeLinecap="round" />
      {[[234, 126, 9], [248, 144, 6], [216, 114, 5]].map(([x, y, r]) => <ellipse key={x} cx={x} cy={y} rx={r} ry={r * 0.7} fill="#8B3329" fillOpacity="0.6" />)}
      {[181, 225].map((x) => (
        <g key={x}>
          <circle cx={x} cy="176" r="15" fill="#F7EBC4" />
          <rect x={x - 7} y="175" width="17" height="8" rx="3" fill="#1B1522" />
          <path d={`M${x - 15} 172A15 15 0 0 1 ${x + 15} 172z`} fill="#C4583F" stroke="#46191B" strokeWidth="4" strokeLinejoin="round" />
          <circle cx={x} cy="176" r="15" fill="none" stroke="#46191B" strokeWidth="4" />
        </g>
      ))}
      <path d="M166 150L194 156M240 150L212 156" stroke="#46191B" strokeWidth="8" strokeLinecap="round" />
      <path d="M192 206Q203 203 214 206" fill="none" stroke="#46191B" strokeWidth="5" strokeLinecap="round" />
      <g transform="translate(318 180) rotate(38)" stroke={INK} strokeWidth="5" strokeLinejoin="round">
        <path d="M0 0L-13 -34H13z" fill="#F6DDB5" />
        <path d="M-13 -34H13V-112H-13z" fill="#FFCA45" />
        <path d="M-13 -112H13V-130H-13z" fill="#FF8C92" />
      </g>
    </>
  );
}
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
export const inkArtworks = { inkhero, strokebody, fewerdots, masscenter, bouncers, puzzlelab };
export const inkGrounds = {
  inkhero: "bg-[#A9DEFF] text-ink",
  strokebody: "bg-[#FFF1D2] text-ink",
  fewerdots: "on-dark bg-[#2946E8] text-paper",
  masscenter: "bg-[#A7DB6A] text-ink",
  bouncers: "bg-[#FF8C92] text-ink",
  puzzlelab: "on-dark bg-[#263553] text-paper",
};
