import type { Metadata } from "next";
import Link from "next/link";
import { CategoryGlyph } from "@/components/artwork/category-glyph";
import { ContentGrid } from "@/components/content/content-card";
import { FeaturedBanner } from "@/components/content/featured-banner";
import { SearchBar } from "@/components/content/search-bar";
import { SectionHeader } from "@/components/content/section-header";
import { Container } from "@/components/layout/container";
import {
  categoryLabel,
  categoryPath,
  searchPath,
} from "@/lib/catalog/categories";
import {
  getActiveCategories,
  getHomeLayout,
  getTopics,
} from "@/lib/catalog/queries";
import type { ContentEntry } from "@/lib/catalog/types";

export const metadata: Metadata = { alternates: { canonical: "/" } };

export default async function HomePage() {
  const [layout, categories, topics] = await Promise.all([
    getHomeLayout(),
    getActiveCategories(),
    getTopics(),
  ]);

  return (
    <Container className="pt-8 md:pt-12">
      <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
        <h1 className="text-[32px] font-extrabold leading-[1.2] md:text-[40px]">
          눌러 보면
          <br className="md:hidden" /> 원리가 궁금해집니다
        </h1>
        <nav aria-label="카테고리 둘러보기">
          <ul className="-mx-1 flex flex-wrap gap-x-5">
            {categories.map(({ id, label, count }) => (
              <li key={id}>
                <Link
                  href={categoryPath(id)}
                  className="group flex min-h-11 items-center gap-2 px-1 font-semibold"
                >
                  <CategoryGlyph id={id} className="size-[18px] text-blue" />
                  <span className="decoration-2 underline-offset-4 group-hover:underline">
                    {label}
                  </span>
                  <span className="font-normal tabular-nums text-muted-foreground">
                    <span className="sr-only">콘텐츠 </span>
                    {count}
                    <span className="sr-only">개</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>

      {layout.featured && (
        <div className="mt-6 md:mt-8">
          <FeaturedBanner entry={layout.featured} />
        </div>
      )}

      <div className="mt-6 grid gap-x-8 gap-y-2 md:grid-cols-[minmax(0,440px)_1fr] md:items-center">
        <SearchBar />
        {topics.length > 0 && (
          <ul aria-label="주제로 찾기" className="flex flex-wrap gap-x-5">
            {topics.map((topic) => (
              <li key={topic}>
                <Link
                  href={searchPath(topic)}
                  className="flex min-h-11 min-w-11 items-center text-muted-foreground underline-offset-4 hover:text-blue hover:underline"
                >
                  <span aria-hidden="true" className="mr-0.5 text-blue">
                    #
                  </span>
                  {topic}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>

      <HomeSection id="recommended" title="추천" entries={layout.recommended} />
      <HomeSection id="fresh" title="새로 나왔어요" entries={layout.fresh} />
      {layout.byCategory.map(({ category, entries }) => (
        <HomeSection
          key={category}
          id={category}
          title={categoryLabel(category)}
          href={categoryPath(category)}
          entries={entries}
        />
      ))}
      <HomeSection
        id="articles"
        title="원리를 읽는 글"
        href={categoryPath("articles")}
        entries={layout.articles}
      />
    </Container>
  );
}

function HomeSection({
  id,
  title,
  href,
  entries,
}: {
  id: string;
  title: string;
  href?: string;
  entries: ContentEntry[];
}) {
  if (entries.length === 0) return null;

  return (
    <section aria-labelledby={id} className="mt-16 md:mt-20">
      <SectionHeader id={id} title={title} href={href} />
      <ContentGrid entries={entries} />
    </section>
  );
}
