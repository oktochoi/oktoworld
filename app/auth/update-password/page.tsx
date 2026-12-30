import type { Metadata } from "next";
import { UpdatePasswordForm } from "@/components/auth/update-password-form";

export const metadata: Metadata = { title: "새 비밀번호" };

export default function Page() {
  return <UpdatePasswordForm />;
}
