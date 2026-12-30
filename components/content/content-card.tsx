import Link from "next/link";
import { Artwork } from "@/components/artwork";
import { Badge } from "@/components/ui/badge";
import { categoryLabel, contentPath } from "@/lib/catalog/categories";
import type { ContentEntry } from "@/lib/catalog/types";
import { cn } from "@/lib/utils";

/**
 * 카드 전체가 링크 하나다. 모바일에서는 작은 표지와 제목을 한 줄에 놓아
 * 한 화면에 여러 개가 보이고, 640px부터 표지가 위로 올라간다.
 */
export function ContentCard({
  entry,
  row = false,
  headingLevel: Heading = "h3",
}: {
  entry: ContentEntry;
  /** 넓은 화면에서도 표지를 왼쪽에 둔다. */
  row?: boolean;
  headingLevel?: "h2" | "h3";
}) {
  return (
    <Link
      href={contentPath(entry)}
      className={cn(
        "group grid grid-cols-[104px_1fr] items-center gap-4 rounded-cover",
        row ? "lg:grid-cols-[200px_1fr] lg:gap-5" : "sm:block",
      )}
    >
      <div className={cn(
          "aspect-[4/3] overflow-hidden rounded-control",
          row ? "lg:rounded-cover" : "sm:aspect-[3/2] sm:rounded-cover",
        )}>
        <Artwork
          id={entry.artwork}
          className="size-full transition-transform group-hover:scale-[1.03]"
        />
      </div>
      <div className={cn("min-w-0", !row && "sm:pt-2.5")}>
        <p className="flex items-center gap-2 text-[13px] font-semibold leading-5 text-blue">
          {categoryLabel(entry.category)}
          {entry.sample && <Badge className="py-0">샘플</Badge>}
        </p>
        <Heading className="line-clamp-2 font-bold leading-[1.4] tracking-tight decoration-2 underline-offset-4 group-hover:underline">
          {entry.title}
        </Heading>
        <p className="mt-0.5 line-clamp-1 text-sm text-muted-foreground sm:line-clamp-2">
          {entry.summary}
        </p>
      </div>
    </Link>
  );
}

export function ContentGrid({
  entries,
  headingLevel,
}: {
  entries: ContentEntry[];
  headingLevel?: "h2" | "h3";
}) {
  // 한두 개뿐이면 가로 카드로 줄을 채워 빈자리를 남기지 않는다.
  const row = entries.length <= 2;

  return (
    <ul
      className={cn(
        "grid gap-x-5 gap-y-4 sm:grid-cols-2",
        !row && "sm:gap-y-7 md:grid-cols-3 lg:grid-cols-4",
      )}
    >
      {entries.map((entry) => (
        <li key={contentPath(entry)}>
          <ContentCard entry={entry} row={row} headingLevel={headingLevel} />
        </li>
      ))}
    </ul>
  );
}
