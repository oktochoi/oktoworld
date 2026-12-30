"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { authErrorMessage } from "@/lib/auth/error-message";
import { createClient } from "@/lib/supabase/client";
import { AuthHeading, FormError, PasswordField } from "./form-parts";

export function UpdatePasswordForm() {
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();

  const handleUpdatePassword = async (
    e: React.SubmitEvent<HTMLFormElement>,
  ) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);

    try {
      const supabase = createClient();
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      router.push("/mypage");
    } catch (error: unknown) {
      setError(authErrorMessage(error));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <>
      <AuthHeading title="새 비밀번호" />
      <form onSubmit={handleUpdatePassword} className="grid gap-5">
        <PasswordField
          id="password"
          label="새 비밀번호"
          autoComplete="new-password"
          value={password}
          onValueChange={setPassword}
          aria-describedby="update-error"
        />
        <FormError id="update-error" message={error} />
        <Button type="submit" size="lg" disabled={isLoading}>
          {isLoading ? "저장하는 중" : "비밀번호 저장"}
        </Button>
      </form>
    </>
  );
}
