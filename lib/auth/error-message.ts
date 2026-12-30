import { hasEnvVars } from "@/lib/utils";

const MESSAGES: Record<string, string> = {
  invalid_credentials: "이메일이나 비밀번호가 맞지 않아요.",
  email_not_confirmed: "이메일 인증이 끝나지 않았어요. 받은 메일의 링크를 눌러 주세요.",
  user_already_exists: "이미 가입한 이메일이에요. 로그인해 주세요.",
  email_exists: "이미 가입한 이메일이에요. 로그인해 주세요.",
  email_address_invalid: "사용할 수 없는 이메일 주소예요.",
  weak_password: "비밀번호가 너무 약해요. 더 길게 만들어 주세요.",
  same_password: "지금 쓰는 비밀번호와 다르게 정해 주세요.",
  over_email_send_rate_limit: "메일을 너무 자주 보냈어요. 잠시 뒤에 다시 시도해 주세요.",
  over_request_rate_limit: "요청이 너무 많아요. 잠시 뒤에 다시 시도해 주세요.",
  session_not_found: "재설정 링크가 만료됐어요. 메일을 다시 받아 주세요.",
};

/** Supabase Auth 오류 코드를 사용자가 할 일로 바꾼다. 원문은 노출하지 않는다. */
export function authErrorMessage(error: unknown): string {
  if (!hasEnvVars) return "계정 서버가 아직 연결되지 않았어요.";
  if (error instanceof Error && error.name === "AuthSessionMissingError") {
    return MESSAGES.session_not_found;
  }
  const code =
    typeof error === "object" && error !== null && "code" in error
      ? String(error.code)
      : "";
  return MESSAGES[code] ?? "처리하지 못했어요. 잠시 뒤에 다시 시도해 주세요.";
}
