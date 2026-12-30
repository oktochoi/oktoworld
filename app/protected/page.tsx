import { redirect } from "next/navigation";

/** 이미 발송된 가입 인증 메일이 이 주소로 돌아온다. 계정 화면은 /mypage다. */
export default function ProtectedPage() {
  redirect("/mypage");
}
