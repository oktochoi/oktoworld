import type { Random } from "../random.ts";
import type { ItemId } from "./items.ts";
import type { Face, Kind, Passenger } from "./people.ts";
import type { Verdict } from "./rules.ts";

export type EventId = "tour" | "star" | "chief" | "jam" | "lag" | "service" | "absent" | "notice" | "vip" | "ducks" | "nested" | "slime" | "alien" | "future" | "dino" | "trophy";
/** 다음 근무로 이어지는 흔적. */
export type Flag = "deferred" | "duckfriend" | "museum" | "hint" | "stamp" | "trophycase";
export interface Guest {
  kind?: Kind;
  tags?: Passenger["tags"];
  must?: readonly ItemId[];
  want?: Verdict;
  line: string;
  face: Face;
  /** 상자 속에 상자를 겹친 가방. */
  nested?: boolean;
  /** 바르게 처리하면 받는 팁. 기본급에 곱한다. */
  tip?: number;
}
export type Effect =
  | { do: "guest"; guest: Guest }
  | { do: "crowd"; count: number }
  | { do: "calm"; by: number }
  | { do: "pay"; rate: number }
  | { do: "mono"; seconds: number }
  | { do: "jam"; taps: number }
  | { do: "chief"; seconds: number }
  | { do: "wait"; seconds: number }
  | { do: "rule" }
  | { do: "nohelp" }
  | { do: "slime"; taps: number }
  | { do: "mind"; trust?: number; satisfaction?: number }
  | { do: "flag"; flag: Flag; on: boolean }
  | { do: "bounty"; item: ItemId; rate: number };
export interface Choice {
  label: string;
  note: string;
  effects: readonly Effect[];
}
export interface Story {
  id: EventId;
  title: string;
  who: { kind: Kind; name: string; staff?: true };
  text: string;
  day: number;
  weight: number;
  choices: readonly Choice[];
  /** 끝나는 때. 고르면 끝나거나, 온 손님을 바르게 처리하거나, 손으로 고쳐야 한다. */
  solve: "choice" | "guest" | "hand";
  when?: (flags: ReadonlySet<Flag>) => number;
}
const ok = (label: string, note: string, ...effects: Effect[]): Choice => ({ label, note, effects });

