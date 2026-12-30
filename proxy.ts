import { updateSession } from "@/lib/supabase/proxy";
import { type NextRequest } from "next/server";

export async function proxy(request: NextRequest) {
  return await updateSession(request);
}

/**
 * 세션 갱신과 로그인 확인은 계정 경로에서만 실행한다.
 * 공개 콘텐츠는 로그인 없이 열려야 하고 정적 캐시로 응답해야 한다.
 */
export const config = {
  matcher: [
    "/auth/:path*",
    "/mypage/:path*",
    "/admin/:path*",
    "/protected/:path*",
  ],
};
