import { braid, generate } from "@/engines/maze/generate";
import { GENERATORS, NORTH, WEST, carve, createMaze, type GeneratorId, type Maze } from "@/engines/maze/maze";
import { createSearch, mazeGraph, solve } from "@/engines/maze/search";
import { DOOR_A, KEY_A, worldGraph } from "@/engines/maze/world";
import { createRandom } from "@/engines/random";
import { Figure } from "@/features/articles/face-match/figures";
import { BREAKEVEN, DETOUR_LOOPS, DETOUR_TREE, VISITED_LOOPS75, VISITED_TERRAIN, VISITED_TREE } from "./data";

/** 벽을 한 줄의 path로. 한 칸이 10이다. */
function walls(maze: Maze) {
  let d = `M0 0H${maze.width * 10}V${maze.height * 10}H0z`;
  for (let cell = 0; cell < maze.open.length; cell++) {
    const x = (cell % maze.width) * 10;
    const y = Math.floor(cell / maze.width) * 10;
    if (y && !(maze.open[cell] & NORTH)) d += `M${x} ${y}h10`;
    if (x && !(maze.open[cell] & WEST)) d += `M${x} ${y}v10`;
  }
  return d;
}
const center = (maze: Maze, cell: number) => `${(cell % maze.width) * 10 + 5} ${Math.floor(cell / maze.width) * 10 + 5}`;
const line = (maze: Maze, path: number[]) => `M${path.map((cell) => center(maze, cell)).join("L")}`;

function MazeSvg({ maze, label, path, shade }: { maze: Maze; label: string; path?: number[]; shade?: (cell: number) => number }) {
  return (
    <svg viewBox={`-1.5 -1.5 ${maze.width * 10 + 3} ${maze.height * 10 + 3}`} role="img" aria-label={label} className="block w-full">
      <rect width={maze.width * 10} height={maze.height * 10} fill="#fff" />
      {shade &&
        Array.from(maze.open, (_, cell) => {
          const k = shade(cell);
          return k >= 0 ? <rect key={cell} x={(cell % maze.width) * 10} y={Math.floor(cell / maze.width) * 10} width="10.2" height="10.2" fill="#2946E8" fillOpacity={(0.75 - 0.62 * k).toFixed(2)} /> : null;
        })}
      <path d={walls(maze)} fill="none" stroke="#151723" strokeWidth="1.6" strokeLinecap="round" />
      {path && (
        <>
          <path d={line(maze, path)} fill="none" stroke="#fff" strokeWidth="4.4" strokeLinejoin="round" strokeLinecap="round" />
          <path d={line(maze, path)} fill="none" stroke="#D9622B" strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" />
        </>
      )}
      {[maze.start, maze.goal].map((cell, i) => {
        const [cx, cy] = center(maze, cell).split(" ");
        return <circle key={cell} cx={cx} cy={cy} r="3" fill={i ? "#FFB46B" : "#D9FF72"} stroke="#151723" strokeWidth="1" />;
      })}
    </svg>
  );
}

/** 같은 미로를 BFS와 DFS로 훑은 순서. 이 글을 그릴 때 엔진으로 실제로 푼다. */
export function OrderFigure() {
  const random = createRandom(42);
  const maze = generate("kruskal", 15, 11, random);
  braid(maze, 0.6, random);
  const results = (["bfs", "dfs"] as const).map((id) => {
    const search = createSearch(id, mazeGraph(maze), maze.start);
    const order = new Int32Array(maze.open.length).fill(-1);
    let n = 0;
    while (!search.done) {
      search.step();
      if (order[search.current] < 0) order[search.current] = n++;
    }
    return { id, order, n, path: search.path };
  });
  return (
    <Figure title="같은 미로, 다른 순서" caption="진할수록 먼저 본 칸이고 하얀 칸은 보지 않은 곳입니다. 주황 선이 찾은 길입니다.">
      <div className="grid gap-5 sm:grid-cols-2">
        {results.map(({ id, order, n, path }) => (
          <div key={id}>
            <p className="mb-2 font-semibold">
              {id.toUpperCase()}: {n}칸을 보고 {path.length - 1}칸짜리 길
            </p>
            <MazeSvg maze={maze} label={`${id.toUpperCase()}가 살펴본 순서와 찾은 길`} path={path} shade={(cell) => (order[cell] < 0 ? -1 : order[cell] / n)} />
          </div>
        ))}
      </div>
    </Figure>
  );
}

const MAKER: Record<GeneratorId, string> = { backtracker: "깊이 우선", prim: "프림", kruskal: "크러스컬", division: "재귀 분할", wilson: "윌슨" };
export function GalleryFigure() {
  return (
    <Figure title="다섯 방법이 만든 미로" caption="모두 15×15이고 씨앗도 같습니다. 길이가 평균에 가까운 씨앗을 골랐습니다. 주황 선은 왼쪽 위에서 오른쪽 아래로 가는 하나뿐인 길입니다.">
      <div className="grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-3">
        {GENERATORS.map((id) => {
          const maze = generate(id, 15, 15, createRandom(115));
          const { path } = solve("bfs", mazeGraph(maze), maze.start);
          return (
            <div key={id}>
              <p className="mb-1.5 font-semibold">
                {MAKER[id]}, {path.length - 1}칸
              </p>
              <MazeSvg maze={maze} label={`${MAKER[id]} 방법으로 만든 미로`} path={path} />
            </div>
          );
        })}
      </div>
    </Figure>
  );
}

