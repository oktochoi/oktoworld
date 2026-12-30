import type { Metadata } from "next";
import { Container } from "@/components/layout/container";
import { openGraphBase } from "@/lib/site";

/** 문의·약관처럼 글로만 된 안내 페이지의 공통 틀과 메타데이터. */
export function infoMetadata(
  path: string,
  title: string,
  description: string,
): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: { ...openGraphBase, title, description, url: path },
  };
}

export function InfoPage({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <Container className="pt-6 md:pt-8">
      <article className="max-w-prose">
        <h1 className="mb-6 text-[28px] font-extrabold leading-tight md:text-[34px]">
          {title}
        </h1>
        {children}
      </article>
    </Container>
  );
}
