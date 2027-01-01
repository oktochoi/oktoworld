"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { authErrorMessage } from "@/lib/auth/error-message";
import { createClient } from "@/lib/supabase/client";
import { track } from "@/lib/track";
import { AuthHeading, Field, FormError, PasswordField } from "./form-parts";

export function LoginForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();

  const handleLogin = async (e: React.SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);

    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (error) throw error;
      track("login", { method: "email" });
      router.push("/mypage");
    } catch (error: unknown) {
      setError(authErrorMessage(error));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <>
      <AuthHeading
        title="로그인"
        description="콘텐츠는 로그인하지 않아도 모두 쓸 수 있어요."
      />
      <form onSubmit={handleLogin} className="grid gap-5">
        <Field
          id="email"
          label="이메일"
          type="email"
          autoComplete="email"
          value={email}
          onValueChange={setEmail}
          aria-invalid={Boolean(error)}
          aria-describedby="login-error"
        />
        <PasswordField
          id="password"
          label="비밀번호"
          autoComplete="current-password"
          value={password}
          onValueChange={setPassword}
          aria-invalid={Boolean(error)}
          aria-describedby="login-error"
        />
        <FormError id="login-error" message={error} />
        <Button type="submit" size="lg" disabled={isLoading}>
          {isLoading ? "로그인하는 중" : "로그인"}
        </Button>
      </form>
      <div className="mt-4 flex flex-wrap justify-between gap-x-6">
        <Button asChild variant="link" className="px-0">
          <Link href="/auth/sign-up">회원가입</Link>
        </Button>
        <Button asChild variant="link" className="px-0">
          <Link href="/auth/forgot-password">비밀번호 재설정</Link>
        </Button>
      </div>
    </>
  );
}
