import type { Metadata } from "next";
import { ForgotPasswordForm } from "@/components/auth/forgot-password-form";

export const metadata: Metadata = { title: "비밀번호 재설정" };

export default function Page() {
  return <ForgotPasswordForm />;
}
