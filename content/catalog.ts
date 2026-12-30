import type { ContentEntry } from "@/lib/catalog/types";

/**
 * 출시 콘텐츠 목록. 여기에 한 건을 등록하면 홈, 카테고리, 검색, 관련 콘텐츠,
 * sitemap, SEO 메타데이터에 함께 반영된다.
 *
 * 등록 순서
 * 1. 본문 MDX를 content/<카테고리>/<slug>.mdx에 쓰고 content/bodies.ts에 연결한다.
 * 2. 체험이면 화면을 features/<카테고리>/<slug>에 만들고 features/runtimes.tsx에 연결한다.
 * 3. 아래 목록에 추가하고 npm test로 누락과 중복을 검사한다.
 */
export const catalog: readonly ContentEntry[] = [
  {
    category: "ai",
    slug: "face-match",
    title: "AI 닮은꼴 찾기",
    summary:
      "사진 두 장을 넣으면 AI가 두 얼굴이 얼마나 닮았는지 비교합니다. 사진은 내 기기 밖으로 나가지 않습니다.",
    tags: ["얼굴 인식", "닮은꼴", "사진"],
    technologies: ["ONNX Runtime Web", "MediaPipe Face Landmarker", "Web Worker"],
    howTo: [
      "얼굴이 잘 보이는 사진 두 장을 고르거나 카메라로 찍으세요. 사진을 끌어다 놓아도 돼요.",
      "얼굴이 여럿이면 비교할 얼굴을 누르고, 선이 얼굴에 맞게 그려졌는지 확인하세요.",
      "분석하면 닮음 지수와 부위별 비교가 나와요. 결과는 이미지로 저장할 수 있어요.",
    ],
    artwork: "faces",
    status: "published",
    publishedAt: "2026-12-30T22:30:00+09:00",
    featuredOrder: -1,
    related: [
      "articles/how-ai-compares-faces",
      "articles/cosine-similarity",
      "articles/browser-ai-inference",
    ],
    bridge: "사진 두 장이 숫자가 되고, 숫자가 닮음 지수가 되기까지의 과정을 봅니다.",
  },
  {
    category: "articles",
    slug: "how-ai-compares-faces",
    title: "AI는 어떻게 두 얼굴이 닮았다고 판단할까?",
    summary:
      "픽셀을 그대로 비교하면 거의 맞히지 못합니다. 얼굴을 찾고, 자리를 맞추고, 숫자 256개로 바꾸는 과정을 실험과 코드로 따라갑니다.",
    tags: ["얼굴 인식", "딥러닝", "임베딩"],
    technologies: ["MobileNetV2", "ArcFace", "MediaPipe Face Landmarker"],
    artwork: "landmarks",
    readingMinutes: 14,
    status: "published",
    publishedAt: "2026-12-30T22:30:00+09:00",
    bridge: "글에서 본 정렬과 임베딩을 내 사진으로 직접 돌려 볼 수 있습니다.",
  },
  {
    category: "articles",
    slug: "cosine-similarity",
    title: "두 얼굴의 유사도를 계산하는 수학: 벡터와 코사인 유사도",
    summary:
      "얼굴은 256차원 공간의 화살표가 됩니다. 두 화살표의 각도를 재는 공식을 유도하고, 그 값을 점수로 바꿀 때 생기는 함정을 살펴봅니다.",
    tags: ["수학", "벡터", "얼굴 인식"],
    technologies: ["코사인 유사도", "L2 정규화", "TypeScript"],
    artwork: "vectors",
    readingMinutes: 12,
    status: "published",
    publishedAt: "2026-12-30T22:28:00+09:00",
    bridge: "글에서 유도한 공식이 실제로 쓰입니다. 결과 화면에서 내 코사인 값을 확인해 보세요.",
  },
  {
    category: "articles",
    slug: "browser-ai-inference",
    title: "GPU 서버 없이 브라우저에서 AI 얼굴 분석 서비스를 구현한 과정",
    summary:
      "모델을 고르고 바꾸는 일부터 Worker, WebAssembly, 캐싱, 실제 측정값까지. 사진을 서버로 보내지 않는 서비스를 만든 기록입니다.",
    tags: ["브라우저", "딥러닝", "성능"],
    technologies: ["ONNX Runtime Web", "WebAssembly", "Web Worker"],
    artwork: "browser",
    readingMinutes: 14,
    status: "published",
    publishedAt: "2026-12-30T22:26:00+09:00",
    bridge: "글에 나온 코드가 그대로 돌아갑니다. 개발자 도구의 네트워크 탭을 열고 써 보세요.",
  },
  {
    category: "games",
    slug: "dont-blink",
    title: "깜빡이면 온다",
    summary:
      "밤의 학교 복도에서 귀신과 눈싸움을 합니다. 카메라가 내 눈을 보고 있어서 진짜로 깜빡이면 다가옵니다.",
    tags: ["공포", "카메라", "눈 깜빡임"],
    technologies: ["MediaPipe Face Landmarker", "Three.js", "Web Audio API"],
    howTo: [
      "귀신이 눈을 뜨고 있을 때 깜빡이면 한 걸음 다가와요. 여섯 걸음이면 잡혀요.",
      "귀신이 눈을 감는 순간 같이 깜빡이면 안전해요.",
      "불이 붉어지면 눈을 감고, 종이 울릴 때까지 뜨지 마세요. 밤은 끝없이 이어져요.",
    ],
    artwork: "corridor",
    status: "published",
    publishedAt: "2026-12-30T22:00:00+09:00",
    featuredOrder: 0,
    related: ["articles/blink-detection"],
    bridge: "카메라는 내가 깜빡인 것을 어떻게 알았을까요? 눈 둘레의 점 여섯 개로 알아내는 법을 봅니다.",
  },
  {
    category: "articles",
    slug: "blink-detection",
    title: "카메라는 깜빡임을 어떻게 알아챌까?",
    summary:
      "깜빡임은 0.1초 남짓이면 끝납니다. 얼굴에서 점을 찾고, 사람마다 다른 눈에 기준을 맞추는 과정을 따라갑니다.",
    tags: ["카메라", "눈 깜빡임", "얼굴 인식"],
    technologies: ["MediaPipe Face Landmarker", "MediaDevices API", "WebAssembly"],
    artwork: "eye",
    status: "published",
    publishedAt: "2026-12-30T22:00:00+09:00",
    bridge: "글에서 본 방법으로 진짜 내 눈을 읽는 공포 게임입니다. 몇 번째 밤까지 버틸 수 있을까요?",
  },
  {
    category: "tests",
    slug: "reaction-time",
    title: "반응속도 테스트",
    summary: "화면이 라임색으로 바뀌는 순간 누르세요. 다섯 번 재서 내 평균과 기복을 보여 줍니다.",
    tags: ["반응속도", "시간 측정", "감각"],
    technologies: ["requestAnimationFrame", "Pointer Events", "Web Audio API"],
    howTo: [
      "버저를 눌러 시작하고 화면이 어두워지면 기다리세요.",
      "화면이 라임색으로 바뀌는 순간 누르세요. 화면 어디를 눌러도 돼요.",
      "다섯 번 재면 결과가 나와요. 신호 전에 누르면 그 번은 다시 합니다.",
    ],
    artwork: "buzzer",
    status: "published",
    publishedAt: "2026-12-30T00:00:00+09:00",
    featuredOrder: 1,
    related: ["articles/browser-timing"],
    bridge: "방금 나온 기록에는 내 몸이 쓴 시간만 들어 있을까요? 화면과 마우스가 쓴 시간을 나눠 봅니다.",
  },
  {
    category: "games",
    slug: "sequence-memory",
    title: "별자리 기억",
    summary: "별이 켜지는 순서를 기억해 이어 보세요. 끝나면 이름이 붙은 나만의 별자리가 남습니다.",
    tags: ["기억력", "무작위", "소리"],
    technologies: ["SVG", "Web Audio API", "Canvas API"],
    howTo: [
      "별이 하나씩 켜지며 선을 그려요. 순서를 기억하세요.",
      "선이 사라지면 같은 순서로 별을 누르세요. 별마다 소리가 달라요.",
      "레벨마다 밤하늘과 순서가 새로 바뀌고 끝은 없어요. 기회는 세 번, 3레벨마다 하나씩 되찾아요.",
    ],
    artwork: "constellation",
    status: "published",
    publishedAt: "2026-12-30T18:00:00+09:00",
    featuredOrder: 2,
    related: ["articles/random-numbers"],
    bridge: "레벨마다 달라지는 별의 순서는 누가 정할까요? 게임에 쓴 코드로 무작위를 뽑는 법을 봅니다.",
  },
  {
    category: "articles",
    slug: "random-numbers",
    title: "컴퓨터는 무작위를 어떻게 뽑을까?",
    summary:
      "별자리 기억의 순서는 매번 새로 뽑습니다. 계산만 하는 컴퓨터가 예측하기 어려운 숫자를 만드는 방법을 살펴봅니다.",
    tags: ["무작위", "확률", "JavaScript"],
    technologies: ["Math.random", "Web Crypto API"],
    artwork: "dice",
    status: "published",
    publishedAt: "2026-12-30T18:00:00+09:00",
    bridge: "글에서 본 방법으로 순서를 뽑는 게임입니다. 새로 뽑은 순서를 몇 개까지 기억할 수 있을까요?",
  },
  {
    category: "articles",
    slug: "browser-timing",
    title: "브라우저는 0.1초를 어떻게 잴까?",
    summary:
      "반응속도 기록에는 화면과 마우스가 쓴 시간도 들어 있습니다. 브라우저의 시계와 프레임을 따라가 봅니다.",
    tags: ["시간 측정", "브라우저", "JavaScript"],
    technologies: ["Performance API", "requestAnimationFrame"],
    artwork: "frames",
    status: "published",
    publishedAt: "2026-12-30T00:00:00+09:00",
    bridge: "글에서 본 시계와 프레임으로 만든 테스트입니다. 내 반응은 몇 ms인지 재 보세요.",
  },
];
