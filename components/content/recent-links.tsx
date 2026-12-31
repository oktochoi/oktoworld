"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { readRecent } from "@/lib/recent";

export interface RecentEntry {
  key: string;
  href: string;
  title: string;
}

/**
 * 돌아온 사람에게는 주제 대신 최근에 한 것을 같은 자리에 보여 준다.
 * 자리의 높이가 같아 아래 목록이 밀리지 않는다.
 */
export function RecentLinks({ entries, children }: { entries: RecentEntry[]; children: React.ReactNode }) {
  const [recent, setRecent] = useState<RecentEntry[]>([]);
  useEffect(() => {
    setRecent(readRecent().flatMap((key) => entries.find((entry) => entry.key === key) ?? []).slice(0, 4));
  }, [entries]);
  if (!recent.length) return children;
  return (
    <nav aria-label="최근에 한 것" className="flex min-w-0 items-center gap-4">
      <span className="shrink-0 text-[15px] font-semibold">최근에 한 것</span>
      <ul className="flex min-w-0 gap-x-4 overflow-x-auto">
        {recent.map(({ key, href, title }) => (
          <li key={key} className="shrink-0">
            <Link href={href} className="flex min-h-11 items-center text-[15px] font-semibold text-blue underline-offset-4 hover:underline">
              {title}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
