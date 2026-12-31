import { Bars, Figure, Steps } from "../face-match/figures";

const INK = "#151723";
const BLUE = "#2946E8";
const text = (x: number, y: number, s: string, size = 13, anchor: "start" | "middle" | "end" = "middle", weight = 400) => <text key={`${x},${y},${s}`} x={x} y={y} fontSize={size} textAnchor={anchor} fontWeight={weight} fill={INK}>{s}</text>;

export function ScannerFigure() {
  return (
    <Figure title="가방 하나가 스캐너의 색이 되기까지" caption="앞의 네 단계는 색이 아니라 숫자를 다룹니다. 색은 마지막에 한 번만 만듭니다.">
      <Steps
        steps={[
          { name: "비운 도화지", body: "소수를 담는 화면 밖의 판을 0으로 지운다", data: "RGBA16F, 모두 0" },
          { name: "뒷면 더하기", body: "모형의 뒷면까지 거리를 재질 값에 곱해 더한다", data: "+ k · 뒤 깊이" },
          { name: "앞면 빼기", body: "앞면까지 거리는 뺀다. 남는 것이 두께", data: "− k · 앞 깊이" },
          { name: "모두 겹치기", body: "가방과 물건 전부를 같은 판에 순서 없이", data: "ONE + ONE" },
          { name: "빛으로 바꾸기", body: "쌓인 양이 클수록 어두워지는 식에 넣는다", data: "exp(−1.18 · A)" },
          { name: "화면의 성질", body: "장비 단계에 따라 잡음을 넣거나 윤곽을 세운다", data: "점마다 한 번" },
        ]}
      />
    </Figure>
  );
}

export function ThicknessFigure() {
  return (
    <Figure title="뒤를 더하고 앞을 빼면 두께가 남는다" caption="가운데가 빈 도넛도 앞뒤가 두 번씩 나올 뿐 같은 식으로 풀립니다.">
      <svg viewBox="0 0 360 150" role="img" aria-label="빛이 물체 둘을 지나며 앞면에서 빼고 뒷면에서 더하는 그림" className="block w-full">
        <path d="M14 75H350" stroke={BLUE} strokeWidth="2.5" />
        <path d="M340 69l10 6-10 6" fill="none" stroke={BLUE} strokeWidth="2.5" />
        <ellipse cx="116" cy="75" rx="42" ry="44" fill="#F2B98C" fillOpacity="0.7" stroke={INK} />
        <rect x="206" y="42" width="66" height="66" rx="8" fill="#A9CDF5" fillOpacity="0.8" stroke={INK} />
        {[[74, "− 2"], [158, "+ 6"], [206, "− 9"], [272, "+ 13"]].map(([x, s]) => <g key={x}><circle cx={x} cy="75" r="4.5" fill={INK} />{text(+x, 24, String(s), 14, "middle", 700)}<path d={`M${x} 30V68`} stroke={INK} strokeDasharray="2 4" /></g>)}
        {text(116, 138, "두께 4")}
        {text(239, 138, "두께 4")}
      </svg>
    </Figure>
  );
}

export function OneDFigure() {
  return (
    <Figure title="짐 200개를 담는 데 든 가방, 하한보다 몇 % 더 썼나" caption="1~100 사이의 짐 200개를 100까지 담는 가방에 넣기를 400번. 하한은 모든 짐의 합을 100으로 나눠 올린 값이라, 진짜 최적은 이보다 많을 수 있습니다.">
      <Bars max={35} unit="%" rows={[{ label: "Next Fit", value: 32.2 }, { label: "First Fit", value: 8.2 }, { label: "Best Fit", value: 6.8 }, { label: "First Fit Decreasing", value: 3.2, strong: true }, { label: "Best Fit Decreasing", value: 3.2, strong: true }]} />
    </Figure>
  );
}

