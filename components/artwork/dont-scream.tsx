/** DON'T SCREAM과 이어지는 글의 표지. 2:1로 잘려도 보이도록 중요한 것은 가운데 띠에 둔다. */
const ears = (n: number, long: number, wide: number, fill: string, line: string, turn = 0, width = 3) =>
  Array.from({ length: n }, (_, i) => (
    <g key={i} transform={`rotate(${turn + (i * 360) / n})`} strokeLinecap="round">
      <path d={`M0 -6C${wide} ${-long * 0.35} ${wide} ${-long * 0.95} 0 ${-long}C${-wide} ${-long * 0.95} ${-wide} ${-long * 0.35} 0 -6Z`} fill={fill} stroke={line} strokeWidth={width} />
      <path d={`M2 ${-long * 0.2}C${wide * 0.6} ${-long * 0.45} ${wide * 0.4} ${-long * 0.82} -3 ${-long * 0.84}`} fill="none" stroke={line} strokeWidth={width * 0.7} />
    </g>
  ));

/** 파형과 그 힘의 높이를 가로지르는 줄. */
function soundlevel() {
  const wave = Array.from({ length: 73 }, (_, i) => {
    const x = 20 + i * 5;
    const a = 18 + 62 * Math.exp(-(((i - 40) / 15) ** 2));
    return `${i ? "L" : "M"}${x} ${(150 + Math.sin(i * 0.95) * a).toFixed(1)}`;
  }).join("");
  return (
    <>
      <rect width="400" height="300" fill="#F1BE62" />
      <rect y="106" width="400" height="88" fill="#17201F" fillOpacity="0.12" />
      <path d={wave} fill="none" stroke="#17201F" strokeWidth="8" strokeLinejoin="round" strokeLinecap="round" />
      <path d="M0 106H400M0 194H400" stroke="#A92929" strokeWidth="6" strokeDasharray="14 9" />
      <circle cx="236" cy="72" r="13" fill="#FFF9EA" stroke="#17201F" strokeWidth="7" />
    </>
  );
}
/** 돌아가는 원 셋이 그리는 파형. */
function fourier() {
  const wave = Array.from({ length: 48 }, (_, i) => {
    const t = i * 0.2;
    return `${i ? "L" : "M"}${190 + i * 4.6} ${(150 - 52 * Math.sin(t + 0.9) - 26 * Math.sin(2 * t + 2.2) - 15 * Math.sin(3 * t + 0.4)).toFixed(1)}`;
  }).join("");
  return (
    <>
      <rect width="400" height="300" fill="#DDEBE4" />
      <g fill="none" stroke="#1F3B36" strokeWidth="6">
        <circle cx="96" cy="158" r="66" fill="#fff" />
        <circle cx="137" cy="107" r="32" fill="#9FD0BE" />
        <circle cx="155" cy="82" r="17" fill="#F1BE62" />
      </g>
      <path d="M96 158L137 107L155 82L166 95" fill="none" stroke="#A92929" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M166 95H190" stroke="#A92929" strokeWidth="4" strokeDasharray="6 5" />
      <path d={wave} fill="none" stroke="#1F3B36" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />
    </>
  );
}
/** 문턱 위로 솟은 소리만 남긴다. */
function noisegate() {
  const tall = [16, 24, 14, 22, 18, 26, 96, 132, 118, 88, 24, 16, 22, 60, 104, 76, 20, 14, 24, 18];
  return (
    <>
      <rect width="400" height="300" fill="#263A44" />
      {tall.map((h, i) => <rect key={i} x={13 + i * 19} y={222 - h} width="13" height={h} rx="4" fill={h > 40 ? "#F3E8CC" : "#5C7885"} />)}
      <path d="M0 182H400" stroke="#F1BE62" strokeWidth="7" />
      <path d="M0 222H400" stroke="#5C7885" strokeWidth="5" />
    </>
  );
}
/** 벽을 돌아 문으로 새어 나가는 소리와 그것을 따라오는 귀. */
function hearingpath() {
  return (
    <>
      <rect width="400" height="300" fill="#C9D6CB" />
      <path d="M150 0V118M150 178V300M270 0V60M270 122V300" stroke="#243230" strokeWidth="16" />
      {[26, 50, 74].map((r) => <circle key={r} cx="66" cy="102" r={r} fill="none" stroke="#A92929" strokeWidth="6" strokeOpacity={1.1 - r / 90} />)}
      <circle cx="66" cy="102" r="12" fill="#A92929" />
      <path d="M66 102L150 148L270 91L330 178" fill="none" stroke="#A92929" strokeWidth="8" strokeDasharray="3 15" strokeLinecap="round" />
      <g transform="translate(334 186)">
        {ears(7, 46, 17, "#7C3A32", "#F1D9C9", 0, 3)}
        {ears(6, 28, 11, "#B4604E", "#F1D9C9", 20, 2.5)}
        <circle r="6" fill="#0C0303" />
      </g>
    </>
  );
}
/** 머리를 가운데 두고 도는 소리. 가까운 귀에 먼저 닿는다. */
function earspace() {
  return (
    <>
      <rect width="400" height="300" fill="#191A2B" />
      {[60, 96, 132].map((r) => <ellipse key={r} cx="178" cy="156" rx={r * 1.35} ry={r * 0.8} fill="none" stroke="#7F86C9" strokeWidth="4" strokeOpacity={1 - r / 170} strokeDasharray="2 11" strokeLinecap="round" />)}
      <path d="M322 92L226 146" stroke="#F1BE62" strokeWidth="8" strokeLinecap="round" />
      <path d="M322 92Q206 62 132 146" fill="none" stroke="#F1BE62" strokeOpacity="0.5" strokeWidth="6" strokeLinecap="round" strokeDasharray="12 11" />
      <ellipse cx="178" cy="156" rx="42" ry="50" fill="#E8E2F6" />
      <path d="M166 108L178 90L190 108z" fill="#E8E2F6" />
      <g fill="#A79BD6">
        <ellipse cx="134" cy="158" rx="9" ry="16" />
        <ellipse cx="222" cy="158" rx="9" ry="16" />
      </g>
      <circle cx="322" cy="92" r="21" fill="#D8584C" />
      <path d="M350 70q15 22 0 44M364 60q22 32 0 64" fill="none" stroke="#D8584C" strokeWidth="6" strokeLinecap="round" />
    </>
  );
}
export const screamArtworks = { soundlevel, fourier, noisegate, hearingpath, earspace };
export const screamGrounds = {
  dontscream: "on-dark bg-[#1E120F] text-paper",
  soundlevel: "bg-[#F1BE62] text-ink",
  fourier: "bg-[#DDEBE4] text-ink",
  noisegate: "on-dark bg-[#263A44] text-paper",
  hearingpath: "bg-[#C9D6CB] text-ink",
  earspace: "on-dark bg-[#191A2B] text-paper",
};
