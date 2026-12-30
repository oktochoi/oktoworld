/**
 * MediaPipe 얼굴 그물(점 478개)에서 쓰는 점 번호.
 * 왼쪽·오른쪽은 사진을 보는 사람 기준이다.
 */
export interface Point {
  x: number;
  y: number;
  z: number;
}

const FACE_OVAL = [
  10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378,
  400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21,
  54, 103, 67, 109,
];
const LEFT_EYE = [
  33, 7, 163, 144, 145, 153, 154, 155, 133, 173, 157, 158, 159, 160, 161, 246,
];
const RIGHT_EYE = [
  362, 382, 381, 380, 374, 373, 390, 249, 263, 466, 388, 387, 386, 385, 384, 398,
];
const LEFT_BROW = [70, 63, 105, 66, 107, 55, 65, 52, 53, 46];
const RIGHT_BROW = [336, 296, 334, 293, 300, 276, 283, 282, 295, 285];
const NOSE_BRIDGE = [168, 6, 197, 195, 5, 4, 1];
const NOSE_BASE = [48, 64, 98, 97, 2, 326, 327, 294, 278];
const NOSE_SIDE = [129, 358, 102, 331, 49, 279, 115, 344, 220, 440, 45, 275, 19, 94];
const LIPS_OUTER = [
  61, 146, 91, 181, 84, 17, 314, 405, 321, 375, 291, 409, 270, 269, 267, 0, 37,
  39, 40, 185,
];
const LIPS_INNER = [
  78, 95, 88, 178, 87, 14, 317, 402, 318, 324, 308, 415, 310, 311, 312, 13, 82,
  81, 80, 191,
];

export type RegionId = "contour" | "eyes" | "nose" | "mouth";

export const REGIONS: Record<RegionId, { label: string; points: number[] }> = {
  contour: { label: "얼굴 윤곽", points: FACE_OVAL },
  eyes: {
    label: "눈과 눈썹",
    points: [...LEFT_EYE, ...RIGHT_EYE, ...LEFT_BROW, ...RIGHT_BROW],
  },
  nose: { label: "코", points: [...NOSE_BRIDGE, ...NOSE_BASE, ...NOSE_SIDE] },
  mouth: { label: "입", points: [...LIPS_OUTER, ...LIPS_INNER] },
};

/** 화면에 선으로 그릴 모양. closed면 끝과 처음을 잇는다. */
export const OUTLINES: {
  region: RegionId;
  points: number[];
  closed: boolean;
}[] = [
  { region: "contour", points: FACE_OVAL, closed: true },
  { region: "eyes", points: LEFT_EYE, closed: true },
  { region: "eyes", points: RIGHT_EYE, closed: true },
  { region: "eyes", points: LEFT_BROW, closed: true },
  { region: "eyes", points: RIGHT_BROW, closed: true },
  { region: "nose", points: NOSE_BRIDGE, closed: false },
  { region: "nose", points: NOSE_BASE, closed: false },
  { region: "mouth", points: LIPS_OUTER, closed: true },
  { region: "mouth", points: LIPS_INNER, closed: true },
];

const middle = (a: Point, b: Point): Point => ({
  x: (a.x + b.x) / 2,
  y: (a.y + b.y) / 2,
  z: (a.z + b.z) / 2,
});

/** 정렬에 쓰는 다섯 점: 두 눈, 코끝, 두 입꼬리. */
export function keypoints(landmarks: readonly Point[]): Point[] {
  return [
    // 눈동자는 시선에 따라 움직여서 눈의 양 끝 가운데를 쓴다.
    middle(landmarks[33], landmarks[133]),
    middle(landmarks[362], landmarks[263]),
    landmarks[1],
    landmarks[61],
    landmarks[291],
  ];
}
