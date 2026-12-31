import { createRandom, type Random } from "../random.ts";
import type { ItemId } from "./items.ts";
import type { Place } from "./rules.ts";

/** 승객. 누구인지와 기분은 가방의 정답과 따로 뽑는다. makeBag은 종류와 기분을 받지 않는다. */
export type Kind = "tourist" | "business" | "athlete" | "musician" | "chef" | "scientist" | "magician" | "creator" | "explorer" | "robot" | "alien";
export type Mood = "calm" | "hasty" | "chatty" | "nervous" | "playful" | "tired" | "kind";
export const KINDS: Record<Kind, { name: string; likes: readonly ItemId[]; day: number; weight: number }> = {
  tourist: { name: "여행객", likes: ["camera", "slippers", "cap", "banana"], day: 1, weight: 3 },
  business: { name: "사업가", likes: ["laptop", "shirt", "charger", "watch"], day: 1, weight: 2 },
  athlete: { name: "운동선수", likes: ["sneakers", "towel", "socks", "banana"], day: 1, weight: 1.5 },
  musician: { name: "음악가", likes: ["headphones", "book", "tablet"], day: 1, weight: 1.2 },
  chef: { name: "요리사", likes: ["cheese", "ramen", "sandwich", "apple"], day: 1, weight: 1.2 },
  scientist: { name: "과학자", likes: ["book", "tablet", "glasses", "charger"], day: 2, weight: 1.2 },
  magician: { name: "마술사", likes: ["crystal", "umbrella", "duck", "doll"], day: 2, weight: 1 },
  creator: { name: "인플루언서", likes: ["phone", "camera", "charger", "chocolate"], day: 2, weight: 1.2 },
  explorer: { name: "탐험가", likes: ["relic", "fossil", "cap", "umbrella"], day: 3, weight: 1 },
  robot: { name: "로봇", likes: ["charger", "console", "headphones"], day: 3, weight: 0.8 },
  alien: { name: "외계인", likes: ["duck", "slime", "toothbrush"], day: 4, weight: 0.7 },
};
export const MOODS: Record<Mood, { name: string; patience: number }> = {
  calm: { name: "차분함", patience: 1.15 },
  hasty: { name: "성급함", patience: 0.72 },
  chatty: { name: "수다스러움", patience: 1 },
  nervous: { name: "긴장함", patience: 0.95 },
  playful: { name: "장난스러움", patience: 1.05 },
  tired: { name: "피곤함", patience: 0.85 },
  kind: { name: "친절함", patience: 1.3 },
};
const FIRST = ["가온", "나루", "다온", "라온", "마루", "바다", "새론", "아람", "자람", "초롱", "푸름", "하늘", "보리", "소담", "이든", "토리", "하람", "예솔", "도담", "미르", "단비", "슬기", "한결", "누리"];
const LAST = ["김", "이", "박", "최", "정", "문", "오", "한", "윤", "고", "남", "서"];
const BOTS = ["삐릭-7", "OKT-88", "보글봇", "모터 3세", "윙윙", "USB-씨"];
const ALIENS = ["뿌륵", "조르바크", "꾸잉", "므므므", "크로악", "삐용"];

