import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

/** 서명을 검증한 로그인 정보를 돌려준다. 로그인하지 않았으면 로그인 화면으로 보낸다. */
export async function requireUser(): Promise<{ id: string; email: string }> {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data?.claims) redirect("/auth/login");
  return { id: data.claims.sub, email: String(data.claims.email ?? "") };
}

/** 운영자 목록은 서버 환경변수에만 둔다. 비어 있으면 아무도 운영자가 아니다. */
export function isAdmin(userId: string): boolean {
  const ids = (process.env.ADMIN_USER_IDS ?? "")
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean);
  return ids.includes(userId);
}
