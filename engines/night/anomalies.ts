/**
 * 이상현상 자료. 무엇이 언제 어떻게 달라지는지만 적고 동작은 shift.ts가 맡는다.
 * 새 이상현상은 여기 한 줄과 그림 한 장(또는 화면 효과 이름)이면 늘어난다.
 */
export const CAMERAS = {
  lobby: { no: 1, name: "로비", en: "LOBBY", pan: -0.6 },
  hallway: { no: 2, name: "복도", en: "HALLWAY 3F", pan: -0.2 },
  office: { no: 3, name: "사무실", en: "OFFICE 2F", pan: 0.3 },
  cafeteria: { no: 4, name: "식당", en: "CAFETERIA", pan: 0.7 },
  parking: { no: 5, name: "주차장", en: "PARKING B1", pan: -0.9 },
  laboratory: { no: 6, name: "실험실", en: "LAB 303", pan: 0.1 },
  storage: { no: 7, name: "창고", en: "STORAGE B1", pan: 0.9 },
  entrance: { no: 8, name: "경비실 앞", en: "SECURITY", pan: 0 },
  unknown: { no: 9, name: "", en: "", pan: 0 },
} as const;
export type CameraId = keyof typeof CAMERAS;
export type Room = CameraId;

export const KINDS = {
  move: { name: "물건 위치·모양", hint: "옮겨지거나 돌아가거나 넘어진 것" },
  gone: { name: "사라진 물건", hint: "있던 것이 없다" },
  extra: { name: "늘어난 물건", hint: "없던 것이 있다" },
  intruder: { name: "사람", hint: "근무자는 당신 하나뿐이다" },
  light: { name: "조명", hint: "꺼지거나 색이 달라진 불" },
  door: { name: "문", hint: "닫혀 있어야 할 것이 열렸다" },
  text: { name: "글자·표시", hint: "간판, 번호, 화면의 내용" },
  mirror: { name: "그림자·반사", hint: "주인이 없는 그림자나 비친 모습" },
  image: { name: "화면 왜곡", hint: "영상이 뒤집히거나 일그러졌다" },
  camera: { name: "카메라 고장", hint: "멈춤, 심한 잡음, 틀린 이름" },
  space: { name: "공간 구조", hint: "벽, 문, 기둥, 창밖이 달라졌다" },
} as const;
export type Kind = keyof typeof KINDS;
export const KIND_IDS = Object.keys(KINDS) as Kind[];

/** 화면 효과는 그림 없이 셰이더와 화면 글자로만 낸다. */
export const EFFECTS = ["freeze", "mirror", "flip", "negative", "label", "static", "ghost", "zoom", "tilt", "pulse", "clock"] as const;
export type Effect = (typeof EFFECTS)[number];
export type SoundId = "none" | "drag" | "door" | "hum-off" | "steps" | "static" | "drip" | "knock" | "whisper" | "glass" | "paper";
/** 사건이 일어나고 풀리고 지나갈 때 할 일. 이름만 적고 뜻은 shift.ts의 표가 정한다. */
export type ActionId = "none" | "burst" | "strain" | "breach";

export interface Stage {
  /** 앞 단계로부터 몇 초 뒤에 넘어오는지. 첫 단계는 0. */
  after: number;
  /** 그림 이름. */
  frame: string;
  /** 다른 카메라로 옮겨 가는 단계. */
  camera?: Room;
  kind?: Kind;
}
export interface Anomaly {
  id: string;
  name: string;
  /** 도감과 보고서에 적는 설명. */
  note: string;
  cameraId: Room | "any";
  category: Kind;
  /** 함께 정답으로 받아 주는 종류. 보는 사람에 따라 갈릴 수 있는 것만 넣는다. */
  also: readonly Kind[];
  /** 1 뚜렷하고 무해함, 2 알아보기 어렵거나 불길함, 3 위험함. */
  severity: 1 | 2 | 3;
  spawnWeight: number;
  minimumHour: number;
  maximumHour: number;
  /** 신고하지 않으면 이만큼 뒤에 놓친 것이 된다. 초. */
  duration: number;
  affectedObjects: readonly string[];
  incompatibleEvents: readonly string[];
  triggerConditions: { unwatched: boolean };
  progressionStages: readonly Stage[];
  visualEffect: "patch" | Effect;
  soundEffect: SoundId;
  onActivate: ActionId;
  onResolve: ActionId;
  onExpire: ActionId;
}

