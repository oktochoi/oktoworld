import type { Metadata } from "next";
import Link from "next/link";
import { AuthHeading } from "@/components/auth/form-parts";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "메일을 확인하세요" };

export default function Page() {
  return (
    <>
      <AuthHeading
        title="메일을 확인하세요"
        description="받은 메일의 링크를 누르면 가입이 끝나요. 보이지 않으면 스팸함도 확인해 주세요."
      />
      <Button asChild variant="outline">
        <Link href="/">홈으로 가기</Link>
      </Button>
    </>
  );
}
