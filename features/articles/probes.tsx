"use client";

import dynamic from "next/dynamic";

/**
 * 글 안의 체험. 본문은 한 라우트가 모두 다루므로, 그대로 불러오면 어떤 글을 열어도 모든 글의
 * 체험이 함께 내려온다. 여기서 하나씩 나누어 그 글에서만 받는다.
 */
export const RecordProbe = dynamic(() => import("./echo/record-probe").then((mod) => mod.RecordProbe));
export const OverlapProbe = dynamic(() => import("./echo/hit-probe").then((mod) => mod.OverlapProbe));
export const TunnelProbe = dynamic(() => import("./echo/hit-probe").then((mod) => mod.TunnelProbe));
export const RateProbe = dynamic(() => import("./echo/rate-probe").then((mod) => mod.RateProbe));
export const SpiralProbe = dynamic(() => import("./echo/rate-probe").then((mod) => mod.SpiralProbe));
export const FeelProbe = dynamic(() => import("./echo/feel-probe").then((mod) => mod.FeelProbe));
export const GainProbe = dynamic(() => import("./echo/gain-probe").then((mod) => mod.GainProbe));
export const EyeProbe = dynamic(() => import("./blink-detection/eye-probe").then((mod) => mod.EyeProbe));
export const FrameProbe = dynamic(() => import("./browser-timing/frame-probe").then((mod) => mod.FrameProbe));
export const EvolutionProbe = dynamic(() => import("./evolution/evolution-probe").then((mod) => mod.EvolutionProbe));
export const GoalProbe = dynamic(() => import("./evolution/evolution-probe").then((mod) => mod.GoalProbe));
export const GridProbe = dynamic(() => import("./evolution/grid-probe").then((mod) => mod.GridProbe));
export const MutationProbe = dynamic(() => import("./evolution/mutation-probe").then((mod) => mod.MutationProbe));
export const WaveProbe = dynamic(() => import("./evolution/wave-probe").then((mod) => mod.WaveProbe));
export const AlignProbe = dynamic(() => import("./face-match/align-probe").then((mod) => mod.AlignProbe));
export const AngleProbe = dynamic(() => import("./face-match/angle-probe").then((mod) => mod.AngleProbe));
export const ThresholdProbe = dynamic(() => import("./face-match/threshold-probe").then((mod) => mod.ThresholdProbe));
export const ChaosProbe = dynamic(() => import("./gravity/chaos-probe").then((mod) => mod.ChaosProbe));
export const IntegratorProbe = dynamic(() => import("./gravity/integrator-probe").then((mod) => mod.IntegratorProbe));
export const OrbitProbe = dynamic(() => import("./gravity/orbit-probe").then((mod) => mod.OrbitProbe));
export const ShaderProbe = dynamic(() => import("./gravity/shader-probe").then((mod) => mod.ShaderProbe));
export const SpeedProbe = dynamic(() => import("./gravity/speed-probe").then((mod) => mod.SpeedProbe));
export const TreeProbe = dynamic(() => import("./gravity/tree-probe").then((mod) => mod.TreeProbe));
export const AStarProbe = dynamic(() => import("./maze/astar-probe").then((mod) => mod.AStarProbe));
export const MakerProbe = dynamic(() => import("./maze/maker-probe").then((mod) => mod.MakerProbe));
export const SearchProbe = dynamic(() => import("./maze/search-probe").then((mod) => mod.SearchProbe));
export const TerrainProbe = dynamic(() => import("./maze/terrain-probe").then((mod) => mod.TerrainProbe));
export const ThousandProbe = dynamic(() => import("./maze/thousand-probe").then((mod) => mod.ThousandProbe));
export const DiffProbe = dynamic(() => import("./motion/diff-probe").then((mod) => mod.DiffProbe));
export const FlowProbe = dynamic(() => import("./motion/flow-probe").then((mod) => mod.FlowProbe));
export const JankProbe = dynamic(() => import("./motion/jank-probe").then((mod) => mod.JankProbe));
export const NoiseMeter = dynamic(() => import("./motion/noise-meter").then((mod) => mod.NoiseMeter));
export const RuleProbe = dynamic(() => import("./motion/rule-probe").then((mod) => mod.RuleProbe));
export const DrawProbe = dynamic(() => import("./random-numbers/draw-probe").then((mod) => mod.DrawProbe));
export const SwapProbe = dynamic(() => import("./night/swap-probe").then((mod) => mod.SwapProbe));
export const PlanProbe = dynamic(() => import("./night/plan-probe").then((mod) => mod.PlanProbe));
export const WeightProbe = dynamic(() => import("./night/plan-probe").then((mod) => mod.WeightProbe));
export const CctvProbe = dynamic(() => import("./night/cctv-probe").then((mod) => mod.CctvProbe));
export const CompareProbe = dynamic(() => import("./night/diff-probe").then((mod) => mod.CompareProbe));
export const MorphProbe = dynamic(() => import("./night/diff-probe").then((mod) => mod.MorphProbe));
export const PanProbe = dynamic(() => import("./night/pan-probe").then((mod) => mod.PanProbe));
export const MarkovProbe = dynamic(() => import("./nemesis/markov-probe").then((mod) => mod.MarkovProbe));
export const SmoothProbe = dynamic(() => import("./nemesis/markov-probe").then((mod) => mod.SmoothProbe));
export const BanditProbe = dynamic(() => import("./nemesis/bandit-probe").then((mod) => mod.BanditProbe));
export const BetaProbe = dynamic(() => import("./nemesis/bandit-probe").then((mod) => mod.BetaProbe));
export const UtilityProbe = dynamic(() => import("./nemesis/utility-probe").then((mod) => mod.UtilityProbe));
export const CurveProbe = dynamic(() => import("./nemesis/utility-probe").then((mod) => mod.CurveProbe));
export const AimProbe = dynamic(() => import("./nemesis/aim-probe").then((mod) => mod.AimProbe));
export const DuelProbe = dynamic(() => import("./nemesis/duel-probe").then((mod) => mod.DuelProbe));
export const HeatProbe = dynamic(() => import("./laser-escape/pose-probe").then((mod) => mod.HeatProbe));
export const JointProbe = dynamic(() => import("./laser-escape/pose-probe").then((mod) => mod.JointProbe));
export const TouchProbe = dynamic(() => import("./laser-escape/touch-probe").then((mod) => mod.TouchProbe));
export const ShapeProbe = dynamic(() => import("./laser-escape/touch-probe").then((mod) => mod.ShapeProbe));
export const NoiseProbe = dynamic(() => import("./laser-escape/noise-probe").then((mod) => mod.NoiseProbe));
export const MatchProbe = dynamic(() => import("./laser-escape/match-probe").then((mod) => mod.MatchProbe));
export const TimeProbe = dynamic(() => import("./laser-escape/match-probe").then((mod) => mod.TimeProbe));
export const ShowProbe = dynamic(() => import("./laser-escape/frame-probe").then((mod) => mod.ShowProbe));
export const LateProbe = dynamic(() => import("./laser-escape/frame-probe").then((mod) => mod.LateProbe));
