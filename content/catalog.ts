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
