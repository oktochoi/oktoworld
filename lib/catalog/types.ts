export type CategoryId =
  | "games"
  | "tests"
  | "tools"
  | "ai"
  | "lab"
  | "articles";

export type ArtworkId =
  | "buzzer"
  | "frames"
  | "constellation"
  | "dice"
  | "corridor"
  | "eye"
  | "airport"
  | "overlap"
  | "suitcase"
  | "waiting"
  | "coins"
  | "ruleboard"
  | "dontscream"
  | "soundlevel"
  | "fourier"
  | "noisegate"
  | "hearingpath"
  | "earspace"
  | "timethief"
  | "inkhero"
  | "strokebody"
  | "fewerdots"
  | "masscenter"
  | "bouncers"
  | "puzzlelab"
  | "rewindtape"
  | "twolines"
  | "sightcone"
  | "searchgrid"
  | "isobox"
  | "laserescape"
  | "keypoints"
  | "capsule"
  | "jitter"
  | "posematch"
  | "between"
  | "nemesis"
  | "transition"
  | "levers"
  | "verdict"
  | "intercept"
  | "rivals"
  | "monitors"
  | "absent"
  | "schedule"
  | "tube"
  | "residue"
  | "hearing"
  | "echo"
  | "maze"
  | "ripples"
  | "beacon"
  | "grown"
  | "swamp"
  | "thousand"
  | "tape"
  | "impact"
  | "ticks"
  | "bounce"
  | "walker"
  | "generations"
  | "shortcut"
  | "peaks"
  | "muscles"
  | "twoways"
  | "gravity"
  | "orbits"
  | "integrators"
  | "quadtree"
  | "planet"
  | "sentinel"
  | "difference"
  | "flow"
  | "threshold"
  | "loops"
  | "faces"
  | "landmarks"
  | "vectors"
  | "browser"
  | "hue"
  | "wave";

/** "tests/reaction-time"처럼 카테고리와 slug를 묶은 고유 키. */
export type ContentKey = `${CategoryId}/${string}`;

/**
 * 콘텐츠 한 건의 메타데이터. docs/DATA.md의 contents 테이블과 같은 의미를 갖는다.
 * 본문과 실행 코드는 여기 두지 않고 content/bodies.ts, features/runtimes.tsx에서 연결한다.
 */
export interface ContentEntry {
  category: CategoryId;
  /** 발행 후 바꾸지 않는 영문 주소. */
  slug: string;
  title: string;
  summary: string;
  tags: string[];
  /** 실제로 쓴 기술. 상세 화면과 검색에 쓴다. */
  technologies: string[];
  /** 체험을 시작하기 전에 읽는 짧은 단계. 실행 화면 바로 위에 보인다. */
  howTo?: string[];
  artwork: ArtworkId;
  status: "draft" | "published" | "archived";
  /** ISO 8601. 이 시각이 지나야 공개된다. */
  publishedAt: string;
  updatedAt?: string;
  /** 읽는 데 걸리는 분. 화면에는 보이지 않고 검색엔진용 데이터에만 넣는다. */
  readingMinutes?: number;
  /** 작을수록 먼저 추천한다. 가장 작은 체험이 홈 대표 콘텐츠가 된다. */
  featuredOrder?: number;
  /** 한쪽에만 적으면 반대쪽에서도 관련 콘텐츠로 조회된다. */
  related?: ContentKey[];
  /** 짝이 되는 글이나 체험으로 이어 주는 한 문장. 아래쪽 연결 창에 보인다. */
  bridge?: string;
  /** 개발용 샘플 여부. 출시 데이터에는 쓰지 않는다. */
  sample?: boolean;
}
