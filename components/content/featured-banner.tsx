import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { Artwork } from "@/components/artwork";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { contentPath } from "@/lib/catalog/categories";
import type { ContentEntry } from "@/lib/catalog/types";
import { cn } from "@/lib/utils";
import { minutesLabel } from "./content-card";

/** 홈에서 가장 큰 요소. 배너 전체가 링크 하나이고 버튼은 그 안의 표시다. */
export function FeaturedBanner({ entry }: { entry: ContentEntry }) {
  const minutes = minutesLabel(entry);

  return (
    <Link
      href={contentPath(entry)}
      className="group grid overflow-hidden rounded-panel bg-blue text-white md:min-h-[420px] md:grid-cols-[1.05fr_1fr]"
    >
      <div className="flex flex-col items-start px-6 pt-7 md:justify-center md:py-12 md:pl-12 md:pr-4">
        <Badge variant="inverse">대표 체험</Badge>
        <h2 className="mt-4 text-[clamp(36px,5.6vw,64px)] font-extrabold leading-[1.12]">
          {entry.title}
        </h2>
        <p className="mt-4 max-w-[26em] text-white/90 md:text-lg md:leading-[1.6]">
          {entry.summary}
        </p>
        <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2">
          <span
            className={cn(
              buttonVariants({ variant: "signal", size: "lg" }),
              "group-hover:bg-white",
            )}
          >
            바로 해 보기
            <ArrowRight aria-hidden="true" />
          </span>
          {minutes && <span className="text-white/90">{minutes}</span>}
        </div>
      </div>
      <Artwork
        id={entry.artwork}
        preserveAspectRatio="xMidYMax slice"
        className="h-[230px] w-full self-end md:h-full"
      />
    </Link>
  );
}
