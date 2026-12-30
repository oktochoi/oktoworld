"use client";

import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { authErrorMessage } from "@/lib/auth/error-message";
import { createClient } from "@/lib/supabase/client";
import { AuthHeading, Field, FormError } from "./form-parts";

export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const handleForgotPassword = async (
    e: React.SubmitEvent<HTMLFormElement>,
  ) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);

    try {
      const supabase = createClient();
      // 이 주소는 Supabase 대시보드의 리디렉션 허용 목록에 있어야 한다.
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/auth/update-password`,
      });
      if (error) throw error;
      setSuccess(true);
    } catch (error: unknown) {
      setError(authErrorMessage(error));
    } finally {
      setIsLoading(false);
    }
  };

  if (success) {
    return (
      <div role="status">
        <AuthHeading
          title="메일을 확인하세요"
          description="가입한 이메일이라면 비밀번호를 바꿀 수 있는 링크가 도착해요."
        />
        <Button asChild variant="outline">
          <Link href="/auth/login">로그인으로 돌아가기</Link>
        </Button>
      </div>
    );
  }

  return (
    <>
      <AuthHeading
        title="비밀번호 재설정"
        description="가입한 이메일로 재설정 링크를 보내 드려요."
      />
      <form onSubmit={handleForgotPassword} className="grid gap-5">
        <Field
          id="email"
          label="이메일"
          type="email"
          autoComplete="email"
          value={email}
          onValueChange={setEmail}
          aria-describedby="forgot-error"
        />
        <FormError id="forgot-error" message={error} />
        <Button type="submit" size="lg" disabled={isLoading}>
          {isLoading ? "보내는 중" : "재설정 메일 받기"}
        </Button>
      </form>
      <Button asChild variant="link" className="mt-4 px-0">
        <Link href="/auth/login">로그인으로 돌아가기</Link>
      </Button>
    </>
  );
}
