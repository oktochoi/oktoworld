"use client";

import { useEffect } from "react";
import { Container } from "@/components/layout/container";
import { Button } from "@/components/ui/button";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <Container className="py-12 md:py-16">
      <h1 className="text-[22px] font-extrabold leading-tight">
        화면을 불러오지 못했어요
      </h1>
      <p className="mt-2 text-muted-foreground">
        다시 시도해도 같으면 잠시 뒤에 찾아와 주세요.
      </p>
      <Button onClick={reset} className="mt-8">
        다시 시도
      </Button>
    </Container>
  );
}
