/** 물건의 자료. 모양은 features 쪽의 models가 같은 id로 만든다. 게임 속 분류이며 실제 반입 규정과 관계없다. */
export type Category = "daily" | "electronic" | "food" | "special" | "box";
/** 스캐너에서 보이는 재질. 색을 정한다. */
export type Material = "organic" | "electronic" | "household" | "special" | "unknown";
export type Tag = "fruit" | "gold" | "alien" | "screen" | "wear" | "ancient";
export type Color = "red" | "blue" | "yellow" | "green" | "pink" | "white" | "black" | "purple";
export const COLOR_NAME: Record<Color, string> = { red: "빨간", blue: "파란", yellow: "노란", green: "초록", pink: "분홍", white: "하얀", black: "검은", purple: "보라" };
export const CATEGORY_NAME: Record<Category, string> = { daily: "일상용품", electronic: "전자제품", food: "음식", special: "특별 물품", box: "상자" };
export const TAG_NAME: Record<Tag, string> = { fruit: "과일", gold: "황금 물건", alien: "외계 물건", screen: "화면 달린 물건", wear: "입고 쓰는 물건", ancient: "아주 오래된 물건" };
export const MATERIAL_NAME: Record<Material, string> = { organic: "먹을 것과 생물", electronic: "전자제품", household: "생활용품", special: "특수 물건", unknown: "미확인" };

export interface Item {
  id: ItemId;
  name: string;
  category: Category;
  material: Material;
  tags: readonly Tag[];
  /** 가방 안에서 차지하는 칸. */
  w: number;
  h: number;
  /** 옆으로 돌려 넣어도 되는지. */
  turn: boolean;
  /** 고를 수 있는 색. 둘 이상이면 색 규칙의 대상이 된다. */
  colors: readonly Color[];
  note: string;
  weight: number;
  day: number;
  /** 살아 움직일 수 있는 물건. */
  alive?: "always" | "maybe";
}
const T = true;
const row = <I extends string>(id: I, name: string, category: Category, material: Material, w: number, h: number, note: string, more: Partial<Omit<Item, "id">> = {}) => ({ id, name, category, material, w, h, note, tags: [], turn: T, colors: [], weight: 1, day: 1, ...more });

