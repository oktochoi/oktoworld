/**
 * SNS에 적는 짧은 주소. next.config.ts가 읽어 원래 주소로 보낸다.
 * /ig는 홈, /ig/blink는 게임으로 가며 어디서 왔는지(UTM)를 붙인다.
 * 주소에 함께 적은 다른 값(utm_campaign, 도전장 등)은 그대로 넘어간다.
 */
export const CHANNELS = { ig: "instagram", tt: "tiktok", yt: "youtube" } as const;

/** 짧은 이름과 콘텐츠. 이미 퍼진 이름은 지우거나 다른 곳으로 돌리지 않는다. */
export const SHORT_NAMES = {
  "09": "games/night-shift",
  blink: "games/dont-blink",
  scream: "games/dont-scream",
  ink: "games/ink-hero",
  thief: "games/time-thief",
  laser: "games/laser-escape",
  airport: "games/airport-security",
  nemesis: "games/nemesis",
  echo: "games/echo",
  maze: "games/maze",
  move: "games/dont-move",
  stars: "games/sequence-memory",
  face: "ai/face-match",
  reaction: "tests/reaction-time",
  evolution: "lab/evolution",
  gravity: "lab/gravity",
} as const;

/** 채널 없이 쓰는 이름. 사이트의 첫 단계 주소를 차지하므로 꼭 필요한 것만 둔다. */
const ALONE = ["09", "blink"] as const;

const from = (source: string) => `utm_source=${source}&utm_medium=social`;

export function shortLinks() {
  // 나중에 바꿀 수 있게 브라우저가 기억하지 않는 이동(307)을 쓴다.
  const permanent = false;
  return [
    ...Object.entries(CHANNELS).flatMap(([short, source]) => [
      { source: `/${short}`, destination: `/?${from(source)}`, permanent },
      ...Object.entries(SHORT_NAMES).map(([name, path]) => ({
        source: `/${short}/${name}`,
        destination: `/${path}?${from(source)}`,
        permanent,
      })),
    ]),
    ...ALONE.flatMap((name) => [
      // 직접 적은 utm_source가 있으면 덮지 않는다.
      {
        source: `/${name}`,
        has: [{ type: "query" as const, key: "utm_source" }],
        destination: `/${SHORT_NAMES[name]}`,
        permanent,
      },
      { source: `/${name}`, destination: `/${SHORT_NAMES[name]}?${from("short_link")}`, permanent },
    ]),
  ];
}

/** 놀던 사람이 보낸 주소에 표시를 남긴다. 도전장에 담긴 값과 # 뒤는 건드리지 않는다. */
export function shareLink(link: string) {
  const [base, hash] = link.split("#", 2);
  return `${base}${base.includes("?") ? "&" : "?"}${from("share")}${hash === undefined ? "" : `#${hash}`}`;
}
