import type { Metadata } from "next";
import Link from "next/link";
import { Container } from "@/components/layout/container";
import { INFO_PAGES, openGraphBase } from "@/lib/site";
import { cn } from "@/lib/utils";

/** 소개·문의·약관 같은 안내 페이지의 공통 틀과 메타데이터. */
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

export interface InfoSection {
  /** 목차에서 이동하는 위치. */
  id: string;
  title: string;
  body: React.ReactNode;
}

export function InfoPage({
  path,
  title,
  lead,
  highlights = [],
  sections,
  effectiveDate,
}: {
  path: string;
  title: string;
  lead: React.ReactNode;
  /** 끝까지 읽지 않아도 알아야 하는 내용. */
  highlights?: { title: string; body: string }[];
  sections: InfoSection[];
  effectiveDate?: string;
}) {
  return (
    <Container className="pt-3 md:pt-5">
      <InfoNav current={path} />

      <header className="mt-5 max-w-prose md:mt-7">
        <h1 className="text-[28px] font-extrabold leading-tight md:text-[34px]">
          {title}
        </h1>
        <p className="mt-2 leading-relaxed">{lead}</p>
        {effectiveDate && (
          <p className="mt-1 text-sm text-muted-foreground">
            시행일 {effectiveDate}
          </p>
        )}
      </header>

      {highlights.length > 0 && (
        <section
          aria-labelledby="highlights"
          className="mt-6 rounded-panel bg-lilac p-5 md:p-7"
        >
          <h2 id="highlights" className="text-lg font-extrabold">
            먼저 알아 두세요
          </h2>
          <dl className="mt-3 grid gap-x-8 gap-y-4 sm:grid-cols-2 lg:grid-cols-4">
            {highlights.map((item) => (
              <div key={item.title}>
                <dt className="font-bold leading-snug">{item.title}</dt>
                <dd className="mt-1 text-[15px] leading-normal text-ink/80">
                  {item.body}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      {sections.length < 4 ? (
        // 짧은 페이지는 목차 없이 첫 항목과 나머지를 나란히 둔다.
        <div className="mt-7 grid gap-x-12 gap-y-9 lg:grid-cols-[1.15fr_1fr]">
          <Section {...sections[0]} />
          <div className="min-w-0 space-y-9">
            {sections.slice(1).map((section) => (
              <Section key={section.id} {...section} />
            ))}
          </div>
        </div>
      ) : (
        <div className="mt-8 grid gap-x-12 gap-y-6 lg:grid-cols-[230px_minmax(0,720px)]">
          <nav aria-label="목차" className="lg:sticky lg:top-24 lg:self-start">
            <details className="rounded-cover border border-ink/25 lg:hidden">
              <summary className="flex min-h-11 cursor-pointer items-center px-4 font-semibold">
                목차 {sections.length}개
              </summary>
              <SectionLinks sections={sections} className="px-4 pb-2" />
            </details>
            <SectionLinks sections={sections} className="hidden lg:block" />
          </nav>
          <div className="min-w-0 space-y-9">
            {sections.map((section) => (
              <Section key={section.id} {...section} />
            ))}
          </div>
        </div>
      )}
    </Container>
  );
}

export function InfoNav({ current }: { current: string }) {
  return (
    <nav aria-label="안내 페이지" className="border-b">
      <ul className="-mb-px flex flex-wrap gap-x-5">
        {INFO_PAGES.map(({ href, label }) => (
          <li key={href}>
            <Link
              href={href}
              aria-current={href === current ? "page" : undefined}
              className={cn(
                "flex min-h-11 min-w-11 items-center justify-center border-b-[3px] font-semibold",
                href === current
                  ? "border-blue text-blue"
                  : "border-transparent text-muted-foreground hover:text-ink",
              )}
            >
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function Section({ id, title, body }: InfoSection) {
  return (
    <section aria-labelledby={id} className="min-w-0">
      <h2
        id={id}
        className="scroll-mt-24 border-t border-ink pt-4 text-xl font-extrabold leading-snug"
      >
        {title}
      </h2>
      <div className="mt-3 space-y-4 [&_a:not([class])]:font-medium [&_a:not([class])]:text-blue [&_a:not([class])]:underline [&_a:not([class])]:underline-offset-4 [&_li]:pl-1 [&_ul]:list-disc [&_ul]:space-y-1.5 [&_ul]:pl-5 [&_ul]:marker:text-blue">
        {body}
      </div>
    </section>
  );
}

function SectionLinks({
  sections,
  className,
}: {
  sections: InfoSection[];
  className?: string;
}) {
  return (
    <ul className={className}>
      {sections.map(({ id, title }) => (
        <li key={id}>
          <a
            href={`#${id}`}
            className="flex min-h-11 items-center text-[15px] leading-snug text-muted-foreground underline-offset-4 hover:text-blue hover:underline lg:min-h-9"
          >
            {title}
          </a>
        </li>
      ))}
    </ul>
  );
}

/** 항목과 내용을 나란히 놓은 표. 좁은 화면에서는 위아래로 쌓인다. */
export function FactList({ items }: { items: [string, React.ReactNode][] }) {
  return (
    <dl className="divide-y rounded-cover border bg-white px-4 sm:px-5">
      {items.map(([term, detail]) => (
        <div
          key={term}
          className="gap-5 py-3 leading-normal sm:grid sm:grid-cols-[150px_1fr]"
        >
          <dt className="font-bold">{term}</dt>
          <dd className="mt-0.5 sm:mt-0">{detail}</dd>
        </div>
      ))}
    </dl>
  );
}
