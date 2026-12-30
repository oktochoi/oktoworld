import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { LogoutButton } from "@/components/auth/logout-button";
import { EmptyState } from "@/components/content/empty-state";
import { Container } from "@/components/layout/container";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { requireUser } from "@/lib/auth/session";
import { hasEnvVars } from "@/lib/utils";

export const metadata: Metadata = {
  title: "내 정보",
  robots: { index: false },
};

export default function MyPage() {
  return (
    <Container className="pt-10 md:pt-14">
      <h1 className="text-4xl font-extrabold leading-tight md:text-5xl">
        내 정보
      </h1>
      <div className="mt-8">
        {hasEnvVars ? (
          <Suspense fallback={<Skeleton className="h-40" />}>
            <Account />
          </Suspense>
        ) : (
          <EmptyState
            title="계정 서버가 아직 연결되지 않았어요"
            description="콘텐츠는 로그인하지 않아도 모두 쓸 수 있어요."
          >
            <Button asChild>
              <Link href="/">홈으로 가기</Link>
            </Button>
          </EmptyState>
        )}
      </div>
    </Container>
  );
}

async function Account() {
  const { email } = await requireUser();

  return (
    <div className="border-t border-ink pt-6">
      <dl>
        <dt className="text-sm text-muted-foreground">이메일</dt>
        <dd className="text-[21px] font-bold">{email}</dd>
      </dl>
      <div className="mt-8 flex flex-wrap gap-3">
        <Button asChild variant="outline">
          <Link href="/auth/update-password">비밀번호 바꾸기</Link>
        </Button>
        <LogoutButton />
      </div>
    </div>
  );
}