/** 겉모습. 숫자는 models가 읽는다. 어느 것도 정답이나 기분과 이어져 있지 않다. */
export interface Looks {
  skin: number;
  hair: number;
  style: number;
  outfit: number;
  tall: number;
  wide: number;
}
export type Face = "smile" | "flat" | "worry" | "grin" | "sleepy" | "angry" | "wow";
export interface Passenger {
  id: number;
  name: string;
  kind: Kind;
  mood: Mood;
  to: Place;
  looks: Looks;
  line: Line;
  /** 화가 나기까지 기다리는 초. */
  patience: number;
  arrived: number;
  waited: number;
  /** 이미 민원을 넣었다. */
  complained: boolean;
  tags: ("vip" | "group" | "star" | "late")[];
}
export interface Line {
  text: string;
  face: Face;
}
const L = (face: Face, ...texts: string[]) => texts.map((text) => ({ text, face }));
/** 상황마다 고른 대사. 내용은 가방의 답을 알려 주지 않는다. */
const BY_MOOD: Record<Mood, Line[]> = {
  calm: L("smile", "천천히 하세요. 비행기는 저 없이도 잘 뜨니까요.", "공항 냄새, 좋네요.", "저는 늘 세 시간 일찍 옵니다.", "여기 바닥이 참 반들반들하네요.", "줄이 짧아서 운이 좋았어요."),
  hasty: L("angry", "비행기 출발까지 3분 남았는데요!", "제 탑승구가 제일 끝이래요. 제일 끝!", "뛰면 되니까 빨리만 부탁드려요.", "방금 제 이름 부른 것 같은데요?", "벌써 신발은 벗었어요. 안 벗어도 되나요?"),
  chatty: L("grin", "캐리어 안에 캐리어가 있는 게 문제인가요?", "그 고무오리들은 전부 이름이 있어요.", "여기 오기 전에 택시 기사님이랑 친해졌어요.", "짐 싸는 데 열두 시간 걸렸어요. 네, 열두 시간.", "이 가방 바퀴, 제가 직접 갈았어요. 멋지죠?", "어머니가 김치를 조금만 가져가라고 하셨어요."),
  nervous: L("worry", "저 원래 땀이 많아요. 진짜예요.", "아무것도 안 했는데 왜 떨리죠?", "이런 데만 오면 심장이 뛰어요.", "제가 봐도 이건 좀 이상하네요.", "여권 사진이 좀 다르죠? 그날 졸렸어요."),
  playful: L("grin", "맞혀 보세요. 제 가방에 뭐가 들었게요?", "그거 그냥 저희 집 반려돌인데요?", "저 슬라임은 사람을 안 물어요.", "엑스레이에 제 저녁 메뉴도 나오나요?", "짜잔! …아무 일도 없었습니다."),
  tired: L("sleepy", "여기가… 몇 번 창구죠?", "어제 짐 싸다가 가방 위에서 잤어요.", "커피는 어디서 팔아요?", "눈은 뜨고 있어요. 마음은 자고요.", "환승만 네 번째예요."),
  kind: L("smile", "수고 많으세요. 다리 안 아프세요?", "꼼꼼히 봐 주셔서 고마워요.", "바쁘실 텐데 물은 드셨어요?", "앞사람 가방 무거워 보이던데 잘 도와주시네요.", "오늘 공항 하늘이 참 예뻐요."),
};
const BY_KIND: Partial<Record<Kind, Line[]>> = {
  chef: L("grin", "제 가방에서는 늘 점심 냄새가 나요.", "칼은 두고 왔어요. 마음의 칼만 있어요."),
  musician: L("smile", "바퀴 소리가 딱 3/4박자네요.", "삐 소리가 '파'예요. 아주 정확해요."),
  scientist: L("flat", "이 스캐너, 파장이 꽤 재미있군요.", "실험 결과만 있어요. 폭발은 다 끝났고요."),
  magician: L("grin", "모자는 비어 있어요. 지금은요.", "비둘기는 이번엔 집에 두고 왔습니다."),
  creator: L("wow", "여러분, 저 지금 검색대예요!", "이 조명 어디 거예요? 피부가 좋아 보여요."),
  explorer: L("smile", "지도가 없으면 더 좋지요.", "모래는 신발에서 나온 거예요. 매번 나와요."),
  robot: L("flat", "금속 탐지기는 저에게 실례입니다.", "저는 기내식 대신 콘센트를 부탁합니다.", "휴대용 배터리는… 저 자신입니다."),
  alien: L("wow", "이 행성은 줄을 서는군요. 훌륭합니다.", "지구 출신입니다. 정말입니다.", "저희 별에서는 가방이 사람을 끕니다."),
  athlete: L("grin", "줄 서는 것도 하체 운동이에요.", "제자리뛰기 해도 되죠?"),
  business: L("flat", "이따 회의에서 회의 일정을 정해야 해서요.", "명함 드릴까요? 아직 이백 장 있어요."),
};
export const REPLIES: Record<"pass" | "reject" | "special" | "open" | "angry" | "sorry", Line[]> = {
  pass: L("smile", "감사합니다!", "좋은 하루 되세요!", "야호, 휴가다!", "빠르시네요!", "그럼 이만!"),
  reject: L("worry", "아… 이건 집에 두고 올게요.", "그게 안 되는 날이군요.", "규칙은 규칙이죠.", "다음엔 확인하고 올게요."),
  special: L("wow", "특별… 처리요? 제가 특별한가요?", "우와, 방이 따로 있어요?", "그 친구, 잘 부탁해요."),
  open: L("worry", "정리를 못 했는데… 보지 마세요!", "양말은 못 본 걸로 해 주세요.", "어, 열어 보시게요?", "차곡차곡 넣느라 힘들었는데."),
  angry: L("angry", "네? 이건 되는 거잖아요!", "규칙표 다시 한번 봐 주세요!", "고객의 소리에 남길 거예요."),
  sorry: L("angry", "여기서 겨울을 나겠어요.", "저 뒤에 줄 끝이 안 보여요.", "하아….", "제 비행기가 손 흔들고 갔어요."),
};

