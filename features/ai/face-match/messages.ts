import type { QualityIssue } from "@/engines/face/quality";
import type { CameraErrorKind } from "@/engines/vision/camera";
import type { PhotoErrorKind } from "./photo";

export type ProblemKind =
  | PhotoErrorKind
  | CameraErrorKind
  | "no-face"
  | "download"
  | "model";

/** 무엇이 문제인지와 바로 해 볼 일을 한 문장씩 적는다. */
export const PROBLEMS: Record<ProblemKind, [title: string, hint: string]> = {
  format: ["사진 파일이 아니에요", "JPG, PNG, WebP 사진을 골라 주세요."],
  heic: [
    "이 브라우저는 HEIC 사진을 열지 못해요",
    "JPG로 바꾸거나 Safari에서 열어 주세요.",
  ],
  "file-size": ["사진이 40MB보다 커요", "크기를 줄인 사진을 골라 주세요."],
  broken: ["사진을 열지 못했어요", "파일이 손상됐을 수 있어요. 다른 사진을 골라 주세요."],
  "no-face": [
    "얼굴을 찾지 못했어요",
    "얼굴이 크고 밝게 나온 정면 사진을 골라 주세요. 마스크를 쓰면 찾기 어려워요.",
  ],
  unsupported: ["이 브라우저에서는 카메라를 쓸 수 없어요", "대신 사진을 골라 주세요."],
  denied: [
    "카메라 권한이 꺼져 있어요",
    "주소창 옆의 사이트 설정에서 허용하거나 사진을 골라 주세요.",
  ],
  "no-camera": ["카메라를 찾지 못했어요", "대신 사진을 골라 주세요."],
  busy: ["카메라를 켜지 못했어요", "카메라를 쓰는 다른 앱을 닫고 다시 시도해 주세요."],
  download: ["분석 모델을 내려받지 못했어요", "인터넷 연결을 확인하고 다시 시도해 주세요."],
  model: [
    "이 기기에서 분석을 실행하지 못했어요",
    "다른 탭을 닫고 다시 시도하거나 최신 Chrome, Edge, Safari에서 열어 주세요.",
  ],
};

export const ISSUES: Record<QualityIssue, string> = {
  "too-small": "얼굴이 너무 작아서 비교할 수 없어요. 얼굴이 더 크게 나온 사진으로 바꿔 주세요.",
  small: "얼굴이 작아서 결과가 흔들릴 수 있어요.",
  "too-dark": "얼굴이 너무 어두워서 비교할 수 없어요. 밝은 사진으로 바꿔 주세요.",
  dark: "얼굴이 어두워서 결과가 흔들릴 수 있어요.",
  blurry: "사진이 흐려서 결과가 흔들릴 수 있어요.",
  turned: "고개가 돌아가 있어요. 정면 사진이면 더 정확해요.",
  "too-turned": "옆모습은 비교할 수 없어요. 정면에 가까운 사진으로 바꿔 주세요.",
  "covered-eyes": "눈이 가려진 것 같아요. 선글라스를 벗은 사진이 더 정확해요.",
  "cut-off": "얼굴 일부가 사진 밖으로 잘렸어요.",
};

/**
 * 점수마다 한 문장. 성별이 같은 남남의 중간값이 72쯤이라 80부터 닮았다고 한다.
 * 잘생김이나 나이 같은 평가는 하지 않는다.
 */
export function headline(index: number) {
  if (index >= 99) return "거의 같은 얼굴로 보여요";
  if (index >= 93) return "꽤 많이 닮았어요";
  if (index >= 80) return "닮은 구석이 있어요";
  if (index >= 40) return "보통의 두 사람만큼 달라요";
  return "서로 개성이 뚜렷해요";
}

export const meaning = (index: number) =>
  `남남인 동아시아인 두 명을 무작위로 100쌍 뽑으면, 그중 ${index}쌍보다 가까워요.`;
