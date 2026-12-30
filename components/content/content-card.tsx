import Link from "next/link";
import { Artwork } from "@/components/artwork";
import { Badge } from "@/components/ui/badge";
import { categoryLabel, contentPath } from "@/lib/catalog/categories";
import type { ContentEntry } from "@/lib/catalog/types";
import { cn } from "@/lib/utils";

export function minutesLabel({ category, minutes }: ContentEntry) {
  if (!minutes) return null;
  return category === "articles" ? `읽는 데 ${minutes}분` : `약 ${minutes}분`;
}

/** 카드 전체가 링크 하나다. wide는 항목이 하나뿐인 줄을 채울 때 쓴다. */
export function ContentCard({
  entry,
  variant = "default",
  headingLevel: Heading = "h3",
}: {
  entry: ContentEntry;
  variant?: "default" | "wide";
  headingLevel?: "h2" | "h3";
}) {
  const wide = variant === "wide";
  const minutes = minutesLabel(entry);

  return (
    <Link
      href={contentPath(entry)}
      className={cn(
        "group block rounded-cover",
        wide && "md:grid md:grid-cols-2 md:items-center md:gap-12",
      )}
    >
      <div
        className={cn(
          "overflow-hidden rounded-cover",
          wide ? "aspect-[4/3] md:aspect-[3/2]" : "aspect-[4/3]",
        )}
      >
        <Artwork
          id={entry.artwork}
          className="size-full transition-transform group-hover:scale-[1.03]"
        />
      </div>
      <div className={cn("pt-4", wide && "md:pt-0")}>
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <span className="font-semibold text-blue">
            {categoryLabel(entry.category)}
          </span>
          {minutes && <span>{minutes}</span>}
          {entry.sample && <Badge>샘플</Badge>}
        </p>
        <Heading
          className={cn(
            "mt-1 font-bold decoration-2 underline-offset-4 group-hover:underline",
            wide
              ? "text-[26px] leading-[1.3] md:text-4xl md:leading-[1.25]"
              : "text-[21px] leading-[1.35]",
          )}
        >
          {entry.title}
        </Heading>
        <p
          className={cn(
            "mt-2 text-muted-foreground",
            wide ? "max-w-[34em]" : "line-clamp-2",
          )}
        >
          {entry.summary}
        </p>
      </div>
    </Link>
  );
}

/** 항목 수에 맞춰 1건은 넓은 카드로, 나머지는 2~3열로 놓는다. */
export function ContentGrid({
  entries,
  headingLevel,
}: {
  entries: ContentEntry[];
  headingLevel?: "h2" | "h3";
}) {
  if (entries.length === 1) {
    return (
      <ContentCard
        entry={entries[0]}
        variant="wide"
        headingLevel={headingLevel}
      />
    );
  }

  return (
    <ul className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
      {entries.map((entry) => (
        <li key={contentPath(entry)}>
          <ContentCard entry={entry} headingLevel={headingLevel} />
        </li>
      ))}
    </ul>
  );
}
