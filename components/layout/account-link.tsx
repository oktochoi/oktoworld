"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";

const SESSION_COOKIE = /(?:^|;\s*)sb-[^=;]+-auth-token(?:\.0)?=/;

const subscribe = () => () => {};
const hasSessionCookie = () => SESSION_COOKIE.test(document.cookie);

/**
 * 세션 쿠키가 있는지만 보고 링크를 고른다. 공통 헤더에서 Supabase 라이브러리나
 * 회원 조회를 부르지 않기 위해서다. 실제 로그인 확인은 /mypage 서버에서 한다.
 */
export function AccountLink({ className }: { className?: string }) {
  usePathname(); // 로그인·로그아웃 뒤 이동하면 쿠키를 다시 읽는다.
  const signedIn = useSyncExternalStore(
    subscribe,
    hasSessionCookie,
    () => false,
  );

  return (
    <Link
      href={signedIn ? "/mypage" : "/auth/login"}
      prefetch={false} // 공개 화면에서 로그인용 Supabase 코드를 미리 받지 않는다.
      className={className}
    >
      {signedIn ? "내 정보" : "로그인"}
    </Link>
  );
}
