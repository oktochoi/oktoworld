import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { Artwork, artworkTone } from "@/components/artwork";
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
      className={cn(
        "group grid grid-cols-[1fr_128px] overflow-hidden rounded-panel sm:grid-cols-[1fr_300px] md:grid-cols-[1fr_340px]",
        artworkTone[entry.artwork],
      )}
    >
      <div className="flex flex-col items-start justify-center py-5 pl-5 sm:py-7 sm:pl-8">
        <Badge variant="inverse">대표 체험</Badge>
        <h2 className="mt-2 text-[26px] font-extrabold leading-tight sm:text-[36px]">
          {entry.title}
        </h2>
        <p className="mt-1.5 max-w-[34em] text-[15px] leading-normal opacity-90 sm:text-base">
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
        sizes="(min-width: 640px) 360px, 440px"
        // 휴대폰에서는 세로로 길게 잘라 쓰므로 칸보다 넓은 그림이 필요하다.
        eager
        className="aspect-[4/3] h-full w-full"
      />
    </Link>
  );
}

/** 콘텐츠가 적은 시기에 대표 배너 옆을 채운다. 좁은 화면에서는 아래에 놓인다. */
export function CompanionBanner({ entry }: { entry: ContentEntry }) {
  return (
    <Link
      href={contentPath(entry)}
      className={cn(
        "group grid grid-cols-[1fr_128px] overflow-hidden rounded-panel sm:grid-cols-[1fr_300px] lg:grid-cols-1 lg:grid-rows-[1fr_auto]",
        artworkTone[entry.artwork],
      )}
    >
      <div className="flex flex-col justify-center py-5 pl-5 lg:order-2 lg:px-6 lg:pb-5 lg:pt-3">
        <h2 className="text-[22px] font-extrabold leading-tight decoration-2 underline-offset-4 group-hover:underline">
          {entry.title}
        </h2>
        <p className="mt-1 line-clamp-3 text-[15px] leading-normal opacity-90 lg:line-clamp-2">
          {entry.summary}
        </p>
      </div>
      <Artwork
        id={entry.artwork}
        className="aspect-[4/3] w-full self-center transition-transform group-hover:scale-[1.03] lg:aspect-auto lg:h-[150px]"
      />
    </Link>
  );
}
