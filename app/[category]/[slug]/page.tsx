import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Artwork } from "@/components/artwork";
import { Breadcrumb } from "@/components/content/breadcrumb";
import { Connections } from "@/components/content/connection-panel";
import { ContentGrid } from "@/components/content/content-card";
import { EmptyState } from "@/components/content/empty-state";
import { JsonLd } from "@/components/content/json-ld";
import { ReadingGuide } from "@/components/content/reading-guide";
import { SectionHeader } from "@/components/content/section-header";
import { TrackView } from "@/components/content/track-view";
import { Container } from "@/components/layout/container";
import { bodies } from "@/content/bodies";
import { GameShell, OpenStage } from "@/features/games/shell";
import { Runtime } from "@/features/runtimes";
import { contentKey, contentPath } from "@/lib/catalog/categories";
import {
  getEntry,
  getNextContent,
  getPublishedEntries,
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
  const { pairs, more } = await getNextContent(entry);
  const isArticle = entry.category === "articles";

  return (
    <Container className={isArticle ? "pt-2 md:pt-4" : "pt-0 md:pt-1"}>
      <TrackView id={contentKey(entry)} name={entry.title} category={entry.category} theme={entry.tags[0]} />
      <article>
        <header className={isArticle ? "mx-auto max-w-prose" : undefined}>
          <Breadcrumb category={entry.category} />
          <div className="flex items-center justify-between gap-3">
          <h1 className={isArticle ? "text-[28px] font-extrabold leading-tight md:text-[34px]" : "text-[23px] font-extrabold leading-tight md:text-[28px]"}>
            {entry.title}
          </h1>
            {!isArticle && <OpenStage />}
          </div>
          {entry.howTo ? (
            <HowTo steps={entry.howTo} />
          ) : (
            <p className="mt-2 text-muted-foreground">{entry.summary}</p>
          )}
          {isArticle && <ArticleMeta entry={entry} />}
        </header>

        {isArticle ? (
          <div className="mx-auto mt-6 aspect-[2/1] max-w-prose overflow-hidden rounded-cover">
            <Artwork id={entry.artwork} className="size-full" />
          </div>
        ) : (
          <div className="mt-3">
            <GameShell id={contentKey(entry)}>
              <Runtime contentKey={contentKey(entry)} />
            </GameShell>
            <div data-next="pair">
              <Connections from={entry} to={pairs} className="mt-4" />
            </div>
          </div>
        )}

        <div id="body" className="relative mx-auto mt-8 max-w-prose md:mt-10">
          {isArticle && Body && <ReadingGuide bodyId="body" />}
          {Body ? (
            <Body />
          ) : (
            <EmptyState
              title="디자인 확인용 샘플이에요"
              description="개발 모드에서만 보이는 항목이라 본문과 실행 화면이 없어요."
            />
          )}
          {entry.technologies.length > 0 && (
            <p className="mt-10 border-t pt-4 text-sm text-muted-foreground">
              사용한 기술: {entry.technologies.join(", ")}
            </p>
          )}
        </div>
        {isArticle && (
          <div data-next="pair">
            <Connections
              from={entry}
              to={pairs}
              className="mx-auto mt-8 max-w-prose"
            />
          </div>
        )}
      </article>

      {more.length > 0 && (
        <section
          aria-labelledby="more"
          data-next="more"
          className="mt-12 border-t border-ink pt-6"
        >
          <SectionHeader id="more" title="다른 콘텐츠" />
          <ContentGrid entries={more} />
        </section>
      )}

      {isArticle ? <ArticleJsonLd entry={entry} /> : <AppJsonLd entry={entry} />}
    </Container>
  );
}

/** 게임을 시작하기 전에 규칙부터 읽을 수 있게 실행 화면 위에 둔다. */
function HowTo({ steps }: { steps: string[] }) {
  return (
    <section aria-labelledby="how-to" className="mt-1.5 md:mt-2">
      <h2 id="how-to" className="sr-only">
        하는 방법
      </h2>
      <ol className="grid gap-x-8 gap-y-1 text-[14px] leading-[1.4] md:grid-cols-3 md:text-[15px]">
        {steps.map((step, index) => (
          <li key={step} className="flex gap-2">
            <span
              aria-hidden="true"
              className="w-3.5 shrink-0 text-lg font-extrabold leading-[1.1] text-blue"
            >
              {index + 1}
            </span>
            <span>{step}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

function ArticleMeta({ entry }: { entry: ContentEntry }) {
  const date = entry.updatedAt ?? entry.publishedAt;
  const label = new Intl.DateTimeFormat("ko-KR", {
    dateStyle: "long",
    timeZone: "Asia/Seoul",
  }).format(new Date(date));

  return (
    <p className="mt-2 text-sm text-muted-foreground">
      <time dateTime={date}>
        {label}
        {entry.updatedAt && " 고침"}
      </time>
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
    mainEntityOfPage: new URL(contentPath(entry), site.url).href,
    image: new URL(`${contentPath(entry)}/opengraph-image`, site.url).href,
    keywords: entry.tags.join(", "),
    // 화면에는 읽는 시간을 적지 않고 검색엔진에만 알린다.
    ...(entry.readingMinutes && { timeRequired: `PT${entry.readingMinutes}M` }),
    author: { "@type": "Person", name: site.operator.name },
    publisher: { "@type": "Organization", name: site.name },
  };
  return <JsonLd data={data} />;
}

/** 체험은 설치 없이 무료로 쓰는 웹 앱으로 알린다. */
function AppJsonLd({ entry }: { entry: ContentEntry }) {
  const data = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: entry.title,
    description: entry.summary,
    url: new URL(contentPath(entry), site.url).href,
    applicationCategory:
      entry.category === "games" ? "GameApplication" : "EntertainmentApplication",
    operatingSystem: "Any",
    inLanguage: "ko",
    image: new URL(`${contentPath(entry)}/opengraph-image`, site.url).href,
    offers: { "@type": "Offer", price: 0, priceCurrency: "KRW" },
    publisher: { "@type": "Organization", name: site.name },
  };
  return <JsonLd data={data} />;
}
