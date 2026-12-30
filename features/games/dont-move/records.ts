import type { Difficulty, GameState } from "./controller";

/** 개인 최고 기록. 이 브라우저에만 남고 어디에도 보내지 않는다. */
const KEY = "okto:dont-move:best";

export interface Best {
  score: number;
  cleared: number;
  survivedMs: number;
}
export type Bests = Partial<Record<Difficulty, Best>>;

type Store = Pick<Storage, "getItem" | "setItem">;

const isBest = (value: unknown): value is Best =>
  typeof value === "object" &&
  value !== null &&
  ["score", "cleared", "survivedMs"].every((key) =>
    Number.isFinite((value as Record<string, unknown>)[key]),
  );

/** 저장소를 막아 둔 브라우저나 망가진 값에서도 게임은 그대로 된다. */
export function readBests(store?: Store): Bests {
  try {
    const parsed: unknown = JSON.parse((store ?? localStorage).getItem(KEY) ?? "{}");
    if (typeof parsed !== "object" || parsed === null) return {};
    return Object.fromEntries(
      Object.entries(parsed).filter(
        ([key, value]) =>
          ["easy", "normal", "hard", "endless"].includes(key) && isBest(value),
      ),
    );
  } catch {
    return {};
  }
}

/** 점수가 더 높을 때만 바꾼다. 새 기록이면 참을 함께 돌려준다. */
export function saveBest(
  { difficulty, score, cleared, survivedMs }: GameState,
  store?: Store,
): { bests: Bests; isNew: boolean } {
  const bests = readBests(store);
  const previous = bests[difficulty];
  const isNew = score > 0 && score > (previous?.score ?? 0);
  if (!isNew) return { bests, isNew };
  bests[difficulty] = { score: Math.round(score), cleared, survivedMs: Math.round(survivedMs) };
  try {
    (store ?? localStorage).setItem(KEY, JSON.stringify(bests));
  } catch {
    // 저장하지 못해도 이번 화면에서는 보여 준다.
  }
  return { bests, isNew };
}

export interface Title {
  name: string;
  reason: string;
}

/** 칭호는 실제 기록으로만 정한다. 위에서부터 먼저 맞는 것을 준다. */
export function titleFor(state: GameState): Title {
  const { cleared, detections, reactionMs, freezes, missions, missedMissions } = state;
  if (cleared >= 3) {
    return { name: "전설의 탈출자", reason: `구역 ${cleared}개를 빠져나왔어요` };
  }
  if (cleared >= 1 && detections === 0) {
    return { name: "은신의 달인", reason: "한 번도 들키지 않고 탈출했어요" };
  }
  if (freezes >= 3 && detections === 0) {
    return { name: "인간 조각상", reason: `${freezes}번의 감시를 모두 버텼어요` };
  }
  if (missions >= 3 && missedMissions === 0) {
    return { name: "감시망 파괴자", reason: `미션 ${missions}개를 모두 해냈어요` };
  }
  if (cleared >= 1) {
    return { name: "아슬아슬한 탈출자", reason: `${detections}번 들키고도 빠져나왔어요` };
  }
  if (reactionMs !== null && reactionMs < 350 && freezes >= 2) {
    return { name: "번개 브레이크", reason: `평균 ${(reactionMs / 1000).toFixed(2)}초 만에 멈췄어요` };
  }
  return { name: "떨리는 신입 요원", reason: "다음에는 조금 더 가만히 있어 봐요" };
}

export function formatTime(ms: number) {
  const seconds = Math.floor(ms / 1000);
  const minutes = Math.floor(seconds / 60);
  return `${minutes ? `${minutes}분 ` : ""}${seconds % 60}초`;
}

export function outcomeText({ outcome, cleared, sector, difficulty }: GameState) {
  if (difficulty === "endless") {
    return outcome === "left" ? "여기까지 버텼어요" : "오르빗에게 들켰어요";
  }
  if (outcome === "left") return cleared > 0 ? "탈출에 성공했어요" : "여기서 멈췄어요";
  if (cleared > 0) return `${cleared}구역 탈출, ${sector}구역에서 멈췄어요`;
  return outcome === "time" ? "문이 닫혀 버렸어요" : "오르빗에게 들켰어요";
}
