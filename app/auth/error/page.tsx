import type { Metadata } from "next";
import Link from "next/link";
import { AuthHeading } from "@/components/auth/form-parts";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "인증하지 못했어요" };

export default function Page() {
  return (
    <>
      <AuthHeading
        title="인증하지 못했어요"
        description="링크가 만료됐거나 이미 사용한 링크예요. 로그인해 보고, 안 되면 메일을 다시 받아 주세요."
      />
      <div className="flex flex-wrap gap-3">
        <Button asChild>
          <Link href="/auth/login">로그인</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/auth/forgot-password">비밀번호 재설정</Link>
        </Button>
      </div>
    </>
  );
}