const LIST = [
  row("sneakers", "운동화", "daily", "household", 4, 4, "한 켤레. 밑창에 공항 바닥의 껌이 붙어 있어요.", { tags: ["wear"], colors: ["red", "blue", "white", "green"] }),
  row("slippers", "슬리퍼", "daily", "household", 4, 3, "호텔 이름이 희미하게 적혀 있어요.", { tags: ["wear"], colors: ["pink", "blue", "yellow"] }),
  row("socks", "양말", "daily", "household", 3, 3, "짝이 맞는지는 아무도 모릅니다.", { tags: ["wear"], colors: ["red", "yellow", "green", "purple"], weight: 1.4 }),
  row("shirt", "셔츠", "daily", "household", 4, 4, "다림질을 포기한 여행용 셔츠예요.", { tags: ["wear"], colors: ["white", "blue", "pink", "yellow"], weight: 1.3 }),
  row("towel", "수건", "daily", "household", 4, 3, "제27회 옥토 걷기 대회 기념품.", { colors: ["white", "pink", "green"] }),
  row("cap", "모자", "daily", "household", 3, 3, "챙이 넓은 야구 모자예요.", { tags: ["wear"], colors: ["red", "blue", "black", "yellow"] }),
  row("glasses", "안경", "daily", "household", 3, 2, "김이 잘 서립니다.", { tags: ["wear"], colors: ["black", "red", "purple"] }),
  row("toothbrush", "칫솔", "daily", "household", 4, 1, "털이 사방으로 누웠어요. 바꿀 때가 됐네요.", { colors: ["blue", "green", "pink"] }),
  row("book", "책", "daily", "household", 3, 4, "제목은 《공항에서 읽다 만 책》.", { colors: ["red", "green", "purple"], weight: 1.2 }),
  row("umbrella", "우산", "daily", "household", 7, 2, "접은 우산. 손잡이가 갈고리 모양이에요.", { colors: ["yellow", "red", "blue", "black"] }),
  row("laptop", "노트북", "electronic", "electronic", 6, 5, "켜 두고 나온 탭이 87개.", { tags: ["screen"], colors: ["white", "black", "pink"] }),
  row("tablet", "태블릿", "electronic", "electronic", 4, 5, "그림 그리다 만 고양이가 떠 있어요.", { tags: ["screen"], colors: ["white", "black", "blue"] }),
  row("phone", "휴대폰", "electronic", "electronic", 2, 3, "배터리 3%.", { tags: ["screen"], colors: ["black", "pink", "blue", "white"], weight: 1.2 }),
  row("camera", "카메라", "electronic", "electronic", 4, 3, "렌즈 뚜껑은 어디 갔을까요.", { colors: ["black", "white", "red"] }),
  row("console", "게임기", "electronic", "electronic", 5, 2, "양손으로 쥐는 휴대용 게임기예요.", { tags: ["screen"], colors: ["blue", "red", "yellow", "purple"], day: 1, weight: 1.1 }),
  row("headphones", "헤드폰", "electronic", "electronic", 4, 4, "귀를 덮는 둥근 헤드폰.", { tags: ["wear"], colors: ["black", "white", "pink", "yellow"] }),
  row("charger", "충전기", "electronic", "electronic", 3, 3, "줄이 엉켜 있어요. 늘 그렇듯이.", { colors: ["white", "black"], weight: 1.3 }),
  row("watch", "전자시계", "electronic", "electronic", 2, 4, "네모난 화면에 12:00이 깜빡여요.", { tags: ["screen", "wear"], colors: ["black", "blue", "pink"] }),
  row("ramen", "라면", "food", "organic", 3, 3, "컵라면. 뜨거운 물은 기내에서.", { day: 1, weight: 1.2 }),
  row("apple", "사과", "food", "organic", 2, 2, "반질반질 잘 닦은 사과.", { tags: ["fruit"], colors: ["red", "green"], weight: 1.2 }),
  row("banana", "바나나", "food", "organic", 4, 3, "세 개가 한 송이. 가장자리가 익어 가요.", { tags: ["fruit"] }),
  row("sandwich", "샌드위치", "food", "organic", 3, 3, "세모로 자른 달걀 샌드위치."),
  row("watermelon", "수박", "food", "organic", 5, 5, "두드리면 통통 소리가 나요.", { tags: ["fruit"], weight: 0.7 }),
  row("durian", "두리안", "food", "organic", 4, 4, "뾰족한 껍질. 닫힌 가방에서도 냄새가 나요.", { tags: ["fruit"], weight: 0.6 }),
  row("chocolate", "초콜릿", "food", "organic", 3, 2, "한 줄은 이미 먹었어요.", { weight: 1.2 }),
  row("cheese", "치즈", "food", "organic", 3, 3, "구멍이 숭숭 난 세모 치즈."),
  row("duck", "고무오리", "special", "special", 2, 2, "누르면 삑 소리가 나요. 이름은 각자 있어요.", { weight: 0.8 }),
  row("fossil", "공룡 화석", "special", "special", 5, 4, "돌 속에 잠든 공룡의 머리뼈.", { tags: ["ancient"], day: 3, weight: 0.35, alive: "maybe" }),
  row("trophy", "황금 트로피", "special", "special", 4, 4, "받침대에 '1등'이라고만 적혀 있어요.", { tags: ["gold"], day: 1, weight: 0.4 }),
  row("egg", "외계 생명체 알", "special", "special", 3, 4, "따뜻하고, 가끔 안쪽에서 불빛이 깜빡여요.", { tags: ["alien"], day: 1, weight: 0.4 }),
  row("crystal", "마법의 수정구", "special", "special", 3, 4, "들여다보면 내일의 급식이 보여요.", { day: 2, weight: 0.4 }),
  row("slime", "움직이는 슬라임", "special", "special", 4, 3, "말랑말랑. 사람은 안 물어요.", { tags: ["alien"], day: 2, weight: 0.4, alive: "always" }),
  row("doll", "말하는 인형", "special", "special", 3, 4, "배를 누르면 말을 해요. 안 눌러도 할 때가 있고요.", { day: 2, weight: 0.5, alive: "maybe" }),
  row("relic", "고대 유물", "special", "special", 3, 4, "손잡이가 둘 달린 항아리. 문어 그림이 있어요.", { tags: ["ancient", "gold"], day: 3, weight: 0.35 }),
  row("lockbox", "잠긴 상자", "box", "unknown", 4, 4, "스캐너가 속을 들여다보지 못하는 상자.", { day: 3, weight: 0 }),
  row("minicase", "작은 캐리어", "box", "unknown", 5, 4, "캐리어 안의 캐리어.", { day: 4, weight: 0 }),
] as const;
export type ItemId = (typeof LIST)[number]["id"];
export const ITEMS = LIST as unknown as readonly Item[];
const byId = new Map(ITEMS.map((item) => [item.id, item]));
export const itemOf = (id: ItemId): Item => byId.get(id)!;
export const isBox = (id: ItemId) => itemOf(id).category === "box";

/** 가방에 담긴 물건 하나. */
export interface Thing {
  key: number;
  id: ItemId;
  color: Color | null;
  /** 뒷면의 확인표. 확인표 규칙의 대상에만 뜻이 있다. */
  sticker: boolean | null;
  alive: boolean;
  /** 상자 안에 든 것. */
  inside: Thing | null;
  /** 가방 안의 자리. 가운데의 칸 좌표와 돌린 각도, 놓인 층. */
  x: number;
  y: number;
  angle: number;
  layer: number;
}
/** 받침이 있으면 앞의 것, 없으면 뒤의 것. */
export const josa = (word: string, pair: "은는" | "이가" | "을를" | "과와") => {
  const code = word.charCodeAt(word.length - 1) - 0xac00;
  const closed = code >= 0 && code < 11172 ? code % 28 > 0 : false;
  return word + pair[closed ? 0 : 1];
};
/** 상자 속까지 풀어낸 모든 물건. */
export function* deep(things: readonly Thing[]): Generator<Thing> {
  for (const one of things) {
    yield one;
    if (one.inside) yield* deep([one.inside]);
  }
}