/** 열쇠를 줍기 전과 후를 두 층으로 펼친 상태 공간. */
export function LayerFigure() {
  const base = createMaze(5, 3);
  for (const [cell, direction] of [[0, 2], [1, 2], [2, 2], [3, 2], [4, 4], [9, 4], [1, 4], [6, 4], [11, 8], [2, 4]] as const) carve(base, cell, direction);
  const world = { ...base, goal: 14, gear: new Uint8Array(15) };
  world.gear[10] = KEY_A;
  world.gear[3] = DOOR_A;
  const graph = worldGraph(world);
  const { path, cost } = solve("dijkstra", graph, 0);
  const top = path.filter((node) => graph.keysOf(node) === 0);
  const low = path.filter((node) => graph.keysOf(node) === 1).map((node) => node % 15);
  const at = (cell: number, floor: number) => {
    const x = cell % 5;
    const y = Math.floor(cell / 5);
    return [30 + x * 54 + y * 18, 26 + y * 32 + floor * 138] as const;
  };
  const poly = (cell: number, floor: number) => {
    const [x, y] = at(cell, floor);
    return `${x},${y} ${x + 54},${y} ${x + 72},${y + 32} ${x + 18},${y + 32}`;
  };
  const mid = (cell: number, floor: number) => {
    const [x, y] = at(cell, floor);
    return [x + 36, y + 16] as const;
  };
  const route = (cells: number[], floor: number) => `M${cells.map((cell) => mid(cell, floor).join(" ")).join("L")}`;
  const [kx, ky] = mid(10, 0);
  const [, ky2] = mid(10, 1);
  return (
    <Figure title="칸은 열다섯, 노드는 서른" caption={`같은 자리라도 열쇠가 없는 세계와 있는 세계는 다른 층입니다. 열쇠를 주우면 아래층으로 내려가고, 문은 아래층에서만 열려 있습니다. 엔진이 찾은 길은 ${cost}칸입니다.`}>
      <svg viewBox="0 0 400 290" role="img" aria-label="열쇠를 줍기 전의 층과 주운 뒤의 층을 오가는 길" className="mx-auto block w-full max-w-[560px]">
        {[0, 1].map((floor) => (
          <g key={floor}>
            {Array.from({ length: 15 }, (_, cell) => (
              <polygon key={cell} points={poly(cell, floor)} fill={cell === 3 ? (floor ? "#FFF0D0" : "#D9622B") : world.open[cell] ? "#fff" : "#DADCE8"} stroke="#151723" strokeOpacity="0.35" />
            ))}
            <text x="24" y={18 + floor * 138} fontSize="13" fontWeight="700" fill="#151723">
              {floor ? "열쇠 있음" : "열쇠 없음"}
            </text>
          </g>
        ))}
        <g fill="none" stroke="#2946E8" strokeWidth="4" strokeLinejoin="round" strokeLinecap="round">
          <path d={route([...top, 10], 0)} />
          <path d={`M${kx} ${ky}V${ky2}`} strokeDasharray="2 8" />
          <path d={route(low, 1)} />
        </g>
        <text x={mid(3, 0)[0]} y={mid(3, 0)[1] + 5} textAnchor="middle" fontSize="13" fontWeight="700" fill="#fff">
          문
        </text>
        <circle cx={mid(0, 0)[0]} cy={mid(0, 0)[1]} r="7" fill="#D9FF72" stroke="#151723" strokeWidth="1.5" />
        <circle cx={mid(14, 1)[0]} cy={mid(14, 1)[1]} r="7" fill="#FFB46B" stroke="#151723" strokeWidth="1.5" />
        <circle cx={kx} cy={ky} r="7" fill="#FFE36E" stroke="#151723" strokeWidth="1.5" />
        <text x={kx - 14} y={ky + 5} textAnchor="end" fontSize="13" fontWeight="700" fill="#151723">
          열쇠
        </text>
      </svg>
    </Figure>
  );
}

