"use client";

import dynamic from "next/dynamic";
import type { ContentKey } from "@/lib/catalog/types";

/**
 * 체험별 실행 화면. 항목마다 별도 청크로 나뉘어 해당 페이지에서만 내려받는다.
 * 게임 엔진이나 AI 모델은 각 feature 안에서 시작 버튼을 누른 뒤에 불러온다.
 */
const runtimes: Partial<Record<ContentKey, React.ComponentType>> = {
  "ai/face-match": dynamic(() =>
    import("./ai/face-match/face-match").then((mod) => mod.FaceMatch),
  ),
  "lab/evolution": dynamic(() =>
    import("./lab/evolution/evolution").then((mod) => mod.Evolution),
  ),
  "lab/gravity": dynamic(() =>
    import("./lab/gravity/gravity").then((mod) => mod.Gravity),
  ),
  "tests/reaction-time": dynamic(() =>
    import("./tests/reaction-time/reaction-time").then((mod) => mod.ReactionTime),
  ),
  "games/airport-security": dynamic(() =>
    import("./games/airport-security/airport-security").then((mod) => mod.AirportSecurity),
  ),
  "games/dont-scream": dynamic(() =>
    import("./games/dont-scream/dont-scream").then((mod) => mod.DontScream),
  ),
  "games/ink-hero": dynamic(() =>
    import("./games/ink-hero/ink-hero").then((mod) => mod.InkHero),
  ),
  "games/time-thief": dynamic(() =>
    import("./games/time-thief/time-thief").then((mod) => mod.TimeThief),
  ),
  "games/laser-escape": dynamic(() =>
    import("./games/laser-escape/laser-escape").then((mod) => mod.LaserEscape),
  ),
  "games/nemesis": dynamic(() =>
    import("./games/nemesis/nemesis").then((mod) => mod.NemesisGame),
  ),
  "games/night-shift": dynamic(() =>
    import("./games/night-shift/night-shift").then((mod) => mod.NightShift),
  ),
  "games/echo": dynamic(() =>
    import("./games/echo/echo").then((mod) => mod.EchoGame),
  ),
  "games/maze": dynamic(() =>
    import("./games/maze/maze").then((mod) => mod.MazeGame),
  ),
  "games/dont-move": dynamic(() =>
    import("./games/dont-move/dont-move").then((mod) => mod.DontMove),
  ),
  "games/dont-blink": dynamic(() =>
    import("./games/dont-blink/dont-blink").then((mod) => mod.DontBlink),
  ),
  "games/sequence-memory": dynamic(() =>
    import("./games/sequence-memory/sequence-memory").then(
      (mod) => mod.SequenceMemory,
    ),
  ),
};

export function Runtime({ contentKey }: { contentKey: ContentKey }) {
  const Component = runtimes[contentKey];
  return Component ? <Component /> : null;
}
