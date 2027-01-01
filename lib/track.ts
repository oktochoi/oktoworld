/**
 * 방문 통계에 놀이의 시작과 끝을 알린다. 측정 ID가 없으면 아무 데도 보내지 않는다.
 * 이메일, 영상, 사진, 소리와 얼굴·몸·소리를 잰 값은 넣지 않는다. 항목을 늘리면 개인정보처리방침도 고친다.
 */
type Params = Record<string, string | number | undefined>;
interface Place {
  id: string;
  name: string;
  category: string;
  theme?: string;
}
export interface Play {
  mode?: string;
  stage?: string | number;
  difficulty?: string;
  /** 카메라, 마이크, 키보드처럼 무엇으로 하는지. */
  input?: string;
}
type Host = { gtag?: (...args: unknown[]) => void; oktoWaiting?: unknown[][] };

/** 태그보다 먼저 생긴 일은 잠시 쌓아 둔다. visit-stats.tsx의 태그가 준비되면 보낸다. */
const MOST_WAITING = 20;
let place: Place | null = null;
let run: { at: number; play: Play } | null = null;
let armed: Play | null = null;
let count = 0;

export function track(name: string, params: Params = {}) {
  if (typeof window === "undefined") return;
  const host = window as unknown as Host;
  const clean = Object.fromEntries(Object.entries(params).filter(([, value]) => value !== undefined && value !== ""));
  if (host.gtag) host.gtag("event", name, clean);
  else if ((host.oktoWaiting ??= []).length < MOST_WAITING) host.oktoWaiting.push(["event", name, clean]);
}

const here = (): Params =>
  place && place.category !== "articles" ? { game_id: place.id, game_name: place.name, game_category: place.category, game_theme: place.theme } : {};
const facts = ({ mode, stage, difficulty, input }: Play): Params => ({
  game_mode: mode,
  game_stage: stage === undefined ? undefined : String(stage),
  game_difficulty: difficulty,
  input_type: input,
});

/** 콘텐츠 페이지를 열었다. 판의 수를 처음부터 센다. */
export function viewContent(next: Place) {
  place = next;
  run = armed = null;
  count = 0;
  if (next.category === "articles") track("article_view", { article_id: next.id, article_name: next.name });
  else track("game_view", here());
}

/** 새 판을 시작했다. 멈췄다 이어 하는 것은 부르지 않는다. 두 번째 판부터는 다시 하기도 함께 센다. */
export function playStart(play: Play = {}) {
  armed = null;
  run = { at: Date.now(), play };
  count++;
  const params = { ...here(), ...facts(play), play_no: count };
  track("game_start", params);
  if (count > 1) track("game_retry", params);
}
/** 카메라 준비처럼 시작을 누른 뒤에 기다림이 있을 때. 실제로 놀기 시작하면 playGo가 센다. */
export function playArm(play: Play = {}) {
  armed = play;
}
export function playGo() {
  if (armed) playStart(armed);
}

export const isPlaying = () => run !== null;

/** 시작한 판이 끝났다. 시작하지 않았거나 이미 끝난 판은 세지 않는다. */
export function playEnd(how: "complete" | "fail", { score, failPoint, ...late }: Play & { score?: number; failPoint?: string } = {}) {
  if (!run) return;
  const { at, play } = run;
  run = null;
  const test = place?.category === "tests" || place?.category === "ai";
  track(how === "fail" ? "game_fail" : test ? "test_complete" : "game_complete", {
    ...here(),
    ...facts({ ...play, ...late }),
    play_no: count,
    play_time_sec: Math.round((Date.now() - at) / 1000),
    score: score === undefined ? undefined : Math.round(score),
    fail_point: how === "fail" ? failPoint?.slice(0, 100) : undefined,
  });
}

/** 공유 창으로 보냈거나, 주소를 복사했거나, 결과 그림을 저장했다. */
export function shared(method: "native" | "copy" | "image_save") {
  track("game_share", { ...here(), share_method: method });
}
export function nextClick(target: string, from: string) {
  track("next_game_click", { ...here(), from_id: place?.id, next_id: target, link_place: from });
}
