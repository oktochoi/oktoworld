/**
 * SNS 앱 안에서 열린 브라우저인지 본다. 이런 화면에는 주소창과 사이트 설정이 없고,
 * 앱이 카메라와 마이크를 막기도 한다. 막혔을 때의 안내에만 쓰고 기능을 미리 끄지 않는다.
 */
const APPS: [mark: RegExp, name: string][] = [
  [/Instagram/, "인스타그램"],
  [/Barcelona/, "스레드"],
  [/FBAN|FBAV|FB_IAB/, "페이스북"],
  [/musical_ly|trill_|BytedanceWebview|TikTok/i, "틱톡"],
  [/KAKAOTALK/i, "카카오톡"],
  [/NAVER\(inapp/i, "네이버 앱"],
  [/\bLine\//, "라인"],
];

/** 앱의 이름. 어느 앱인지 모르는 안드로이드 웹뷰는 "이 앱", 보통 브라우저면 null. */
export function inAppName(ua: string): string | null {
  return APPS.find(([mark]) => mark.test(ua))?.[1] ?? (/Android.*; wv\)/.test(ua) ? "이 앱" : null);
}

/** 장치를 열지 못한 오류만 고른다. 모델 내려받기나 3D 오류는 브라우저를 바꿀 일이 아니다. */
const DEVICE = ["denied", "unsupported", "no-camera", "missing", "busy", "failed"];

export function inAppHelp(device: "카메라" | "마이크", kind: string, ua = navigator.userAgent) {
  const app = inAppName(ua);
  if (!app || !DEVICE.includes(kind)) return null;
  const apple = /iPhone|iPad|iPod/.test(ua);
  const browser = apple ? "Safari" : "Chrome";
  // 메뉴의 이름과 자리는 앱 판마다 다르다. 확인한 카카오톡만 자세히 적는다.
  const menu =
    app !== "카카오톡"
      ? "앱 메뉴(⋯)에서 브라우저로 열기를 고르거나"
      : apple
        ? "공유 단추에서 Safari를 고르거나"
        : "아래쪽 더보기(⋮)에서 다른 브라우저로 열기를 고르거나";
  return {
    title: `${app} 안에서 ${device}를 켜지 못했어요`,
    text: `${browser}에서 열어 보세요. ${menu}, 주소를 복사해 ${browser}에 붙여 넣으면 돼요.`,
  };
}