const KIND = { tree: ["외길 미로 250개", VISITED_TREE], loops: ["막다른 길의 75%를 뚫은 미로 250개", VISITED_LOOPS75], terrain: ["모래와 늪이 있는 미로 250개", VISITED_TERRAIN] } as const;
/** 가운데 값과 5~95% 구간. 평균 막대만 그리면 흩어짐이 보이지 않는다. */
export function VisitedFigure({ kind }: { kind: keyof typeof KIND }) {
  const [title, rows] = KIND[kind];
  const x = (value: number) => `${(value / 2601) * 100}%`;
  return (
    <Figure title={`살펴본 칸: ${title}`} caption="한 미로는 2,601칸입니다. 굵은 띠는 미로 100개 가운데 90개가 들어가는 구간(5~95%), 점은 가운데 값입니다.">
      <ul className="space-y-3">
        {rows.map(({ name, p5, median, p95 }) => (
          <li key={name} className="text-[15px] leading-snug">
            <span className="flex justify-between gap-3">
              <span>{name}</span>
              <span className="font-semibold tabular-nums">
                {median.toLocaleString("ko-KR")}칸 <span className="font-normal text-muted-foreground">({p5.toLocaleString("ko-KR")}~{p95.toLocaleString("ko-KR")})</span>
              </span>
            </span>
            <span aria-hidden="true" className="mt-1 block h-4 bg-ink/[0.07] px-2">
              <span className="relative block h-4">
              <span className="absolute inset-y-1 rounded bg-blue/40" style={{ left: x(p5), width: x(p95 - p5) }} />
              <span className="absolute top-0 size-4 -translate-x-1/2 rounded-full border-2 border-white bg-blue" style={{ left: x(median) }} />
              </span>
            </span>
          </li>
        ))}
      </ul>
    </Figure>
  );
}

export function BreakevenFigure() {
  const y = (ratio: number) => 20 + (1 - ratio / 2) * 190;
  return (
    <Figure title="얼마나 덜 보아야 시간에서도 이기는가" caption="미로 1,000개를 A*가 본 칸 ÷ BFS가 본 칸으로 묶었습니다. 막대는 그 묶음에서 A*가 쓴 시간이 BFS의 몇 배였는지의 가운데 값이고, 가로선 아래면 A*가 빨랐습니다.">
      <svg viewBox="0 0 600 262" role="img" aria-label="A*가 살펴본 칸이 BFS의 절반을 넘으면 시간은 더 오래 걸린다" className="block w-full">
        {[0, 1, 2].map((value) => (
          <g key={value}>
            <path d={`M44 ${y(value)}H590`} stroke="#151723" strokeOpacity={value === 1 ? 0.9 : 0.15} strokeWidth={value === 1 ? 2 : 1} />
            <text x="38" y={y(value) + 6} textAnchor="end" fontSize="17" fill="#151723">
              {value}배
            </text>
          </g>
        ))}
        {BREAKEVEN.map(({ from, ratio }, i) => (
          <g key={from}>
            <rect x={50 + i * 54} y={y(ratio)} width="46" height={y(0) - y(ratio)} rx="3" fill={ratio < 1 ? "#2946E8" : "#D9622B"} />
            <text x={73 + i * 54} y={y(ratio) - 6} textAnchor="middle" fontSize="15" fontWeight="600" fill="#151723">
              {ratio}
            </text>
            <text x={73 + i * 54} y="230" textAnchor="middle" fontSize="15" fill="#151723">
              {from}~
            </text>
          </g>
        ))}
        <text x="590" y="254" textAnchor="end" fontSize="15" fill="#151723">
          A*가 본 칸이 BFS의 몇 %인가
        </text>
      </svg>
    </Figure>
  );
}

export function DetourFigure() {
  return (
    <Figure title="길이 돌아갈수록 어림은 쓸모를 잃는다" caption="점 하나가 미로 하나입니다. 가로는 실제 최단 거리가 직선으로 잰 맨해튼 거리의 몇 배인지, 세로는 A*가 본 칸이 BFS의 몇 %인지입니다. 8배를 넘는 것은 오른쪽 끝에 모았습니다.">
      <svg viewBox="0 0 600 286" role="img" aria-label="우회율이 커질수록 A*가 살펴보는 칸의 비율이 100%에 가까워진다" className="block w-full">
        {[0, 50, 100].map((value) => (
          <g key={value}>
            <path d={`M40 ${240 - value * 2.3}H584`} stroke="#151723" strokeOpacity={value ? 0.15 : 0.6} />
            <text x="34" y={246 - value * 2.3} textAnchor="end" fontSize="15" fill="#151723">
              {value}
            </text>
          </g>
        ))}
        {[1, 2, 4, 6, 8].map((value) => (
          <text key={value} x={40 + (value / 8) * 540} y="260" textAnchor="middle" fontSize="15" fill="#151723">
            {value}배
          </text>
        ))}
        <path d={DETOUR_LOOPS} stroke="#2946E8" strokeWidth="6" strokeLinecap="round" strokeOpacity="0.4" />
        <path d={DETOUR_TREE} stroke="#D9622B" strokeWidth="6" strokeLinecap="round" strokeOpacity="0.55" />
        <g fontSize="15" fill="#151723">
          <circle cx="330" cy="278" r="5" fill="#2946E8" />
          <text x="341" y="283">
            갈래가 여럿
          </text>
          <circle cx="450" cy="278" r="5" fill="#D9622B" />
          <text x="461" y="283">
            외길
          </text>
        </g>
      </svg>
    </Figure>
  );
}