export const STORIES: readonly Story[] = [
  { id: "tour", title: "단체 관광객", who: { kind: "tourist", name: "노란 깃발 가이드" }, day: 2, weight: 1.2, solve: "choice", text: "열두 명 아니고요, 다섯 명이에요! 다들 노란 모자를 쓰고 왔어요. 어디에 서면 될까요?", choices: [ok("안내 방송으로 인사하기", "줄 전체의 기분이 나아져요", { do: "crowd", count: 5 }, { do: "calm", by: 18 }), ok("빨리빨리 줄 세우기", "단체 수당을 받아요", { do: "crowd", count: 5 }, { do: "pay", rate: 0.12 })] },
  { id: "star", title: "연예인 등장", who: { kind: "creator", name: "가수 별나라" }, day: 3, weight: 1, solve: "guest", text: "쉿, 저 알아보셨죠? 선글라스를 두 개나 썼는데…. 뒤에서 사진 찍는 소리가 들려요.", choices: [ok("조용히 먼저 모시기", "바르게 처리하면 큰 팁", { do: "guest", guest: { kind: "creator", tags: ["star"], line: "사인은 나가면서 해 드릴게요.", face: "smile", tip: 0.3 } }), ok("줄은 모두에게 똑같아요", "승객들이 박수를 쳐요", { do: "mind", satisfaction: 7 }, { do: "guest", guest: { kind: "creator", tags: ["star"], line: "그럼요, 줄 서는 것도 추억이죠.", face: "grin", tip: 0.1 } })] },
  { id: "chief", title: "공항장 불시 점검", who: { kind: "business", name: "공항장", staff: true }, day: 3, weight: 1, solve: "choice", text: "계속하세요. 저는 그냥… 옆에 서 있겠습니다. 수첩은 신경 쓰지 마시고요.", choices: [ok("평소처럼 일하기", "30초 동안 신뢰도가 두 배로 오르내려요", { do: "chief", seconds: 30 })] },
  { id: "jam", title: "벨트가 멈췄어요", who: { kind: "robot", name: "정비 로봇", staff: true }, day: 2, weight: 1.1, solve: "hand", when: (f) => (f.has("deferred") ? 9 : 1), text: "삐릭. 롤러 사이에 양말이 끼었습니다. 직접 당기시겠습니까, 저를 부르시겠습니까.", choices: [ok("직접 당기기", "벨트를 여섯 번 눌러 빼내요", { do: "jam", taps: 6 }, { do: "flag", flag: "deferred", on: false }), ok("정비 로봇 부르기", "기본급의 8%를 내고 바로 고쳐요", { do: "pay", rate: -0.08 }, { do: "flag", flag: "deferred", on: false })] },
  { id: "lag", title: "전산 지연", who: { kind: "scientist", name: "전산실", staff: true }, day: 4, weight: 1, solve: "choice", text: "색깔 서버가 잠깐 졸고 있어요. 화면이 흑백으로 나오는데 모양은 그대로예요.", choices: [ok("흑백으로 계속하기", "20초 동안 흑백 화면. 고생 수당을 받아요", { do: "mono", seconds: 20 }, { do: "pay", rate: 0.12 }), ok("잠깐 쉬고 고치기", "8초 동안 멈춰요", { do: "wait", seconds: 8 })] },
  { id: "service", title: "장비 점검일", who: { kind: "robot", name: "정비 로봇", staff: true }, day: 4, weight: 1, solve: "choice", text: "롤러에서 삐걱 소리가 납니다. 지금 기름을 치면 좋겠습니다만.", choices: [ok("지금 점검하기", "10초 멈추고 신뢰도가 올라요", { do: "wait", seconds: 10 }, { do: "mind", trust: 4 }), ok("다음에 하기", "지금은 편하지만 벨트가 곧 말썽을 부려요", { do: "flag", flag: "deferred", on: true })] },
  { id: "absent", title: "직원 결근", who: { kind: "athlete", name: "옆 검색대 동료", staff: true }, day: 4, weight: 0.8, solve: "choice", text: "감기래요. 옆 줄 손님 셋만 받아 줄 수 있어요?", choices: [ok("받아 주기", "세 명이 더 오고 수당이 붙어요", { do: "crowd", count: 3 }, { do: "pay", rate: 0.15 }), ok("미안하다고 하기", "보조 직원이 옆 줄로 가요", { do: "nohelp" }, { do: "mind", trust: -2 })] },
  { id: "notice", title: "새 규정 발표", who: { kind: "business", name: "규정 담당자", staff: true }, day: 5, weight: 1.1, solve: "choice", text: "방금 회의에서 규칙이 하나 늘었어요. 다음 가방부터 적용됩니다. 게시판을 꼭 봐 주세요!", choices: [ok("확인했어요", "다음 가방부터 새 규칙이 붙어요", { do: "rule" }, { do: "pay", rate: 0.08 })] },
  { id: "vip", title: "VIP 승객", who: { kind: "business", name: "VIP 라운지" }, day: 3, weight: 1, solve: "guest", text: "전용기가 고장 나서 오늘은 저희도 줄을 섭니다. 기다리는 데는 익숙하지 않으세요.", choices: [ok("모시기", "참을성이 짧지만 팁이 두둑해요", { do: "guest", guest: { kind: "business", tags: ["vip"], line: "줄이라는 게 이런 거군요. 신선하네요.", face: "flat", tip: 0.35 } })] },
  { id: "ducks", title: "고무오리 수집가", who: { kind: "magician", name: "오리 아저씨" }, day: 4, weight: 1, solve: "guest", when: (f) => (f.has("duckfriend") ? 1.6 : 1), text: "왼쪽부터 꽥돌이, 꽥순이, 꽥꽥이…. 규칙이 있다면 따라야죠. 하지만 이름은 전부 불러 줄 겁니다.", choices: [ok("이름 끝까지 들어 주기", "10초 걸리지만 오리 친구가 생겨요", { do: "wait", seconds: 5 }, { do: "flag", flag: "duckfriend", on: true }, { do: "guest", guest: { kind: "magician", must: ["duck", "duck", "duck"], line: "얘들아, 인사해야지. 꽥.", face: "grin", tip: 0.2 } }), ok("가방부터 볼게요", "바로 검사해요", { do: "guest", guest: { kind: "magician", must: ["duck", "duck", "duck"], line: "그 고무오리들은 전부 이름이 있어요.", face: "flat", tip: 0.12 } })] },
  { id: "nested", title: "캐리어 속 캐리어", who: { kind: "explorer", name: "꼼꼼한 여행자" }, day: 4, weight: 1, solve: "guest", text: "가방을 잃어버릴까 봐 가방 안에 가방을 넣었어요. 그 안에도요. 왜요?", choices: [ok("하나씩 열어 볼게요", "끝까지 열어 보면 팁을 줘요", { do: "guest", guest: { kind: "explorer", nested: true, line: "캐리어 안에 캐리어가 있는 게 문제인가요?", face: "grin", tip: 0.25 } })] },
  { id: "slime", title: "슬라임 탈출", who: { kind: "scientist", name: "당황한 연구원" }, day: 3, weight: 1, solve: "hand", text: "저, 저기요! 벨트 위로 초록색이 기어가는데 제 거예요! 사람은 안 물어요!", choices: [ok("잡아 보기", "벨트 위의 슬라임을 네 번 눌러요", { do: "slime", taps: 4 }), ok("간식으로 부르기", "기본급의 5%로 과자를 사요", { do: "pay", rate: -0.05 }, { do: "mind", satisfaction: 4 })] },
  { id: "alien", title: "외계인 단체 비자", who: { kind: "alien", name: "므므므" }, day: 5, weight: 0.9, solve: "guest", text: "처음 와 봅니다. 도장이라는 것을 받고 싶습니다. 이마에도 됩니까.", choices: [ok("여권에 예쁘게 찍기", "도장이 책상에 남아요", { do: "flag", flag: "stamp", on: true }, { do: "guest", guest: { kind: "alien", line: "이 행성의 도장은 향기롭습니다.", face: "wow", tip: 0.2 } }), ok("이마에 살짝 찍기", "므므므가 아주 좋아해요", { do: "mind", satisfaction: 6 }, { do: "guest", guest: { kind: "alien", line: "이제 저도 통과된 존재입니다.", face: "grin", tip: 0.14 } })] },
  { id: "future", title: "시간 여행자", who: { kind: "scientist", name: "2126년생 승객" }, day: 5, weight: 0.9, solve: "choice", text: "제 여권 날짜는 오타가 아니에요. 내일 규칙이 궁금하지 않으세요? 하나만 말해 드릴게요.", choices: [ok("귀 기울이기", "근무가 끝나면 내일의 새 규칙이 미리 보여요", { do: "flag", flag: "hint", on: true }), ok("미래는 비밀로", "공항장이 알면 좋아할 태도예요", { do: "mind", trust: 5 })] },
  { id: "dino", title: "공룡 화석 신고", who: { kind: "explorer", name: "흙투성이 탐험가" }, day: 5, weight: 0.9, solve: "guest", text: "뒷마당에서 이게 나왔어요. 규칙이 뭐라고 하든 보여 드리고 싶었어요!", choices: [ok("규칙대로 살펴보기", "바르게 처리하면 로비에 기념물이 생겨요", { do: "flag", flag: "museum", on: true }, { do: "guest", guest: { kind: "explorer", must: ["fossil"], line: "턱뼈가 웃고 있죠? 저만 그렇게 보이나요?", face: "grin", tip: 0.2 } })] },
  { id: "trophy", title: "사라진 황금 트로피", who: { kind: "athlete", name: "울먹이는 우승자" }, day: 4, weight: 1, solve: "choice", text: "제 트로피가 사라졌어요! 누가 잘못 가져간 것 같은데, 보이면 꼭 알려 주세요.", choices: [ok("눈 크게 뜨고 찾기", "오늘 트로피가 든 가방을 바르게 처리하면 보상금", { do: "bounty", item: "trophy", rate: 0.5 }, { do: "flag", flag: "trophycase", on: true })] },
];
export const storyOf = (id: EventId) => STORIES.find((s) => s.id === id)!;
export const eventCount = (day: number) => (day < 2 ? 0 : day < 4 ? 1 : day < 9 ? 2 : 3);

/** 그날의 사건과 때. 최근에 본 것은 덜 나온다. */
export function plan(random: Random, day: number, length: number, recent: readonly EventId[], flags: ReadonlySet<Flag>): { at: number; id: EventId }[] {
  const count = eventCount(day);
  const out: { at: number; id: EventId }[] = [];
  for (let i = 0; i < count; i++) {
    const open = STORIES.filter((s) => s.day <= day && !out.some((o) => o.id === s.id));
    const weight = (s: Story) => s.weight * (s.when?.(flags) ?? 1) * (recent.includes(s.id) ? 0.12 : 1);
    let at = random() * open.reduce((sum, s) => sum + weight(s), 0);
    const story = open.find((s) => (at -= weight(s)) <= 0) ?? open[0];
    if (!story) break;
    out.push({ id: story.id, at: length * (0.18 + (0.6 * (i + 0.2 + random() * 0.6)) / count) });
  }
  return out;
}
