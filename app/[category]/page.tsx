import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ContentGrid } from "@/components/content/content-card";
import { EmptyState } from "@/components/content/empty-state";
import { Container } from "@/components/layout/container";
import { Button } from "@/components/ui/button";
import {
  CATEGORIES,
  categoryPath,
  findCategory,
} from "@/lib/catalog/categories";
import { getEntriesByCategory } from "@/lib/catalog/queries";
import { openGraphBase } from "@/lib/site";

type Props = { params: Promise<{ category: string }> };

/** 등록되지 않은 주소에 빈 화면을 먼저 보내지 않고 실제 404로 응답한다. */
export const ensureStatic = "navigation";
export const instant = false;

export function generateStaticParams() {
  return CATEGORIES.map(({ id }) => ({ category: id }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const category = findCategory((await params).category);
  if (!category) return {};
  const entries = await getEntriesByCategory(category.id);

  return {
    title: category.label,
    description: category.description,
    alternates: { canonical: categoryPath(category.id) },
    openGraph: {
      ...openGraphBase,
      title: category.label,
      description: category.description,
      url: categoryPath(category.id),
    },
    robots: entries.length === 0 ? { index: false } : undefined,
  };
}

export default async function CategoryPage({ params }: Props) {
  const category = findCategory((await params).category);
  if (!category) notFound();
  const entries = await getEntriesByCategory(category.id);

  return (
    <Container className="pt-10 md:pt-14">
      <h1 className="text-4xl font-extrabold leading-tight md:text-5xl">
        {category.label}
      </h1>
      <p className="mt-3 text-muted-foreground md:text-lg">
        {category.description}
      </p>
      <div className="mt-10">
        {entries.length > 0 ? (
          <ContentGrid entries={entries} headingLevel="h2" />
        ) : (
          <EmptyState
            title={`공개한 ${category.label} 콘텐츠가 아직 없어요`}
            description="지금 해 볼 수 있는 다른 콘텐츠를 둘러보세요."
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
