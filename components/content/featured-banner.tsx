import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { Artwork } from "@/components/artwork";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { contentPath } from "@/lib/catalog/categories";
import type { ContentEntry } from "@/lib/catalog/types";
import { cn } from "@/lib/utils";

/** 홈에서 가장 큰 요소. 배너 전체가 링크 하나이고 버튼은 그 안의 표시다. */
export function FeaturedBanner({ entry }: { entry: ContentEntry }) {
  return (
    <Link
      href={contentPath(entry)}
      className="group grid overflow-hidden rounded-panel bg-blue text-white grid-cols-[1fr_128px] sm:grid-cols-[1fr_300px] md:grid-cols-[1fr_340px]"
    >
      <div className="flex flex-col items-start justify-center py-5 pl-5 sm:py-7 sm:pl-8">
        <Badge variant="inverse">대표 체험</Badge>
        <h2 className="mt-2 text-[26px] font-extrabold leading-tight sm:text-[36px]">
          {entry.title}
        </h2>
        <p className="mt-1.5 max-w-[34em] text-[15px] leading-normal text-white/90 sm:text-base">
          {entry.summary}
        </p>
        <span
          className={cn(
            buttonVariants({ variant: "signal" }),
            "mt-4 group-hover:bg-white",
          )}
        >
          바로 해 보기
          <ArrowRight aria-hidden="true" />
        </span>
      </div>
      <Artwork
        id={entry.artwork}
        preserveAspectRatio="xMidYMax slice"
        className="aspect-[4/3] w-full self-end"
      />
    </Link>
  );
}
