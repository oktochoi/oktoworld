import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { Artwork } from "@/components/artwork";
import { buttonVariants } from "@/components/ui/button";
import { categoryLabel, contentPath } from "@/lib/catalog/categories";
import type { ContentEntry } from "@/lib/catalog/types";
import { cn } from "@/lib/utils";

/**
 * 체험과 글을 잇는 창. 어디로 가는지(표지와 제목), 왜 이어지는지(bridge)를
 * 누르기 전에 알 수 있게 한다. 창 전체가 링크 하나다.
 */
export function ConnectionPanel({
  from,
  to,
  className,
}: {
  from: ContentEntry;
  to: ContentEntry;
  className?: string;
}) {
  const toArticle = to.category === "articles";

  return (
    <Link
      href={contentPath(to)}
      className={cn(
        "group grid overflow-hidden rounded-panel sm:grid-cols-[220px_1fr]",
        toArticle ? "bg-lilac" : "on-dark bg-ink text-paper",
        className,
      )}
    >
      <Artwork
        id={to.artwork}
        className="aspect-[16/9] w-full sm:aspect-auto sm:h-full sm:min-h-[168px]"
      />
      <div className="flex flex-col items-start gap-x-6 gap-y-3 p-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <p
            className={cn(
              "text-sm font-semibold",
              toArticle ? "text-blue" : "text-lime",
            )}
          >
            {toArticle
              ? `이 ${categoryLabel(from.category)}의 원리를 설명한 글`
              : `이 기술로 만든 ${categoryLabel(to.category)}`}
          </p>
          <h2 className="mt-0.5 text-xl font-extrabold leading-snug decoration-2 underline-offset-4 group-hover:underline">
            {to.title}
          </h2>
          {from.bridge && (
            <p className="mt-1 leading-normal">{from.bridge}</p>
          )}
          {toArticle && to.technologies.length > 0 && (
            <p className="mt-1.5 text-sm text-ink/75">
              다루는 기술: {to.technologies.join(", ")}
            </p>
          )}
        </div>
        <span
          className={cn(
            buttonVariants({ variant: toArticle ? "default" : "signal" }),
            "shrink-0",
            toArticle ? "group-hover:bg-ink" : "group-hover:bg-white",
          )}
        >
          {toArticle ? "글 읽기" : "직접 해 보기"}
          <ArrowRight aria-hidden="true" />
        </span>
      </div>
    </Link>
  );
}
