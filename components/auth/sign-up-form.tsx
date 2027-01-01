"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { authErrorMessage } from "@/lib/auth/error-message";
import { createClient } from "@/lib/supabase/client";
import { track } from "@/lib/track";
import { AuthHeading, Field, FormError, PasswordField } from "./form-parts";

export function SignUpForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [repeatPassword, setRepeatPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();

  const handleSignUp = async (e: React.SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);

    if (password !== repeatPassword) {
      setError("비밀번호 두 개가 서로 달라요.");
      return;
    }

    setIsLoading(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          // 기존 허용 목록과 어긋나지 않게 스타터의 경로를 유지한다. /mypage로 이어진다.
          emailRedirectTo: `${window.location.origin}/protected`,
        },
      });
      if (error) throw error;
      // 이미 있는 주소로 가입하면 Supabase가 빈 identities를 돌려준다. 그때는 세지 않는다.
      if (data.user?.identities?.length) track("sign_up", { method: "email" });
      router.push("/auth/sign-up-success");
    } catch (error: unknown) {
      setError(authErrorMessage(error));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <>
      <AuthHeading
        title="회원가입"
        description="이메일로 인증 링크를 보내 드려요."
      />
      <form onSubmit={handleSignUp} className="grid gap-5">
        <Field
          id="email"
          label="이메일"
          type="email"
          autoComplete="email"
          value={email}
          onValueChange={setEmail}
          aria-describedby="sign-up-error"
        />
        <PasswordField
          id="password"
          label="비밀번호"
          autoComplete="new-password"
          value={password}
          onValueChange={setPassword}
          aria-describedby="sign-up-error"
        />
        <PasswordField
          id="repeat-password"
          label="비밀번호 확인"
          autoComplete="new-password"
          value={repeatPassword}
          onValueChange={setRepeatPassword}
          aria-describedby="sign-up-error"
        />
        <FormError id="sign-up-error" message={error} />
        <p className="text-sm text-muted-foreground">
          만 14세 이상만 가입할 수 있어요. 가입하면{" "}
          <Link href="/terms" className="text-blue underline">
            이용약관
          </Link>
          에 동의하는 것으로 봅니다. 수집하는 정보는{" "}
          <Link href="/privacy" className="text-blue underline">
            개인정보처리방침
          </Link>
          에 있어요.
        </p>
        <Button type="submit" size="lg" disabled={isLoading}>
          {isLoading ? "가입하는 중" : "가입하기"}
        </Button>
      </form>
      <Button asChild variant="link" className="mt-4 px-0">
        <Link href="/auth/login">이미 계정이 있어요</Link>
      </Button>
    </>
  );
}
