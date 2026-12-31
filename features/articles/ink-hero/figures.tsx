import { resample, simplify, smooth, type P } from "@/engines/ink/geometry";
import { DREAMS, LEVELS } from "@/engines/ink/levels";
import { THICK } from "@/engines/ink/materials";
import data from "@/scripts/ink-lab/results/experiments.json";
import { BLUE, INK, ORANGE } from "../gravity/plot";
import { hand } from "./hand";
import { CORAL, GREEN, Line, px, py, RED, U } from "./parts";

function Frame({ caption, children }: { caption: string; children: React.ReactNode }) {
  return (
    <figure className="my-8">
      <div className="rounded-control bg-paper p-3 sm:p-4">{children}</div>
      <figcaption className="mt-2 text-[15px] leading-normal text-muted-foreground">{caption}</figcaption>
    </figure>
  );
}
/** 같은 선의 네 단계. 게임의 함수를 그대로 불러 그린다. */
export function StagesFigure() {
  const raw = hand(90, 0.03).map(([x, y]): P => [x, y - 2.9]);
  const even = resample(raw, 0.22);
  const line = simplify(smooth(even), 0.05);
  const rows: [string, React.ReactNode][] = [
    [`손의 점 ${raw.length}개. 빠르게 지난 곳은 성기고 조금씩 떨린다`, raw.map((p, i) => <circle key={i} cx={px(p[0])} cy={py(p[1], 4)} r="3.5" fill={BLUE} />)],
    [`같은 간격으로 다시 찍은 점 ${even.length}개`, even.map((p, i) => <circle key={i} cx={px(p[0])} cy={py(p[1], 4)} r="3.5" fill={BLUE} />)],
    [`모양에 필요한 점 ${line.length}개`, <><Line points={line} h={4} color={BLUE} width={3} />{line.map((p, i) => <circle key={i} cx={px(p[0])} cy={py(p[1], 4)} r="5" fill={CORAL} stroke={INK} strokeWidth="1.5" />)}</>],
    [`네모 ${line.length - 1}개와 원 ${line.length}개로 된 물체`, <>{line.slice(1).map((b, i) => { const a = line[i]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return <rect key={i} x={px(a[0])} y={py(a[1], 4) - THICK * U} width={l * U} height={THICK * 2 * U} fill={i % 2 ? "#A9C4FF" : "#FFCFA8"} stroke={INK} strokeWidth="1.3" transform={`rotate(${Math.round((-Math.atan2(b[1] - a[1], b[0] - a[0]) * 1800) / Math.PI) / 10} ${px(a[0])} ${py(a[1], 4)})`} />; })}{line.map((p, i) => <circle key={i} cx={px(p[0])} cy={py(p[1], 4)} r={THICK * U} fill="none" stroke={INK} strokeWidth="1.3" />)}</>],
  ];
  return (
    <Frame caption="점과 두께를 알아보기 쉽게 게임보다 성기고 굵게 그렸습니다. 게임의 점 간격은 7cm, 허용값은 2cm, 선의 두께는 18cm입니다.">
      <div className="grid gap-3 sm:grid-cols-2">
        {rows.map(([name, art], i) => (
          <div key={i}>
            <svg viewBox={`0 0 ${10 * U} ${4 * U}`} aria-hidden="true" className="block w-full rounded-control bg-white">{art}</svg>
            <p className="mt-1 text-[15px] font-semibold">{i + 1}. {name}</p>
          </div>
        ))}
      </div>
    </Frame>
  );
}
/** 막대가 여러 개인 가로 도표. */
function Bars({ rows, most, unit }: { rows: { name: string; value: number; color?: string; note?: string }[]; most: number; unit: string }) {
  return (
    <dl className="grid gap-1.5 text-[15px]">
      {rows.map((r) => (
        <div key={r.name} className="grid grid-cols-[7.5rem_1fr_auto] items-center gap-2 sm:grid-cols-[10rem_1fr_auto]">
          <dt className="font-semibold">{r.name}</dt>
          <dd className="h-4 rounded-[5px] bg-ink/10"><span className="block h-full rounded-[5px]" style={{ width: `${Math.max(0.6, (r.value / most) * 100)}%`, background: r.color ?? BLUE }} /></dd>
          <dd className="min-w-14 text-right font-bold tabular-nums">{r.note ?? `${r.value}${unit}`}</dd>
        </div>
      ))}
    </dl>
  );
}
export function OverlapFigure() {
  return (
    <Frame caption="같은 11m짜리 곡선을 다른 간격으로 찍고 잰 무게입니다. 밀도는 1kg/m²입니다. 도형마다 넓이를 더하면 점을 촘촘히 찍을수록 같은 그림이 무거워집니다.">
      <Bars unit="kg" most={8} rows={data.overlap.flatMap((o) => [{ name: `토막 ${o.pieces}개`, value: o.naive, color: ORANGE, note: `${o.naive.toFixed(2)}kg` }])} />
      <div className="mt-2 border-t border-ink/15 pt-2"><Bars unit="kg" most={8} rows={[{ name: "길이로 셈하면", value: data.overlap[3].exact, note: `${data.overlap[0].exact.toFixed(2)}~${data.overlap[3].exact.toFixed(2)}kg` }]} /></div>
    </Frame>
  );
}
const log = (v: number) => Math.log10(v);
/** 허용값과 남은 점의 수. 두 축 모두 로그다. */
export function EpsilonFigure() {
  const [w, h] = [400, 230];
  const X = (e: number) => 46 + ((log(e) + 3) / 2.7) * (w - 60);
  const Y = (n: number) => h - 34 - ((log(n) - 0.6) / 3.4) * (h - 50);
  const line = (list: { e: number; points: number }[]) => list.map((p) => `${X(p.e).toFixed(1)},${Y(p.points).toFixed(1)}`).join(" ");
  return (
    <Frame caption="떨림이 ±4mm인 선 10,000점과 떨림이 없는 같은 선입니다. 두 축 모두 한 칸에 열 배씩 커집니다.">
      <svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label="허용값이 커질수록 남는 점이 줄어드는 그래프. 떨림이 있는 선은 5mm와 1cm 사이에서 2,005개가 40개로 떨어진다" className="block w-full">
        {[10, 100, 1000, 10_000].map((n) => <g key={n}><line x1="46" x2={w - 8} y1={Y(n)} y2={Y(n)} stroke="#D8DBE6" /><text x="40" y={Y(n) + 4} textAnchor="end" fontSize="12" fill={INK}>{n.toLocaleString("ko")}</text></g>)}
        {[[0.001, "1mm"], [0.01, "1cm"], [0.1, "10cm"]].map(([e, t]) => <g key={t}><line x1={X(e as number)} x2={X(e as number)} y1="8" y2={h - 34} stroke="#D8DBE6" /><text x={X(e as number)} y={h - 17} textAnchor="middle" fontSize="12" fill={INK}>{t}</text></g>)}
        <rect x={X(0.004)} y="8" width={X(0.0057) - X(0.004)} height={h - 42} fill={RED} opacity=".14" />
        <polyline points={line(data.clean)} fill="none" stroke={BLUE} strokeWidth="3" strokeDasharray="6 5" />
        <polyline points={line(data.epsilon)} fill="none" stroke={ORANGE} strokeWidth="3" />
        {data.epsilon.map((p) => <circle key={p.e} cx={X(p.e)} cy={Y(p.points)} r="4" fill={ORANGE} />)}
        <text x={X(0.0062)} y={Y(3200)} fontSize="13" fontWeight="700" fill="#A8431A">떨림이 있는 선</text>
        <text x={X(0.0011)} y={Y(22)} fontSize="13" fontWeight="700" fill={BLUE}>떨림이 없는 선</text>
        <text x={w - 8} y={h - 2} textAnchor="end" fontSize="12" fill={INK}>허용값 ε</text>
      </svg>
    </Frame>
  );
}
/** 무게중심의 높이와 넘어지는 각도. */
export function TipFigure() {
  const [w, h] = [400, 226];
  const X = (r: number) => 40 + (r / 4.2) * (w - 54);
  const Y = (d: number) => h - 32 - (d / 90) * (h - 44);
  const curve = Array.from({ length: 80 }, (_, i) => 0.05 + (i / 79) * 4.1);
  return (
    <Frame caption="선은 식, 점은 ㅗ 모양 일곱 개를 물리 엔진에서 기울여 본 값입니다. 가로축은 발 너비의 절반을 무게중심 높이로 나눈 값입니다.">
      <svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label="발이 넓고 무게중심이 낮을수록 더 많이 기울여도 버틴다. 잰 점은 모두 식의 곡선 위에 있다" className="block w-full">
        {[0, 30, 60, 90].map((d) => <g key={d}><line x1="40" x2={w - 8} y1={Y(d)} y2={Y(d)} stroke="#D8DBE6" /><text x="34" y={Y(d) + 4} textAnchor="end" fontSize="12" fill={INK}>{d}°</text></g>)}
        {[1, 2, 3, 4].map((r) => <text key={r} x={X(r)} y={h - 14} textAnchor="middle" fontSize="12" fill={INK}>{r}</text>)}
        <polyline points={curve.map((r) => `${X(r).toFixed(1)},${Y((Math.atan(r) * 180) / Math.PI).toFixed(1)}`).join(" ")} fill="none" stroke={BLUE} strokeWidth="3" />
        {data.tip.map((t, i) => <circle key={i} cx={X(t.half / t.center)} cy={Y(t.measured)} r="5.5" fill={t.base === "steel" ? "#8390A8" : t.top === "steel" ? "#263553" : CORAL} stroke={INK} strokeWidth="1.5" />)}
      </svg>
      <ul className="flex flex-wrap gap-x-4 text-[14px]">
        {[[CORAL, "먹으로만"], ["#8390A8", "발이 강철"], ["#263553", "막대가 강철"]].map(([c, t]) => <li key={t} className="flex items-center gap-1.5"><span aria-hidden="true" className="size-3 rounded-full border-[1.5px] border-ink" style={{ background: c }} />{t}</li>)}
      </ul>
    </Frame>
  );
}
/** 반발계수와 튀어 오른 높이. */
export function BounceFigure() {
  const [w, h] = [400, 226];
  const X = (e: number) => 40 + e * (w - 60);
  const Y = (v: number) => h - 32 - (v / 3.4) * (h - 44);
  return (
    <Frame caption="높이 3m에서 놓은 반지름 0.3m 공의 첫 번째 튐입니다. 선은 e²h, 점은 1/60초 걸음으로 잰 값입니다.">
      <svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label="반발계수가 커질수록 튀는 높이가 제곱으로 늘어난다. 잰 값은 식보다 조금씩 높다" className="block w-full">
        {[0, 1, 2, 3].map((v) => <g key={v}><line x1="40" x2={w - 8} y1={Y(v)} y2={Y(v)} stroke="#D8DBE6" /><text x="34" y={Y(v) + 4} textAnchor="end" fontSize="12" fill={INK}>{v}m</text></g>)}
        {[0, 0.2, 0.4, 0.6, 0.8, 1].map((e) => <text key={e} x={X(e)} y={h - 14} textAnchor="middle" fontSize="12" fill={INK}>{e}</text>)}
        <polyline points={Array.from({ length: 51 }, (_, i) => `${X(i / 50).toFixed(1)},${Y((i / 50) ** 2 * 3).toFixed(1)}`).join(" ")} fill="none" stroke={BLUE} strokeWidth="3" />
        {data.drop.map((d) => <circle key={d.e} cx={X(d.e)} cy={Y(d.first)} r="5.5" fill={CORAL} stroke={INK} strokeWidth="1.5" />)}
      </svg>
    </Frame>
  );
}
/** 아무렇게나 그은 한 획이 층을 푸는 비율. */
export function RandomFigure() {
  const name = (id: string) => [...LEVELS, ...DREAMS].find((l) => l.id === id)!.name;
  return (
    <Frame caption="층마다 무작위로 구부러진 한 획을 200개씩 그어 끝까지 돌렸습니다. 두 획이 있어야 하는 층은 한 획짜리 무작위로는 풀리지 않는 것이 당연합니다.">
      <Bars unit="%" most={50} rows={data.random.map((r) => ({ name: `${r.id} ${name(r.id)}`, value: (r.won / r.n) * 100, note: `${((r.won / r.n) * 100).toFixed(1)}%`, color: r.won ? BLUE : GREEN }))} />
    </Frame>
  );
}
/** 퍼즐 하나가 화면에 나오기까지. */
export function MakeFigure() {
  const steps = [["틀 고르기", "일곱 틀 가운데 하나를 고르고 폭과 높이를 씨앗으로 정한다"], ["그리지 않고 돌리기", "가만히 있어도 이기면 버린다"], ["준비한 풀이 긋기", "그을 수 없는 자리를 지나면 다음 풀이로 넘어간다"], ["끝까지 돌리기", "이긴 풀이가 없으면 다음 틀로 넘어간다"], ["잉크 정하기", "이긴 풀이가 쓴 잉크로 별과 한도를 정한다"]];
  return (
    <Frame caption="끝없는 그림책의 퍼즐이 거치는 다섯 단계입니다.">
      <ol className="grid gap-1.5">
        {steps.map(([a, b], i) => <li key={a} className="flex gap-3 rounded-[12px] bg-white px-3 py-2"><span className="font-black tabular-nums text-blue">{i + 1}</span><span><b>{a}</b><span className="block text-[15px] leading-snug">{b}</span></span></li>)}
      </ol>
    </Frame>
  );
}
