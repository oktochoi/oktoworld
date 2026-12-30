import { ArrowRight } from "lucide-react";
import Link from "next/link";

export function SectionHeader({
  id,
  title,
  href,
}: {
  id: string;
  title: string;
  /** 전체 목록 주소. 없으면 링크를 넣지 않는다. */
  href?: string;
}) {
  return (
    <div className="mb-6 flex items-center justify-between gap-4">
      <h2 id={id} className="text-[28px] font-extrabold leading-tight">
        {title}
      </h2>
      {href && (
        <Link
          href={href}
          aria-label={`${title} 전체 보기`}
          className="group flex min-h-11 shrink-0 items-center gap-1 font-semibold text-blue"
        >
          전체 보기
          <ArrowRight
            className="size-[18px] transition-transform group-hover:translate-x-1"
            aria-hidden="true"
          />
        </Link>
      )}
    </div>
  );
}
