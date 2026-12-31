import type { MDXContent } from "mdx/types";
import type { ContentKey } from "@/lib/catalog/types";

/** 본문은 이 목록에 있는 경로만 불러온다. 주소의 값을 파일 경로로 쓰지 않는다. */
export const bodies: Partial<
  Record<ContentKey, () => Promise<{ default: MDXContent }>>
> = {
  "ai/face-match": () => import("@/content/ai/face-match.mdx"),
  "tests/reaction-time": () => import("@/content/tests/reaction-time.mdx"),
  "games/airport-security": () => import("@/content/games/airport-security.mdx"),
  "games/dont-scream": () => import("@/content/games/dont-scream.mdx"),
  "games/ink-hero": () => import("@/content/games/ink-hero.mdx"),
  "games/time-thief": () => import("@/content/games/time-thief.mdx"),
  "games/laser-escape": () => import("@/content/games/laser-escape.mdx"),
  "games/nemesis": () => import("@/content/games/nemesis.mdx"),
  "games/night-shift": () => import("@/content/games/night-shift.mdx"),
  "games/echo": () => import("@/content/games/echo.mdx"),
  "games/maze": () => import("@/content/games/maze.mdx"),
  "games/dont-move": () => import("@/content/games/dont-move.mdx"),
  "games/dont-blink": () => import("@/content/games/dont-blink.mdx"),
  "games/sequence-memory": () => import("@/content/games/sequence-memory.mdx"),
  "lab/evolution": () => import("@/content/lab/evolution.mdx"),
  "lab/gravity": () => import("@/content/lab/gravity.mdx"),
  "articles/drawing-to-physics": () => import("@/content/articles/drawing-to-physics.mdx"),
  "articles/ramer-douglas-peucker": () => import("@/content/articles/ramer-douglas-peucker.mdx"),
  "articles/center-of-mass": () => import("@/content/articles/center-of-mass.mdx"),
  "articles/friction-restitution": () => import("@/content/articles/friction-restitution.mdx"),
  "articles/drawing-puzzle-testing": () => import("@/content/articles/drawing-puzzle-testing.mdx"),
  "articles/alpha-blending": () => import("@/content/articles/alpha-blending.mdx"),
  "articles/bin-packing": () => import("@/content/articles/bin-packing.mdx"),
  "articles/queueing-theory": () => import("@/content/articles/queueing-theory.mdx"),
  "articles/game-economy": () => import("@/content/articles/game-economy.mdx"),
  "articles/rule-engine": () => import("@/content/articles/rule-engine.mdx"),
  "articles/time-rewind": () => import("@/content/articles/time-rewind.mdx"),
  "articles/time-paradox": () => import("@/content/articles/time-paradox.mdx"),
  "articles/guard-vision": () => import("@/content/articles/guard-vision.mdx"),
  "articles/puzzle-verification": () => import("@/content/articles/puzzle-verification.mdx"),
  "articles/isometric-projection": () => import("@/content/articles/isometric-projection.mdx"),
  "articles/markov-prediction": () => import("@/content/articles/markov-prediction.mdx"),
  "articles/bandit-exploration": () => import("@/content/articles/bandit-exploration.mdx"),
  "articles/utility-ai": () => import("@/content/articles/utility-ai.mdx"),
  "articles/sound-level-rms-db": () => import("@/content/articles/sound-level-rms-db.mdx"),
  "articles/fourier-transform-fft": () => import("@/content/articles/fourier-transform-fft.mdx"),
  "articles/realtime-noise-processing": () => import("@/content/articles/realtime-noise-processing.mdx"),
  "articles/monster-hearing-ai": () => import("@/content/articles/monster-hearing-ai.mdx"),
  "articles/spatial-audio-horror": () => import("@/content/articles/spatial-audio-horror.mdx"),
  "articles/pose-estimation": () => import("@/content/articles/pose-estimation.mdx"),
  "articles/laser-body-collision": () => import("@/content/articles/laser-body-collision.mdx"),
  "articles/pose-jitter-filters": () => import("@/content/articles/pose-jitter-filters.mdx"),
  "articles/pose-similarity": () => import("@/content/articles/pose-similarity.mdx"),
  "articles/inference-vs-render": () => import("@/content/articles/inference-vs-render.mdx"),
  "articles/predictive-aiming": () => import("@/content/articles/predictive-aiming.mdx"),
  "articles/adaptive-ai-experiment": () => import("@/content/articles/adaptive-ai-experiment.mdx"),
  "articles/change-blindness": () =>
    import("@/content/articles/change-blindness.mdx"),
  "articles/event-generation": () =>
    import("@/content/articles/event-generation.mdx"),
  "articles/cctv-shader": () =>
    import("@/content/articles/cctv-shader.mdx"),
  "articles/image-difference": () =>
    import("@/content/articles/image-difference.mdx"),
  "articles/spatial-audio": () =>
    import("@/content/articles/spatial-audio.mdx"),
  "articles/bfs-and-dfs": () =>
    import("@/content/articles/bfs-and-dfs.mdx"),
  "articles/a-star-search": () =>
    import("@/content/articles/a-star-search.mdx"),
  "articles/maze-generation": () =>
    import("@/content/articles/maze-generation.mdx"),
  "articles/weighted-paths": () =>
    import("@/content/articles/weighted-paths.mdx"),
  "articles/replay-system": () =>
    import("@/content/articles/replay-system.mdx"),
  "articles/collision-detection": () =>
    import("@/content/articles/collision-detection.mdx"),
  "articles/fixed-timestep": () =>
    import("@/content/articles/fixed-timestep.mdx"),
  "articles/game-feel": () =>
    import("@/content/articles/game-feel.mdx"),
  "articles/thousand-mazes": () =>
    import("@/content/articles/thousand-mazes.mdx"),
  "articles/genetic-algorithm-walking": () =>
    import("@/content/articles/genetic-algorithm-walking.mdx"),
  "articles/reward-hacking": () =>
    import("@/content/articles/reward-hacking.mdx"),
  "articles/mutation-rate": () =>
    import("@/content/articles/mutation-rate.mdx"),
  "articles/code-muscles": () =>
    import("@/content/articles/code-muscles.mdx"),
  "articles/ga-vs-rl": () =>
    import("@/content/articles/ga-vs-rl.mdx"),
  "articles/n-body-simulation": () =>
    import("@/content/articles/n-body-simulation.mdx"),
  "articles/numerical-integration": () =>
    import("@/content/articles/numerical-integration.mdx"),
  "articles/barnes-hut": () => import("@/content/articles/barnes-hut.mdx"),
  "articles/procedural-planets": () =>
    import("@/content/articles/procedural-planets.mdx"),
  "articles/how-computers-detect-motion": () =>
    import("@/content/articles/how-computers-detect-motion.mdx"),
  "articles/optical-flow": () =>
    import("@/content/articles/optical-flow.mdx"),
  "articles/motion-false-positives": () =>
    import("@/content/articles/motion-false-positives.mdx"),
  "articles/realtime-vision-in-browser": () =>
    import("@/content/articles/realtime-vision-in-browser.mdx"),
  "articles/how-ai-compares-faces": () =>
    import("@/content/articles/how-ai-compares-faces.mdx"),
  "articles/cosine-similarity": () =>
    import("@/content/articles/cosine-similarity.mdx"),
  "articles/browser-ai-inference": () =>
    import("@/content/articles/browser-ai-inference.mdx"),
  "articles/blink-detection": () =>
    import("@/content/articles/blink-detection.mdx"),
  "articles/random-numbers": () =>
    import("@/content/articles/random-numbers.mdx"),
  "articles/browser-timing": () =>
    import("@/content/articles/browser-timing.mdx"),
};
