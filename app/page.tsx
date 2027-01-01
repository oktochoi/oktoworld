import type { Metadata } from "next";
import Link from "next/link";
import { CategoryGlyph } from "@/components/artwork/category-glyph";
import { ContentGrid } from "@/components/content/content-card";
import {
  CompanionBanner,
  FeaturedBanner,
} from "@/components/content/featured-banner";
import { JsonLd } from "@/components/content/json-ld";
import { RecentLinks } from "@/components/content/recent-links";
import { SearchBar } from "@/components/content/search-bar";
import { SectionHeader } from "@/components/content/section-header";
import { Container } from "@/components/layout/container";
import {
  categoryLabel,
  categoryPath,
  contentKey,
  contentPath,
  searchPath,
} from "@/lib/catalog/categories";
import {
  getActiveCategories,
  getHomeLayout,
  getPublishedEntries,
  getTopics,
} from "@/lib/catalog/queries";
import { site } from "@/lib/site";
import type { ContentEntry } from "@/lib/catalog/types";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { alternates: { canonical: "/" } };

export default async function HomePage() {
  const [layout, categories, topics, published] = await Promise.all([
    getHomeLayout(),
    getActiveCategories(),
    getTopics(),
    getPublishedEntries(),
  ]);
  const playable = published
    .filter(({ category }) => category !== "articles")
    .map((entry) => ({ key: contentKey(entry), href: contentPath(entry), title: entry.title }));

  return (
    <Container className="pt-5 md:pt-7">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "WebSite",
          name: site.name,
          alternateName: [site.nameKo, "OKTOWORLD"],
          url: site.url.href,
          description: site.description,
          inLanguage: "ko",
          publisher: {
            "@type": "Organization",
            name: site.name,
            url: site.url.href,
            logo: new URL("/oktoworld.png", site.url).href,
          },
        }}
      />
      <div className="flex flex-col gap-1 md:flex-row md:items-center md:justify-between">
        <h1 className="text-[22px] font-extrabold leading-tight md:text-[26px]">
          {site.message}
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
        <div
          className={cn(
            "mt-3 grid gap-4 md:mt-4",
            layout.companion && "lg:grid-cols-[1.9fr_1fr]",
          )}
        >
          <FeaturedBanner entry={layout.featured} />
          {layout.companion && <CompanionBanner entry={layout.companion} />}
        </div>
      )}

      <div className="mt-4 grid gap-x-6 gap-y-1 md:grid-cols-[minmax(0,360px)_1fr] md:items-center">
        <SearchBar />
        <RecentLinks entries={playable}>
          {topics.length > 0 && (
            <ul aria-label="주제로 찾기" className="flex flex-wrap gap-x-5">
              {topics.map((topic) => (
                <li key={topic}>
                  <Link
                    href={searchPath(topic)}
                    className="flex min-h-11 items-center text-[15px] text-muted-foreground underline-offset-4 hover:text-blue hover:underline"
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
        </RecentLinks>
      </div>

      <HomeSection id="all" title={
          layout.all.every(({ category }) => category === "articles")
            ? "원리를 읽는 글"
            : "둘러보기"
        } entries={layout.all} />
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
    <section aria-labelledby={id} className="mt-10 md:mt-12">
      <SectionHeader id={id} title={title} href={href} />
      <ContentGrid entries={entries} />
    </section>
  );
}