export function FreeFigure() {
  const bag = (x: number, body: React.ReactNode, name: string) => (
    <g transform={`translate(${x} 8)`}>
      <rect width="150" height="104" rx="4" fill="#fff" stroke={INK} strokeWidth="2" />
      <rect x="2" y="2" width="70" height="52" rx="3" fill="#F2B98C" stroke={INK} />
      {text(37, 33, "물건")}
      {body}
      {text(75, 126, name, 13, "middle", 700)}
    </g>
  );
  return (
    <Figure title="물건 하나를 놓은 뒤, 남은 자리를 기억하는 두 방식" caption="기요틴의 두 조각은 겹치지 않습니다. MaxRects의 두 네모는 오른쪽 아래에서 겹치고, 그 덕에 어느 쪽으로 긴 물건이든 자리를 찾습니다.">
      <svg viewBox="0 0 340 140" role="img" aria-label="기요틴은 남은 자리를 둘로 자르고 MaxRects는 겹치는 가장 큰 네모 둘로 기억한다" className="block w-full">
        {bag(6, <><rect x="76" y="4" width="70" height="96" fill="#A9CDF5" stroke={BLUE} strokeWidth="1.5" /><rect x="4" y="58" width="68" height="42" fill="#D7F264" stroke={INK} strokeWidth="1.5" /></>, "기요틴")}
        {bag(182, <><rect x="76" y="4" width="70" height="96" fill={BLUE} fillOpacity="0.28" stroke={BLUE} strokeWidth="1.5" /><rect x="4" y="58" width="142" height="42" fill="#9FC010" fillOpacity="0.4" stroke={INK} strokeWidth="1.5" strokeDasharray="5 3" /></>, "MaxRects")}
      </svg>
    </Figure>
  );
}

export function FlatFigure() {
  const rows = [["60%", 99.7, 100, 100], ["70%", 89.7, 99.6, 99.9], ["80%", 36.6, 89.7, 98.3], ["90%", 5.3, 31, 57]] as const;
  return (
    <Figure title="물건을 하나도 남기지 않고 다 넣은 비율" caption="13×9칸 가방에 게임의 물건을 뽑아 넣기를 밀도마다 2,000번. 밀도는 물건 넓이의 합을 가방의 넓이로 나눈 값입니다. 세 방법은 같은 물건을 받았습니다.">
      <div className="grid gap-6 sm:grid-cols-2">
        {rows.map(([d, a, b, c]) => <div key={d}><p className="mb-1 text-[15px] font-bold">밀도 {d}</p><Bars max={100} unit="%" rows={[{ label: "선반", value: a }, { label: "기요틴", value: b }, { label: "MaxRects", value: c, strong: true }]} /></div>)}
      </div>
    </Figure>
  );
}

export function StatesFigure() {
  return (
    <Figure title="줄의 상태와 그 사이를 오가는 화살표" caption="동그라미의 수는 검사받는 사람까지 모두 센 사람 수입니다. 오래 지나면 이웃한 두 상태 사이를 오가는 횟수가 같아집니다.">
      <svg viewBox="0 0 360 116" role="img" aria-label="사람 수 0, 1, 2, 3 사이를 도착률과 처리율로 오가는 상태 그림" className="block w-full">
        {[0, 1, 2, 3].map((n) => {
          const x = 40 + n * 86;
          return (
            <g key={n}>
              <circle cx={x} cy="58" r="21" fill={n ? "#fff" : "#D7F264"} stroke={INK} strokeWidth="2" />
              {text(x, 63, String(n), 16, "middle", 700)}
              {n < 3 && <><path d={`M${x + 18} 42Q${x + 43} 20 ${x + 66} 41`} fill="none" stroke={BLUE} strokeWidth="2" /><path d={`M${x + 59} 32l8 9-12 1`} fill="none" stroke={BLUE} strokeWidth="2" /><path d={`M${x + 68} 74Q${x + 43} 96 ${x + 20} 75`} fill="none" stroke="#D9622B" strokeWidth="2" /><path d={`M${x + 31} 75l-12-1 7 10`} fill="none" stroke="#D9622B" strokeWidth="2" />{text(x + 43, 20, "λ 도착", 12)}{text(x + 43, 107, "μ 끝남", 12)}</>}
            </g>
          );
        })}
        {text(335, 62, "…", 18)}
      </svg>
    </Figure>
  );
}

