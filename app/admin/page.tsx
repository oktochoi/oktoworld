import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Container } from "@/components/layout/container";
import { Skeleton } from "@/components/ui/skeleton";
import { isAdmin, requireUser } from "@/lib/auth/session";
import { categoryLabel, contentPath } from "@/lib/catalog/categories";
import { getPublishedEntries } from "@/lib/catalog/queries";
import { hasEnvVars } from "@/lib/utils";

export const metadata: Metadata = { title: "운영", robots: { index: false } };

export default function AdminPage() {
  return (
    <Container className="pt-6 md:pt-8">
      <Suspense fallback={<Skeleton className="h-60" />}>
        <PublishedList />
      </Suspense>
    </Container>
  );
}

/** 권한 확인을 통과한 뒤에만 그린다. 운영자가 아니면 없는 주소처럼 보인다. */
async function PublishedList() {
  if (!hasEnvVars) notFound();
  const user = await requireUser();
  if (!isAdmin(user.id)) notFound();

  const entries = await getPublishedEntries();
  return (
    <>
      <h1 className="text-[28px] font-extrabold leading-tight">운영</h1>
      <p className="mt-3 text-muted-foreground">
        공개 중인 콘텐츠 {entries.length}개입니다. 수정은 content/catalog.ts에서
        합니다.
      </p>
      <ul className="mt-8 border-t border-ink">
        {entries.map((entry) => (
          <li
            key={contentPath(entry)}
            className="flex flex-wrap items-center gap-x-4 border-b py-3"
          >
            <span className="text-sm font-semibold text-blue">
              {categoryLabel(entry.category)}
            </span>
            <Link
              href={contentPath(entry)}
              className="flex min-h-11 items-center font-semibold hover:underline"
            >
              {entry.title}
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