/** 같은 대사가 이어지지 않게 한 바퀴를 다 쓴 뒤에 다시 섞는다. */
export class Deck<T> {
  private left: T[] = [];
  private readonly all: readonly T[];
  constructor(all: readonly T[]) {
    this.all = all;
  }
  draw(random: Random): T {
    if (!this.left.length) this.left = [...this.all];
    return this.left.splice(random.int(this.left.length), 1)[0];
  }
}
export class Cast {
  private readonly decks = new Map<string, Deck<Line>>();
  private readonly random: Random;
  private readonly day: number;
  constructor(seed: number, day: number) {
    this.random = createRandom(seed);
    this.day = day;
  }
  say(key: string, lines: readonly Line[]) {
    let deck = this.decks.get(key);
    if (!deck) this.decks.set(key, (deck = new Deck(lines)));
    return deck.draw(this.random);
  }
  reply(key: keyof typeof REPLIES) {
    return this.say(key, REPLIES[key]);
  }
  make(id: number, arrived: number, places: readonly Place[], more: Partial<Pick<Passenger, "kind" | "mood" | "to" | "tags" | "line">> = {}): Passenger {
    const r = this.random;
    const kinds = (Object.keys(KINDS) as Kind[]).filter((k) => KINDS[k].day <= this.day);
    let at = r() * kinds.reduce((s, k) => s + KINDS[k].weight, 0);
    const kind = more.kind ?? kinds.find((k) => (at -= KINDS[k].weight) <= 0) ?? "tourist";
    const moods = Object.keys(MOODS) as Mood[];
    const mood = more.mood ?? moods[r.int(moods.length)];
    const pick = <T>(list: readonly T[]) => list[r.int(list.length)];
    const name = kind === "robot" ? pick(BOTS) : kind === "alien" ? pick(ALIENS) : pick(LAST) + pick(FIRST);
    const own = BY_KIND[kind];
    const line = more.line ?? (own && r() < 0.4 ? this.say(kind, own) : this.say(mood, BY_MOOD[mood]));
    return {
      id, name, kind, mood, to: more.to ?? pick(places), line,
      looks: { skin: r(), hair: r(), style: r.int(6), outfit: r(), tall: 0.92 + r() * 0.16, wide: 0.92 + r() * 0.18 },
      patience: 50 * MOODS[mood].patience, arrived, waited: 0, complained: false, tags: more.tags ?? [],
    };
  }
}
