"use client";

import { useEffect } from "react";
import { nextClick, viewContent } from "@/lib/track";

/** 콘텐츠를 연 것과 아래쪽 추천을 누른 것을 통계에 알린다. 화면에는 아무것도 그리지 않는다. */
export function TrackView({ id, name, category, theme }: { id: string; name: string; category: string; theme?: string }) {
  useEffect(() => {
    viewContent({ id, name, category, theme });
    const click = (event: MouseEvent) => {
      const link = (event.target as Element | null)?.closest?.<HTMLAnchorElement>("[data-next] a[href]");
      const area = link?.closest<HTMLElement>("[data-next]");
      if (link && area) nextClick(link.pathname.slice(1), area.dataset.next ?? "");
    };
    // 링크가 화면을 옮기기 전에 먼저 듣는다.
    document.addEventListener("click", click, true);
    return () => document.removeEventListener("click", click, true);
  }, [id, name, category, theme]);
  return null;
}