type Extra = Partial<Pick<Anomaly, "also" | "severity" | "spawnWeight" | "minimumHour" | "maximumHour" | "duration" | "affectedObjects" | "incompatibleEvents" | "soundEffect" | "onActivate" | "onResolve" | "onExpire" | "visualEffect">> & { stages?: Stage[]; watched?: boolean };
export function make(cameraId: Room | "any", key: string, category: Kind, name: string, note: string, more: Extra = {}): Anomaly {
  const { stages, watched, ...rest } = more;
  const effect = rest.visualEffect ?? "patch";
  return {
    id: `${cameraId}/${key}`,
    name,
    note,
    cameraId,
    category,
    also: [],
    severity: 1,
    spawnWeight: 1,
    minimumHour: 0,
    maximumHour: 6,
    duration: 120,
    affectedObjects: [],
    incompatibleEvents: [],
    triggerConditions: { unwatched: !watched },
    progressionStages: stages ?? (effect === "patch" ? [{ after: 0, frame: key }] : []),
    visualEffect: effect,
    soundEffect: "none",
    onActivate: "none",
    onResolve: "none",
    onExpire: "strain",
    ...rest,
  };
}
const threat = { severity: 3, spawnWeight: 0.55, duration: 999, onActivate: "none", onExpire: "breach", watched: true, soundEffect: "steps" } as const;

