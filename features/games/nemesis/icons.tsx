import type { EvolutionId, UpgradeId } from "@/engines/nemesis/upgrades";

/** 32칸에 그린 그림. fill은 옅은 면, line은 선, dot은 진한 면이다. */
interface Mark {
  fill?: string;
  line?: string;
  dot?: string;
}
const ring = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0`;

const MARKS: Record<UpgradeId | EvolutionId | "special" | "dashing" | "wave" | "lure", Mark> = {
  power: { fill: "M16 3l11 12h-6v14H11V15H5z", line: "M16 3l11 12h-6v14H11V15H5z", dot: "M14 19h4v6h-4z" },
  haste: { fill: "M4 11h15v10H4z", line: "M19 11H9m10 10H9M4 16h8M20 7l9 9-9 9", dot: "M13 14h7v4h-7z" },
  vitality: { fill: "M16 28C5 20 3 14 5 9c2-5 9-5 11 0 2-5 9-5 11 0 2 5 0 11-11 19z", line: "M16 28C5 20 3 14 5 9c2-5 9-5 11 0 2-5 9-5 11 0 2 5 0 11-11 19zM8 16h5l2-4 3 8 2-4h4" },
  boots: { fill: "M9 4h9v12l9 4v6H9z", line: "M9 4h9v12l9 4v6H9zM18 11h-4M2 10h4M1 16h5M3 22h3" },
  crit: { line: `${ring(16, 16, 9)}M16 2v7M16 23v7M2 16h7M23 16h7`, fill: ring(16, 16, 9), dot: "M16 11l1.6 3.4L21 16l-3.4 1.6L16 21l-1.6-3.4L11 16l3.4-1.6z" },
  armor: { fill: "M16 3l11 4v8c0 7-5 11-11 14C10 26 5 22 5 15V7z", line: "M16 3l11 4v8c0 7-5 11-11 14C10 26 5 22 5 15V7zM5 13h22M16 13v16M10 5v8M22 5v8" },
  velocity: { fill: "M17 10h7l5 6-5 6h-7z", line: "M17 10h7l5 6-5 6h-7zM3 10h9M6 16h7M3 22h9", dot: ring(22, 16, 2) },
  dash: { line: "M16 3v26M5 9.5l22 13M27 9.5l-22 13M12 5l4 3 4-3M12 27l4-3 4 3", fill: ring(16, 16, 7), dot: ring(16, 16, 2.4) },
  regen: { fill: ring(16, 16, 10), line: "M27 16a11 11 0 0 1-20 6M5 16a11 11 0 0 1 20-6M25 4v6h-6M7 28v-6h6", dot: "M14 11h4v3h3v4h-3v3h-4v-3h-3v-4h3z" },
  multishot: { line: "M16 28V12M16 28L6 14M16 28l10-14", dot: "M16 2l4 8h-8zM2 8l8 3-6 5zM30 8l-8 3 6 5z", fill: "M2 8L16 2l14 6-14 20z" },
  homing: { fill: "M21 3l8 0 0 8-9 9-8-8z", line: "M29 3h-8l-9 9 8 8 9-9zM12 12l-6 1-2 5 6 0M20 20l-1 6-5 2 0-6", dot: "M9 20l3 3-6 5-2-2z" },
  ricochet: { line: "M3 5l12 21L25 9M19 9h6v6M3 28h26", dot: ring(15, 25, 3), fill: "M3 28h26v3H3z" },
  piercing: { fill: "M12 6h8v20h-8z", line: "M12 12V6h8v6M12 20v6h8v-6M2 16h26M22 10l6 6-6 6", dot: "M2 14.5h12v3H2z" },
  laser: { fill: "M12 10h18v12H12z", line: "M3 9h8v14H3zM12 10h18M12 22h18", dot: "M11 14h19v4H11z" },
  lightning: { fill: "M18 2L6 18h8l-2 12 14-17h-9z", line: "M18 2L6 18h8l-2 12 14-17h-9zM27 4l-3 4M4 24l3 3" },
  orbit: { line: "M4 21C0 13 24 1 28 9S9 30 4 21z", fill: ring(16, 16, 6), dot: `${ring(16, 16, 4)}${ring(27, 9, 3)}${ring(5, 22, 3)}` },
  explosion: { fill: "M16 1l4 8 9-3-4 9 6 6-9 1-1 9-7-6-8 5 2-9-8-4 8-4-2-9 8 4z", line: "M16 1l4 8 9-3-4 9 6 6-9 1-1 9-7-6-8 5 2-9-8-4 8-4-2-9 8 4z", dot: ring(16, 16, 3) },
  drone: { fill: "M9 12h14v9l-4 4h-6l-4-4z", line: "M9 12h14v9l-4 4h-6l-4-4zM9 14L4 8M23 14l5-6M1 8h7M24 8h7M16 25v4", dot: ring(16, 18, 2.6) },
  blackhole: { fill: ring(16, 16, 11), line: "M27 12c3 9-8 17-16 14M5 20C2 11 13 3 21 6M29 18c-1 3-4 7-8 9M3 14c1-3 4-7 8-9", dot: ring(16, 16, 5.5) },
  frost: { line: "M16 2v28M4 9l24 14M28 9L4 23M12 4l4 4 4-4M12 28l4-4 4 4M3 14l5-2-1-6M29 14l-5-2 1-6M3 18l5 2-1 6M29 18l-5 2 1 6" },
  shield: { fill: "M16 2l12 7v14l-12 7-12-7V9z", line: "M16 2l12 7v14l-12 7-12-7V9zM16 9l6 3.5v7L16 23l-6-3.5v-7z" },
  lifesteal: { fill: "M16 3c6 8 9 12 9 17a9 9 0 0 1-18 0c0-5 3-9 9-17z", line: "M16 3c6 8 9 12 9 17a9 9 0 0 1-18 0c0-5 3-9 9-17zM16 25v-9M12 19.5l4-4 4 4" },
  berserker: { fill: "M4 6l7 5h10l7-5-2 13-6 9h-8l-6-9z", line: "M4 6l7 5h10l7-5-2 13-6 9h-8l-6-9z", dot: "M9 15l6 3-4 2zM23 15l-6 3 4 2zM12 23h8l-2 2h-4z" },
  doubledash: { fill: "M3 6l10 10L3 26zM16 6l10 10-10 10z", line: "M3 6l10 10L3 26M16 6l10 10-10 10M29 9v14" },
  timestop: { fill: ring(16, 17, 11), line: `${ring(16, 17, 11)}M12 2h8M16 2v4`, dot: "M12 12h3v10h-3zM18 12h3v10h-3z" },
  reflect: { fill: "M14 3h5v26h-5z", line: "M14 3h5v26h-5zM30 9l-9 7 9 7M30 9h-5M30 9v5", dot: "M22 21l8 0-2 5z" },
  revival: { fill: "M16 6c9-6 14 2 12 8-3 1-7 1-12 15C11 15 7 15 4 14 2 8 7 0 16 6z", line: "M16 29V12M16 12C14 5 6 1 3 7c-1 5 6 9 13 9M16 12c2-7 10-11 13-5 1 5-6 9-13 9M11 24l5 5 5-5", dot: ring(16, 7, 3) },
  pulse: { line: `${ring(16, 16, 13)}${ring(16, 16, 8)}`, fill: ring(16, 16, 13), dot: ring(16, 16, 3.5) },
  blade: { fill: "M28 3L12 19l-3-3L25 3z", line: "M28 3L12 19l-3-3L25 3zM6 14l11 11M10 21l-6 7", dot: "M4 25l3 3-3 2-2-2z" },
  mines: { fill: ring(16, 19, 8), line: `${ring(16, 19, 8)}M16 11V6M8 19H4M28 19h-4M10 13L7 10M22 13l3-3M4 29h24`, dot: ring(16, 19, 2.8) },
  thorns: { fill: ring(16, 16, 7), line: "M16 1l3 9 8-5-5 8 9 3-9 3 5 8-8-5-3 9-3-9-8 5 5-8-9-3 9-3-5-8 8 5z", dot: ring(16, 16, 2.6) },
  sniper: { fill: "M4 13h16v7H4z", line: "M4 13h16v7H4zM20 16h10M8 13V8h8v5M9 20l-2 8M30 13v6", dot: ring(12, 16.5, 1.8) },
  brawler: { fill: "M7 9h17a4 4 0 0 1 4 4v8l-6 7H10l-5-6V11z", line: "M7 9h17a4 4 0 0 1 4 4v8l-6 7H10l-5-6V11zM12 9v7M17 9v7M22 9v7M5 18h13", dot: "M14 2h3v4h-3zM22 3l3 1-2 4-2-1zM8 3l-2 1 2 4 2-1z" },
  focus: { line: "M3 10V3h7M22 3h7v7M29 22v7h-7M10 29H3v-7", fill: ring(16, 16, 7), dot: "M9 15h3v3H9zM14.5 15h3v3h-3zM20 15h3v3h-3z" },
  overcharge: { fill: "M7 7h18v22H7z", line: "M7 7h18v22H7zM12 7V3h8v4", dot: "M17 10l-6 9h4l-1 7 7-10h-4z" },
  decoy: { fill: "M12 5l9 4v11l-9 7-9-7V9z", line: "M19 4l9 5v11l-9 7", dot: "M12 9l5 3v7l-5 4-5-4v-7z" },
  missilestorm: { line: "M16 29V9M8 28l-3-15M24 28l3-15M11 29L10 11M21 29l1-18", dot: "M16 1l4 9h-8zM4 6l4 7-6 1zM28 6l-4 7 6 1zM10 4l3 7-6 0zM22 4l3 7-6 0z", fill: "M4 6L16 1l12 5-6 23H10z" },
  prism: { fill: "M16 6l11 19H5z", line: "M16 6l11 19H5zM1 19l9-3M22 15l9-6M22 17l9-1M23 19l8 5", dot: "M10 16l12-1v3z" },
  satellites: { line: "M4 21C0 13 24 1 28 9S9 30 4 21z", fill: ring(16, 15, 7), dot: "M27 2l1.5 5 5-1-3 4 2 4-5-1-3 4-1-5-4-2 4-2zM6 17l1.5 4 5 0-4 3 1 5-4-3-4 3 1-5-4-3 5 0z" },
  thunder: { fill: "M2 6l9 10-9 10h6l9-10L8 6z", line: "M2 6l9 10-9 10M9 6l9 10-9 10", dot: "M26 2l-7 13h5l-3 15 10-18h-6l4-10z" },
  strike: { fill: "M11 1h10v22H11z", line: "M11 1v20M21 1v20M4 26c6-5 18-5 24 0M8 30c5-3 11-3 16 0", dot: "M14.5 1h3v24h-3z" },
  supernova: { fill: ring(16, 16, 9), line: "M16 1v7M16 24v7M1 16h7M24 16h7M5 5l5 5M22 22l5 5M27 5l-5 5M10 22l-5 5", dot: "M16 9l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" },
  bloodengine: { fill: "M16 3l10 6v12l-10 8-10-8V9z", line: "M16 3l10 6v12l-10 8-10-8V9zM1 12l5 3M31 12l-5 3M3 26l5-3M29 26l-5-3", dot: "M16 9c3 4 5 6 5 9a5 5 0 0 1-10 0c0-3 2-5 5-9z" },
  fortress: { fill: "M4 8l12-6 12 6v12l-12 10L4 20z", line: "M4 8l12-6 12 6v12l-12 10L4 20zM4 8l12 7 12-7M16 15v15", dot: "M9 12l4 2.4v7L9 18z" },
  special: { fill: ring(18, 14, 9), line: `${ring(18, 14, 9)}M10 22l-7 7M7 17l-4 4M15 25l-4 4`, dot: ring(18, 14, 4) },
  dashing: { fill: "M12 5l11 11-11 11h-6l8-11L6 5z", line: "M12 5l11 11-11 11h-6l8-11L6 5zM23 5l7 11-7 11" },
  wave: { line: `${ring(16, 16, 13)}${ring(16, 16, 8)}`, fill: ring(16, 16, 13), dot: ring(16, 16, 3.5) },
  lure: { fill: "M12 5l9 4v11l-9 7-9-7V9z", line: "M19 4l9 5v11l-9 7", dot: "M12 9l5 3v7l-5 4-5-4v-7z" },
};
export type IconId = keyof typeof MARKS;

export function Icon({ id, className }: { id: IconId; className?: string }) {
  const { fill, line, dot } = MARKS[id];
  return (
    <svg viewBox="-1 -1 34 34" aria-hidden="true" className={className} fill="none" strokeLinecap="round" strokeLinejoin="round">
      {fill && <path d={fill} fill="currentColor" fillOpacity="0.22" />}
      {line && <path d={line} stroke="currentColor" strokeWidth="2.1" />}
      {dot && <path d={dot} fill="currentColor" />}
    </svg>
  );
}
