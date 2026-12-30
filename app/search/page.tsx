import type { Metadata } from "next";
import { Suspense } from "react";
import { Container } from "@/components/layout/container";
import { Skeleton } from "@/components/ui/skeleton";
import { SearchExplorer } from "@/features/search/search-explorer";
import { getActiveCategories, getSearchIndex } from "@/lib/catalog/queries";

export const metadata: Metadata = {
  title: "검색",
  robots: { index: false },
};

export default async function SearchPage() {
  const [items, categories] = await Promise.all([
    getSearchIndex(),
    getActiveCategories(),
  ]);

  return (
    <Container className="pt-6 md:pt-8">
      <h1 className="text-[28px] font-extrabold leading-tight">
        검색
      </h1>
      <div className="mt-4">
        <Suspense fallback={<SearchSkeleton />}>
          <SearchExplorer
            items={items}
            categories={categories.map(({ id, label }) => ({ id, label }))}
          />
        </Suspense>
      </div>
    </Container>
  );
}

function SearchSkeleton() {
  return (
    <div>
      <span className="sr-only">검색 화면을 불러오는 중</span>
      <Skeleton className="h-12" />
      <Skeleton className="mt-4 h-11 w-60" />
      <Skeleton className="mt-6 h-16" />
      <Skeleton className="mt-3 h-16" />
    </div>
  );
}