export const ANOMALIES: readonly Anomaly[] = [
  // CAM 01 로비
  make("lobby", "chair-turn", "move", "돌아앉는 의자", "안내 데스크의 의자가 조금씩 돌아 벽을 보았다", { stages: [{ after: 0, frame: "chair-turn-1" }, { after: 14, frame: "chair-turn-2" }, { after: 14, frame: "chair-turn-3" }], affectedObjects: ["chair"], watched: true, soundEffect: "drag" }),
  make("lobby", "chair-door", "move", "마중 나간 의자", "의자가 데스크를 떠나 유리문 앞에 서 있었다", { affectedObjects: ["chair"], soundEffect: "drag", minimumHour: 1 }),
  make("lobby", "plant-gone", "gone", "비어 있는 화분 자리", "오른쪽 벽 아래 화분이 통째로 없어졌다", { affectedObjects: ["plant"] }),
  make("lobby", "plants-dead", "move", "하룻밤 새 시든 화분", "화분 두 개가 몇 달 굶은 것처럼 말라 있었다", { affectedObjects: ["plant"], also: ["gone"], severity: 2 }),
  make("lobby", "bench-gone", "gone", "치워진 대기 의자", "왼쪽 대기 의자가 사라졌다", { affectedObjects: ["bench"] }),
  make("lobby", "elevator-open", "door", "아무도 부르지 않은 승강기", "승강기 문이 열려 있었고 안은 비어 있었다", { soundEffect: "door" }),
  make("lobby", "notice-stay", "text", "아직 있음", "폐쇄 안내문의 글자가 바뀌었다", { severity: 2, minimumHour: 2 }),
  make("lobby", "lights-out", "light", "로비 소등", "로비의 불이 모두 꺼지고 책상 등만 남았다", { soundEffect: "hum-off" }),
  make("lobby", "footprints", "extra", "젖은 발자국", "유리문에서 데스크 쪽으로 맨발 자국이 이어졌다", { also: ["intruder"], severity: 2, minimumHour: 1, soundEffect: "drip" }),
  make("lobby", "visitor-outside", "intruder", "유리문 밖의 사람", "문밖에 누군가 서서 안을 보고 있었다", { severity: 2, minimumHour: 1, also: ["mirror"] }),
  make("lobby", "visitor-seat", "intruder", "기다리는 사람", "대기 의자에 누군가 앉아 있었다", { severity: 2, minimumHour: 2, incompatibleEvents: ["lobby/bench-gone"] }),
  make("lobby", "clock-back", "move", "거꾸로 가는 시계", "벽시계 바늘이 거꾸로 돌았다", { visualEffect: "clock", also: ["text", "space"], watched: true, minimumHour: 1 }),

  // CAM 02 복도
  make("hallway", "door-ajar", "door", "조금 열린 302호", "시료 보관실 문이 열려 있었다", { soundEffect: "door" }),
  make("hallway", "doors-all", "door", "모두 열린 문", "복도의 문 여섯 개가 한꺼번에 열렸다", { severity: 2, minimumHour: 2, soundEffect: "door", incompatibleEvents: ["hallway/door-ajar"] }),
  make("hallway", "red-light", "light", "붉은 복도", "형광등이 붉게 변했다", { minimumHour: 1 }),
  make("hallway", "lights-out", "light", "꺼진 복도 안쪽", "입구 등 하나만 남고 안쪽이 어두워졌다", { soundEffect: "hum-off" }),
  make("hallway", "extinguisher-gone", "gone", "사라진 소화기", "소화기 표시 아래가 비어 있었다", { affectedObjects: ["extinguisher"] }),
  make("hallway", "vent-open", "move", "떨어진 환풍구 덮개", "덮개가 바닥에 있고 구멍은 열려 있었다", { also: ["door", "extra"], severity: 2, soundEffect: "drag" }),
  make("hallway", "exit-text", "text", "출구 없음", "비상구 표시의 글자가 바뀌었다", { severity: 2, minimumHour: 1 }),
  make("hallway", "extra-door", "space", "일곱 번째 문", "문이 없던 벽에 붉은 문이 생겼다", { also: ["door", "extra"], minimumHour: 1 }),
  make("hallway", "walled", "space", "막힌 복도", "복도 한가운데가 벽으로 막혔다", { severity: 2, minimumHour: 2 }),
  make("hallway", "wheelchair", "extra", "빈 휠체어", "복도 가운데에 휠체어가 놓여 있었다", { soundEffect: "drag" }),
  make("hallway", "cart-near", "move", "다가온 손수레", "안쪽에 있던 손수레가 앞으로 나와 있었다", { affectedObjects: ["cart"], soundEffect: "drag" }),
  make("hallway", "shadow-only", "mirror", "주인 없는 그림자", "바닥에 사람 그림자만 서 있었다", { also: ["intruder"], severity: 2, minimumHour: 2 }),
  make("hallway", "walker", "intruder", "걸어오는 사람", "복도 끝에서부터 경비실까지 걸어왔다", { ...threat, minimumHour: 1.2, stages: [{ after: 0, frame: "walker-1" }, { after: 26, frame: "walker-2" }, { after: 24, frame: "walker-3" }, { after: 22, frame: "visitor-3", camera: "entrance" }] }),

  // CAM 03 사무실
  make("office", "chairs-turn", "move", "이쪽을 보는 의자들", "의자 넷이 모두 카메라를 향해 있었다", { affectedObjects: ["chair"], severity: 2, minimumHour: 1, soundEffect: "drag" }),
  make("office", "chairs-wall", "move", "벽을 보고 선 의자들", "의자 넷이 화이트보드 앞에 줄지어 있었다", { affectedObjects: ["chair"], soundEffect: "drag" }),
  make("office", "chair-desk", "move", "책상 위의 의자", "의자가 책상 위에 올라가 있었다", { affectedObjects: ["chair"], soundEffect: "drag" }),
  make("office", "desk-gone", "gone", "빈자리", "앞쪽 책상 한 벌이 통째로 없어졌다", { affectedObjects: ["desk"] }),
  make("office", "screens-guard", "text", "경비실이 나오는 모니터", "모니터 네 대가 지금 이 관제실을 비추고 있었다", { severity: 2, minimumHour: 2, also: ["camera"] }),
  make("office", "board-text", "text", "보고 있다", "화이트보드의 폐쇄 일정이 지워지고 같은 말만 적혀 있었다", { severity: 2, minimumHour: 1 }),
  make("office", "photo-empty", "gone", "아무도 없는 단체 사진", "사진 속 직원들이 사라졌다", { severity: 2, also: ["text", "move"], minimumHour: 1 }),
  make("office", "photo-gone", "gone", "떼어 간 액자", "벽에 걸린 단체 사진이 없어졌다", {}),
  make("office", "window-figure", "intruder", "2층 창밖의 사람", "발 디딜 곳 없는 창밖에 누가 서 있었다", { severity: 2, minimumHour: 1, also: ["mirror"] }),
  make("office", "daylight", "space", "한밤의 노을", "창밖이 해 질 녘처럼 밝아졌다", { also: ["light"], minimumHour: 1 }),
  make("office", "papers-floor", "extra", "흩어진 서류", "바닥이 종이로 덮여 있었다", { also: ["move"], soundEffect: "paper" }),
  make("office", "light-out", "light", "꺼진 천장등", "마지막 천장등이 꺼졌다", { soundEffect: "hum-off" }),
  make("office", "sitter", "intruder", "야근하는 사람", "뒷자리에 누군가 앉아 화면을 보고 있었다", { severity: 2, minimumHour: 1.5 }),
  make("office", "door-open", "door", "열린 행정실 문", "잠겨 있던 문이 열려 있었다", { soundEffect: "door" }),
  make("office", "cartons", "extra", "쌓인 상자", "빈 바닥에 상자 여섯 개가 탑처럼 쌓였다", {}),

  // CAM 04 식당
  make("cafeteria", "stacked", "move", "탁자 위의 의자들", "의자 넷이 탁자 위에 포개져 있었다", { affectedObjects: ["seat"], soundEffect: "drag" }),
  make("cafeteria", "seats-face", "move", "모두 이쪽을 보는 자리", "의자 열여섯 개가 전부 카메라를 향했다", { affectedObjects: ["seat"], severity: 2, minimumHour: 1, soundEffect: "drag" }),
  make("cafeteria", "seats-gone", "gone", "의자 없는 식당", "의자가 하나도 남지 않았다", { affectedObjects: ["seat"] }),
  make("cafeteria", "lights-out", "light", "꺼진 식당", "천장등이 꺼지고 자판기 불빛만 남았다", { soundEffect: "hum-off" }),
  make("cafeteria", "vend-off", "light", "꺼진 자판기", "자판기 두 대의 불이 꺼졌다", { soundEffect: "hum-off" }),
  make("cafeteria", "vend-empty", "gone", "텅 빈 자판기", "자판기 속 음료가 모두 없어졌다", { severity: 2 }),
  make("cafeteria", "fridge-open", "door", "열린 냉장고", "냉장고 문이 활짝 열려 있었다", { soundEffect: "door" }),
  make("cafeteria", "menu-you", "text", "이번 주 식단", "식단표에 한 글자만 적혀 있었다", { severity: 2, minimumHour: 1 }),
  make("cafeteria", "table-gone", "gone", "사라진 탁자", "앞쪽 탁자와 의자가 없어졌다", { affectedObjects: ["seat"] }),
  make("cafeteria", "trays", "extra", "차려진 식판", "아무도 없는 탁자마다 식판이 놓였다", { severity: 2, soundEffect: "glass" }),
  make("cafeteria", "server", "intruder", "배식하는 사람", "배식대 너머에 누군가 서 있었다", { severity: 2, minimumHour: 1 }),
  make("cafeteria", "diner", "intruder", "식사하는 사람", "앞쪽 탁자에 누군가 앉아 있었다", { severity: 2, minimumHour: 2 }),
  make("cafeteria", "kitchen-open", "door", "열린 주방", "주방 문이 열려 있었다", { soundEffect: "door" }),
  make("cafeteria", "table-hang", "move", "천장에 붙은 탁자", "탁자가 뒤집힌 채 천장에 붙어 있었다", { also: ["space"], severity: 2, minimumHour: 2 }),

  // CAM 05 주차장
  make("parking", "car-gone", "gone", "빠져나간 차", "안쪽 붉은 차가 없어졌다", { affectedObjects: ["car1"] }),
  make("parking", "car-lights", "light", "켜진 전조등", "빈 차의 전조등이 켜져 있었다", { affectedObjects: ["car1"] }),
  make("parking", "car-turned", "move", "길을 막은 차", "주차된 차가 통로 한가운데로 나와 있었다", { affectedObjects: ["car0"] }),
  make("parking", "car-extra", "extra", "번호 없는 차", "차단기 앞에 검은 차가 한 대 늘었다", { severity: 2, minimumHour: 1 }),
  make("parking", "pillar-gone", "space", "사라진 기둥", "천장을 받치던 기둥 하나가 없어졌다", { also: ["gone"], severity: 2 }),
  make("parking", "barrier-up", "door", "열린 차단기", "차단기가 올라가 있었다", { also: ["move"] }),
  make("parking", "lights-out", "light", "꺼진 주차장", "통로의 불이 꺼졌다", { soundEffect: "hum-off" }),
  make("parking", "red-light", "light", "붉은 주차장", "불빛이 붉게 변했다", { minimumHour: 1 }),
  make("parking", "stair-man", "intruder", "계단실의 사람", "계단 아래에 누군가 서 있었다", { severity: 2, minimumHour: 1 }),
  make("parking", "behind-pillar", "intruder", "기둥 뒤의 사람", "기둥 옆으로 누군가 몸을 내밀고 있었다", { severity: 2, minimumHour: 1.5 }),
  make("parking", "lane-man", "intruder", "통로에 선 사람", "통로 한가운데에 누군가 서 있었다", { severity: 2, minimumHour: 2 }),
  make("parking", "cones", "move", "겹쳐 쌓인 고깔", "흩어져 있던 고깔이 한곳에 포개져 있었다", { also: ["gone"] }),
  make("parking", "cart", "extra", "유모차", "통로에 빈 유모차가 놓여 있었다", { severity: 2, soundEffect: "drag" }),

  // CAM 06 실험실
  make("laboratory", "suit-gone", "gone", "한 벌 모자란 보호복", "벽에 걸린 보호복 하나가 없어졌다", { affectedObjects: ["suit"] }),
  make("laboratory", "suit-walk", "move", "걸어 나온 보호복", "빈 보호복이 바닥에 서 있었다", { affectedObjects: ["suit"], also: ["intruder"], severity: 2, minimumHour: 1.5 }),
  make("laboratory", "suits-turn", "move", "돌아선 보호복", "보호복 두 벌이 벽을 보고 있었다", { affectedObjects: ["suit"], severity: 2 }),
  make("laboratory", "case-open", "door", "열린 약품장", "유리 문이 양쪽으로 열려 있었다", { soundEffect: "glass" }),
  make("laboratory", "case-empty", "gone", "비워진 약품장", "약병이 하나도 남지 않았다", { soundEffect: "glass" }),
  make("laboratory", "flask-glow", "light", "빛나는 플라스크", "플라스크가 스스로 초록빛을 냈다", { also: ["move"] }),
  make("laboratory", "gurney", "extra", "천을 덮은 침대", "사람 모양으로 불룩한 침대가 들어와 있었다", { also: ["intruder"], severity: 2, minimumHour: 1.5, soundEffect: "drag" }),
  make("laboratory", "stools-gone", "gone", "사라진 의자", "실험대 앞 의자 셋이 없어졌다", { affectedObjects: ["stool"] }),
  make("laboratory", "stools-line", "move", "줄 선 의자", "의자 셋이 통로에 한 줄로 서 있었다", { affectedObjects: ["stool"], soundEffect: "drag" }),
  make("laboratory", "monitor-eye", "text", "눈이 비친 화면", "측정기 화면에 눈이 나타났다", { severity: 2, also: ["image"], minimumHour: 1 }),
  make("laboratory", "machine-gone", "gone", "치워진 장비", "실험대 위의 현미경과 원심분리기가 없어졌다", {}),
  make("laboratory", "door-open", "door", "열린 실험실 문", "실험실 문이 열려 있었다", { soundEffect: "door" }),
  make("laboratory", "lights-out", "light", "꺼진 실험실", "천장등이 모두 꺼졌다", { soundEffect: "hum-off" }),
  make("laboratory", "technician", "intruder", "실험하는 사람", "실험대 뒤에 누군가 서 있었다", { severity: 2, minimumHour: 1.5 }),
  make("laboratory", "hazard-text", "text", "나가지 마시오", "경고 표지의 글자가 바뀌었다", { severity: 2, minimumHour: 1 }),
  make("laboratory", "ceiling-gap", "intruder", "천장에 선 사람", "누군가 거꾸로 서 있었다", { also: ["space"], severity: 2, minimumHour: 3 }),

  // CAM 07 창고
  make("storage", "mannequin-turn", "move", "돌아본 마네킹", "등을 보이던 마네킹이 이쪽을 보고 있었다", { affectedObjects: ["mannequin"], severity: 2 }),
  make("storage", "mannequin-near", "move", "다가온 마네킹", "마네킹이 카메라 바로 앞까지 나와 있었다", { affectedObjects: ["mannequin"], also: ["intruder"], severity: 2, minimumHour: 1 }),
  make("storage", "mannequin-gone", "gone", "머리 없는 마네킹의 외출", "마네킹 하나가 없어졌다", { affectedObjects: ["mannequin"] }),
  make("storage", "mannequins", "extra", "늘어난 마네킹", "마네킹이 다섯 개 더 서 있었다", { affectedObjects: ["mannequin"], also: ["intruder"], minimumHour: 1 }),
  make("storage", "mannequin-point", "move", "가리키는 마네킹", "마네킹이 팔을 들어 카메라를 가리켰다", { affectedObjects: ["mannequin"], severity: 2, minimumHour: 1 }),
  make("storage", "sheet-gone", "gone", "천 아래 있던 것", "천을 덮어 둔 물건이 없어졌다", { affectedObjects: ["sheet"] }),
  make("storage", "sheet-tall", "move", "자라난 천", "천을 덮은 물건이 사람 키만큼 커졌다", { affectedObjects: ["sheet"], also: ["intruder", "extra"], severity: 2, minimumHour: 1 }),
  make("storage", "ladder-gone", "gone", "사라진 사다리", "벽에 기댄 사다리가 없어졌다", { affectedObjects: ["ladder"] }),
  make("storage", "ladder-mid", "move", "홀로 선 사다리", "사다리가 아무 데도 기대지 않고 서 있었다", { affectedObjects: ["ladder"] }),
  make("storage", "cart-tipped", "move", "쓰러진 손수레", "손수레가 옆으로 넘어져 있었다", { soundEffect: "drag" }),
  make("storage", "shelf-empty", "gone", "빈 선반", "왼쪽 선반의 상자가 모두 없어졌다", {}),
  make("storage", "heads", "extra", "바닥에 놓인 머리", "선반 앞 바닥에 머리 일곱 개가 한 줄로 놓였다", { severity: 2, also: ["intruder"], minimumHour: 1 }),
  make("storage", "light-out", "light", "꺼진 전구", "하나뿐인 전구가 꺼졌다", { soundEffect: "hum-off" }),
  make("storage", "red-light", "light", "붉은 전구", "전구가 붉게 변했다", { minimumHour: 1 }),
  make("storage", "lurker", "intruder", "구석에 선 사람", "말아 둔 카펫 옆에 누군가 서 있었다", { severity: 2, minimumHour: 1.5 }),
  make("storage", "door", "space", "창고의 새 문", "선반 사이 벽에 문이 생겼다", { also: ["door", "extra"], minimumHour: 1 }),

  // CAM 08 경비실 앞
  make("entrance", "sticker-text", "text", "너를 녹화 중", "CCTV 안내문이 붉게 바뀌었다", { severity: 2, minimumHour: 1 }),
  make("entrance", "rule-gone", "gone", "사라진 근무 수칙", "벽에 걸린 근무 수칙이 없어졌다", {}),
  make("entrance", "seat-block", "move", "문 앞의 의자", "의자가 경비실 문 앞으로 옮겨져 있었다", { soundEffect: "drag" }),
  make("entrance", "boiler-open", "door", "열린 보일러실", "맞은편 보일러실 문이 열려 있었다", { soundEffect: "door" }),
  make("entrance", "pad-green", "door", "풀린 도어락", "잠금등이 초록색이고 문이 조금 열려 있었다", { severity: 2, also: ["light"], minimumHour: 1, soundEffect: "door" }),
  make("entrance", "extra-guard", "space", "또 하나의 경비실", "안쪽에 똑같은 경비실 문이 하나 더 생겼다", { also: ["door", "extra"], severity: 2, minimumHour: 1 }),
  make("entrance", "light-out", "light", "꺼진 문 앞", "경비실 앞의 등이 꺼지고 붉은 등만 남았다", { soundEffect: "hum-off" }),
  make("entrance", "alarm-off", "light", "꺼진 비상등", "복도 안쪽의 붉은 비상등이 꺼졌다", {}),
  make("entrance", "shadow", "mirror", "붉은 그림자", "사람 없는 복도에 그림자가 길게 누웠다", { also: ["intruder"], severity: 2, minimumHour: 2 }),
  make("entrance", "walled", "space", "막다른 복도", "보일러실 너머가 벽으로 막혔다", { minimumHour: 1 }),
  make("entrance", "umbrellas", "extra", "펼쳐진 우산", "복도에 우산 네 개가 펼쳐져 있었다", { also: ["move"], soundEffect: "drip" }),
  make("entrance", "visitor", "intruder", "방문자", "붉은 복도에서 나타나 경비실 문을 두드렸다", { ...threat, minimumHour: 2, stages: [{ after: 0, frame: "visitor-1" }, { after: 26, frame: "visitor-2" }, { after: 24, frame: "visitor-3" }] }),

  // 어느 카메라에서나
  make("any", "freeze", "camera", "멈춘 화면", "시각이 멈추고 같은 장면만 나왔다", { visualEffect: "freeze", spawnWeight: 2, watched: true }),
  make("any", "label", "camera", "틀린 이름표", "카메라 이름이 다른 곳으로 바뀌었다", { visualEffect: "label", also: ["text"], spawnWeight: 2, severity: 2 }),
  make("any", "static", "camera", "잡음", "신호가 끊어질 듯 심하게 흔들렸다", { visualEffect: "static", also: ["image"], spawnWeight: 2, soundEffect: "static", watched: true }),
  make("any", "mirror", "image", "좌우가 바뀐 화면", "화면이 거울처럼 뒤집혔다", { visualEffect: "mirror", also: ["space"], spawnWeight: 2, severity: 2 }),
  make("any", "flip", "image", "거꾸로 된 화면", "위아래가 뒤집혔다", { visualEffect: "flip", also: ["camera"], spawnWeight: 1.5 }),
  make("any", "negative", "image", "반전된 화면", "밝은 곳과 어두운 곳이 바뀌었다", { visualEffect: "negative", also: ["camera", "light"], spawnWeight: 1.5, minimumHour: 1 }),
  make("any", "ghost", "image", "겹친 화면", "조금 어긋난 같은 장면이 겹쳐 보였다", { visualEffect: "ghost", also: ["camera", "mirror"], spawnWeight: 1.5 }),
  make("any", "zoom", "camera", "저절로 당겨진 화면", "카메라가 혼자 안쪽을 확대했다", { visualEffect: "zoom", also: ["image"], spawnWeight: 1.5 }),
  make("any", "tilt", "camera", "기울어진 카메라", "카메라가 한쪽으로 기울어 있었다", { visualEffect: "tilt", also: ["image"], spawnWeight: 1.5 }),
  make("any", "pulse", "light", "숨 쉬는 불빛", "불빛이 느리게 밝아졌다 어두워지기를 되풀이했다", { visualEffect: "pulse", spawnWeight: 1.5, watched: true, minimumHour: 1 }),
];

export const BY_ID: ReadonlyMap<string, Anomaly> = new Map(ANOMALIES.map((a) => [a.id, a]));

/** 종류를 골라 신고하는 대신 지침서의 절차로 막아야 하는 일. */
export const SPECIALS = {
  cam09: { name: "CAM 09", note: "목록에 없는 카메라가 켜졌다. 이 건물에는 카메라가 여덟 대뿐이다" },
  dolls: { name: "모든 화면의 인형", note: "모든 카메라에 같은 인형이 앉아 있었다" },
  page: { name: "바뀐 지침", note: "근무 지침서에 적은 적 없는 줄이 생겼다" },
} as const;
export type SpecialId = keyof typeof SPECIALS;
/** 도감에 실리는 모든 것. */
export const CODEX: readonly string[] = [...ANOMALIES.map((a) => a.id), ...(Object.keys(SPECIALS) as SpecialId[]).map((id) => `special/${id}`)];
