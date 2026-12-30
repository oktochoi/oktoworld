/** 시간에 따른 움직임 비율과 기준선. 아래 띠에 정답과 판정을 나란히 놓는다. */
export function SeriesChart({
  values,
  threshold,
  guesses,
  truth,
  split,
  top = 0.12,
  label,
}: {
  values: readonly number[];
  threshold: number;
  guesses: readonly boolean[];
  /** 실제로 움직인 구간을 알 때만 넣는다. */
  truth?: readonly boolean[];
  /** 기준을 재는 구간이 끝나는 자리. */
  split: number;
  top?: number;
  label: string;
}) {
  const x = (i: number) => (i / values.length) * 600;
  const y = (value: number) => 150 - (Math.min(top, value) / top) * 140;
  const blocks = (flags: readonly boolean[]) => {
    const runs: [number, number][] = [];
    flags.forEach((on, i) => {
      if (!on) return;
      const last = runs.at(-1);
      if (last && last[1] === i) last[1] = i + 1;
      else runs.push([i, i + 1]);
    });
    return runs;
  };
  return (
    <div className="mt-4 rounded-control bg-paper p-3">
      <svg viewBox={`0 0 600 ${truth ? 184 : 168}`} preserveAspectRatio="none" role="img" aria-label={label} className="block h-44 w-full">
        <rect width={x(split)} height="150" fill="#151723" opacity="0.07" />
        <path d="M0 150H600" stroke="#151723" strokeWidth="1" vectorEffect="non-scaling-stroke" />
        <path
          d={values.map((value, i) => `${i ? "L" : "M"}${x(i + 0.5).toFixed(1)} ${y(value).toFixed(1)}`).join("")}
          fill="none"
          stroke="#2946E8"
          strokeWidth="2"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
        <path d={`M0 ${y(threshold)}H600`} stroke="#151723" strokeWidth="2" strokeDasharray="6 5" vectorEffect="non-scaling-stroke" />
        {truth &&
          blocks(truth).map(([from, to]) => (
            <rect key={from} x={x(from)} y="156" width={x(to) - x(from)} height="10" fill="#151723" opacity="0.5" />
          ))}
        {blocks(guesses).map(([from, to]) => (
          <rect key={from} x={x(from)} y={truth ? 171 : 156} width={x(to) - x(from)} height="10" fill="#D9622B" />
        ))}
      </svg>
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[14px] leading-snug">
        <Key mark="h-0.5 bg-blue">움직임 비율(세로 끝 {top * 100}%)</Key>
        <Key mark="h-0 border-t-2 border-dashed border-ink">기준 {(threshold * 100).toFixed(1)}%</Key>
        <Key mark="h-3 bg-ink/10">기준을 재는 동안</Key>
        {truth && <Key mark="h-2.5 bg-ink/50">실제로 움직임</Key>}
        <Key mark="h-2.5 bg-[#D9622B]">움직였다고 판정</Key>
      </ul>
    </div>
  );
}

function Key({ mark, children }: { mark: string; children: React.ReactNode }) {
  return (
    <li className="flex items-center gap-1.5">
      <span aria-hidden="true" className={`w-4 shrink-0 ${mark}`} />
      {children}
    </li>
  );
}
