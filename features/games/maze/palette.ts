import type { AlgorithmId } from "@/engines/maze/search";
import type { StrategyId } from "@/engines/maze/explorer";

export type Rgb = readonly [number, number, number];
export const rgba = ([r, g, b]: Rgb, alpha: number) => `rgba(${r},${g},${b},${alpha.toFixed(3)})`;

export const COLORS = {
  background: "#080B14",
  floor: "#0D1220",
  known: "#0F1528",
  unknown: "#101521",
  wall: "#29324B",
  wallEdge: "#55669A",
  sideX: "#141B33",
  sideY: "#1A2240",
} as const;
export const PLAYER: Rgb = [217, 255, 114];
export const RIVAL: Rgb = [255, 82, 111];
export const EXIT: Rgb = [255, 227, 110];
export const EXPLORED: Rgb = [41, 70, 232];

/** 캐릭터의 모양. 알고리즘마다 하나씩이다. */
export type Look = "player" | "ripple" | "snake" | "hexagon" | "compass" | "dart" | "twins" | "die" | "scanner" | "hand" | "hunter";

export const ALGORITHM: Record<AlgorithmId, { name: string; short: string; look: Look; color: Rgb; trait: string }> = {
  bfs: { name: "BFS", short: "너비 우선", look: "ripple", color: [92, 146, 255], trait: "물결처럼 사방으로 고르게 퍼져요" },
  dfs: { name: "DFS", short: "깊이 우선", look: "snake", color: [255, 148, 77], trait: "막힐 때까지 한 길만 파고들어요" },
  dijkstra: { name: "Dijkstra", short: "다익스트라", look: "hexagon", color: [178, 132, 255], trait: "땅의 비용을 따져 가장 싼 길을 찾아요" },
  astar: { name: "A*", short: "에이스타", look: "compass", color: RIVAL, trait: "온 길과 남은 거리를 함께 따져요" },
  greedy: { name: "Greedy", short: "탐욕 탐색", look: "dart", color: [255, 199, 64], trait: "도착점에 가까워 보이는 쪽만 봐요" },
  bidirectional: { name: "양방향 BFS", short: "양쪽에서", look: "twins", color: [58, 214, 194], trait: "출발점과 도착점에서 함께 퍼져요" },
  random: { name: "무작위 걷기", short: "아무 데나", look: "die", color: [200, 206, 222], trait: "주사위를 굴려 갈 곳을 정해요" },
};
export const STRATEGY: Record<StrategyId, { name: string; look: Look; color: Rgb; trait: string }> = {
  wall: { name: "벽 짚는 로봇", look: "hand", color: [255, 148, 77], trait: "오른쪽 벽에 손을 대고 걸어요" },
  nearest: { name: "훑는 로봇", look: "scanner", color: [178, 132, 255], trait: "가장 가까운 안 가 본 곳부터 봐요" },
  optimist: { name: "직진 로봇", look: "compass", color: RIVAL, trait: "안 보이는 곳은 뚫려 있다고 믿어요" },
};
