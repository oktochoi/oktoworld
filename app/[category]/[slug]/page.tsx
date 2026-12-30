import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Artwork } from "@/components/artwork";
import { Breadcrumb } from "@/components/content/breadcrumb";
import { ContentGrid, minutesLabel } from "@/components/content/content-card";
import { EmptyState } from "@/components/content/empty-state";
import { SectionHeader } from "@/components/content/section-header";
import { Container } from "@/components/layout/container";
import { bodies } from "@/content/bodies";
import { Runtime } from "@/features/runtimes";
import { contentKey, contentPath } from "@/lib/catalog/categories";
import {
  getEntry,
  getPublishedEntries,
  getRelatedEntries,
} from "@/lib/catalog/queries";
import type { ContentEntry } from "@/lib/catalog/types";
import { openGraphBase, site } from "@/lib/site";

type Props = { params: Promise<{ category: string; slug: string }> };

/** 등록되지 않은 주소에 빈 화면을 먼저 보내지 않고 실제 404로 응답한다. */
export const ensureStatic = "navigation";
export const instant = false;

export async function generateStaticParams() {
  const entries = await getPublishedEntries();
  return entries.map(({ category, slug }) => ({ category, slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { category, slug } = await params;
  const entry = await getEntry(category, slug);
  if (!entry) return {};

  const { title, summary: description, publishedAt, updatedAt } = entry;
  const url = contentPath(entry);
  return {
    title,
    description,
    keywords: entry.tags,
    alternates: { canonical: url },
    openGraph:
      entry.category === "articles"
        ? {
            ...openGraphBase,
            type: "article",
            title,
            description,
            url,
            publishedTime: publishedAt,
            modifiedTime: updatedAt,
          }
        : { ...openGraphBase, title, description, url },
  };
}

export default async function ContentPage({ params }: Props) {
  const { category, slug } = await params;
  const entry = await getEntry(category, slug);
  if (!entry) notFound();

  const loadBody = bodies[contentKey(entry)];
  if (!loadBody && !entry.sample) notFound();

  const Body = loadBody ? (await loadBody()).default : null;
  const related = await getRelatedEntries(entry);
  const isArticle = entry.category === "articles";

  return (
    <Container className="pt-4 md:pt-8">
      <article>
        <header className={isArticle ? "mx-auto max-w-prose" : undefined}>
          <Breadcrumb category={entry.category} />
          <h1 className="mt-2 text-[34px] font-extrabold leading-[1.2] md:text-5xl md:leading-[1.15]">
            {entry.title}
          </h1>
          <p className="mt-3 text-muted-foreground md:text-lg">
            {entry.summary}
          </p>
          {isArticle && <ArticleMeta entry={entry} />}
        </header>

        {isArticle ? (
          <div className="mx-auto mt-8 aspect-[3/2] max-w-prose overflow-hidden rounded-cover">
            <Artwork id={entry.artwork} className="size-full" />
          </div>
        ) : (
          <div className="mt-6">
            <Runtime contentKey={contentKey(entry)} />
          </div>
        )}

        <div className="mx-auto mt-10 max-w-prose md:mt-14">
          {Body ? (
            <Body />
          ) : (
            <EmptyState
              title="디자인 확인용 샘플이에요"
              description="개발 모드에서만 보이는 항목이라 본문과 실행 화면이 없어요."
            />
          )}
        </div>
      </article>

      {related.length > 0 && (
        <section
          aria-labelledby="related"
          className="mt-16 border-t border-ink pt-10 md:mt-20"
        >
          <SectionHeader
            id="related"
            title={isArticle ? "직접 해 보기" : "이어서 읽기"}
          />
          <ContentGrid entries={related} />
        </section>
      )}

      {isArticle && <ArticleJsonLd entry={entry} />}
    </Container>
  );
}

function ArticleMeta({ entry }: { entry: ContentEntry }) {
  const date = entry.updatedAt ?? entry.publishedAt;
  const label = new Intl.DateTimeFormat("ko-KR", {
    dateStyle: "long",
    timeZone: "Asia/Seoul",
  }).format(new Date(date));

  return (
    <p className="mt-4 flex gap-3 text-sm text-muted-foreground">
      <time dateTime={date}>
        {label}
        {entry.updatedAt && " 고침"}
      </time>
      <span>{minutesLabel(entry)}</span>
    </p>
  );
}

function ArticleJsonLd({ entry }: { entry: ContentEntry }) {
  const data = {
    "@context": "https://schema.org",
    "@type": "TechArticle",
    headline: entry.title,
    description: entry.summary,
    datePublished: entry.publishedAt,
    dateModified: entry.updatedAt ?? entry.publishedAt,
    inLanguage: "ko",
    url: new URL(contentPath(entry), site.url).href,
    publisher: { "@type": "Organization", name: site.name },
  };
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(data).replace(/</g, "\\u003c"),
      }}
    />
  );
}
