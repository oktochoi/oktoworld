import type { Metadata } from "next";
import Link from "next/link";
import { Container } from "@/components/layout/container";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "페이지를 찾을 수 없어요" };

export default function NotFound() {
  return (
    <Container className="py-20 md:py-28">
      <p className="text-[88px] font-extrabold leading-none tracking-tighter text-blue md:text-[136px]">
        404
      </p>
      <h1 className="mt-6 text-[28px] font-extrabold leading-tight">
        이 주소에는 아무것도 없어요
      </h1>
      <p className="mt-2 text-muted-foreground">
        주소가 바뀌었거나 공개가 끝난 콘텐츠일 수 있어요.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Button asChild>
          <Link href="/">홈으로 가기</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/search">검색하기</Link>
        </Button>
      </div>
    </Container>
  );
}