export function LanesFigure() {
  return (
    <Figure title="1분에 5명, 한 사람에 30초일 때 평균 기다림" caption="6번의 시뮬레이션(번마다 12만 명)의 평균입니다. 줄 따로 서기는 손님이 줄을 무작위로 고른 값이라, 짧은 줄을 고르는 실제보다 나쁩니다.">
      <div className="grid gap-6 sm:grid-cols-2">
        <div><p className="mb-1 text-[15px] font-bold">한 줄로 서기</p><Bars max={152} unit="초" rows={[{ label: "검색대 3개", value: 43.1, strong: true }, { label: "4개", value: 6.5, strong: true }, { label: "5개", value: 1.6, strong: true }, { label: "6개", value: 0.4, strong: true }]} /></div>
        <div><p className="mb-1 text-[15px] font-bold">줄 따로 서기</p><Bars max={152} unit="초" rows={[{ label: "검색대 3개", value: 152 }, { label: "4개", value: 50.4 }, { label: "5개", value: 30.4 }, { label: "6개", value: 21.7 }]} /></div>
      </div>
    </Figure>
  );
}

export function FlowFigure() {
  return (
    <Figure title="공항의 돈이 흐르는 길" caption="위의 셋이 돈을 만들고 아래의 셋이 돈을 없앱니다. 게임 안에서 승객이나 가게가 그 돈을 되받지는 않습니다.">
      <div className="grid gap-px overflow-hidden rounded-cover bg-ink/25 text-[15px] leading-snug sm:grid-cols-3">
        {[["기본급과 수당", "일한 만큼"], ["보너스와 팁", "잘한 만큼"], ["승진 축하금", "가끔 크게"]].map(([a, b]) => <p key={a} className="bg-lilac p-3"><b>＋ {a}</b><br />{b}</p>)}
        <p className="bg-blue p-3 text-center font-bold text-white sm:col-span-3">지갑</p>
        {[["장비와 시설", "바라서 쓰는 돈"], ["유지비와 월급", "날마다 나가는 돈"], ["오판과 민원", "못한 만큼"]].map(([a, b]) => <p key={a} className="bg-paper p-3"><b>－ {a}</b><br />{b}</p>)}
      </div>
    </Figure>
  );
}

export function DailyFigure() {
  return (
    <Figure title="익숙한 요원이 하루에 받은 돈" caption="가상 요원 열둘의 평균입니다. 사람의 기록이 아닙니다. 괄호는 그날의 장비 유지비입니다.">
      <Bars max={427.4} unit="만 원" rows={[{ label: "1일", value: 13.8, note: "(0원)" }, { label: "5일", value: 36, note: "(1만 9천 원)" }, { label: "12일", value: 81.3, note: "(9만 9천 원)" }, { label: "16일", value: 121.3, note: "(18만 6천 원)" }, { label: "20일", value: 205.7, note: "(31만 3천 원)" }, { label: "24일", value: 427.4, note: "(35만 3천 원)", strong: true }]} />
    </Figure>
  );
}

export function JudgeFigure() {
  return (
    <Figure title="가방 하나를 판정하는 길" caption="물건마다 이긴 규칙이 하나씩 정해진 다음에야 가방 전체의 처분을 정합니다.">
      <Steps
        steps={[
          { name: "모두 꺼내기", body: "상자 속까지 풀어 물건의 목록을 만든다", data: "deep(things)" },
          { name: "걸리는 규칙", body: "물건마다 조건을 모두 만족하는 규칙을 찾는다", data: "fits && when" },
          { name: "하나만 남기기", body: "그 가운데 점수가 가장 높은 하나를 따른다", data: "max(priority)" },
          { name: "예외 빼기", body: "이긴 규칙이 ‘통과’면 그 물건은 문제없다", data: "allow → 제외" },
          { name: "가방의 처분", body: "남은 것 가운데 가장 센 처분을 고른다", data: "특별 > 거절 > 통과" },
          { name: "까닭 남기기", body: "어느 물건이 어느 규칙에 걸렸는지 돌려준다", data: "causes[]" },
        ]}
      />
    </Figure>
  );
}
