"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

interface Heading {
  id: string;
  text: string;
}

/**
 * 글의 목차와 읽은 정도. 본문의 h2를 읽어 만든다. 넓은 화면에서는 본문 옆을 따라오고
 * 좁은 화면에서는 접힌 채로 본문 위에 놓인다. 걸리는 시간은 보여 주지 않는다.
 */
export function ReadingGuide({ bodyId }: { bodyId: string }) {
  const [headings, setHeadings] = useState<Heading[]>([]);
  const [active, setActive] = useState("");
  const barRef = useRef<HTMLDivElement>(null);
  const detailsRef = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    const body = document.getElementById(bodyId);
    if (!body) return;
    const nodes = [...body.querySelectorAll<HTMLHeadingElement>("h2[id]")];
    setHeadings(nodes.map(({ id, textContent }) => ({ id, text: textContent ?? "" })));

    let frame = 0;
    const update = () => {
      frame = 0;
      const { top, height } = body.getBoundingClientRect();
      const distance = Math.max(1, height - window.innerHeight);
      const ratio = Math.min(1, Math.max(0, -top / distance));
      if (barRef.current) barRef.current.style.transform = `scaleX(${ratio})`;
      const line = window.innerHeight * 0.3;
      const current = nodes.filter((node) => node.getBoundingClientRect().top < line).at(-1);
      setActive(current?.id ?? "");
    };
    const request = () => {
      frame ||= requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", request, { passive: true });
    window.addEventListener("resize", request);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", request);
      window.removeEventListener("resize", request);
    };
  }, [bodyId]);

  const list = (
    <ol className="space-y-0.5">
      {headings.map(({ id, text }) => (
        <li key={id}>
          <a
            href={`#${id}`}
            aria-current={active === id ? "location" : undefined}
            onClick={() => {
              if (detailsRef.current) detailsRef.current.open = false;
            }}
            className={cn(
              "block py-1.5 text-[14px] leading-snug hover:text-ink",
              active === id ? "font-bold text-blue" : "text-muted-foreground",
            )}
          >
            {text}
          </a>
        </li>
      ))}
    </ol>
  );

  return (
    <>
      <div aria-hidden="true" className="pointer-events-none fixed inset-x-0 top-0 z-50 h-[3px]">
        <div ref={barRef} className="h-full origin-left scale-x-0 bg-blue" />
      </div>
      <details ref={detailsRef} className="group mb-8 border-y border-ink/25 xl:hidden">
        <summary className="flex min-h-11 cursor-pointer items-center font-bold marker:content-none [&::-webkit-details-marker]:hidden">
          목차
          <span aria-hidden="true" className="ml-auto text-muted-foreground">
            <span className="group-open:hidden">펼치기</span>
            <span className="hidden group-open:inline">접기</span>
          </span>
        </summary>
        <nav aria-label="목차" className="pb-3">
          {list}
        </nav>
      </details>
      <div className="absolute left-full top-0 ml-7 hidden h-full w-[190px] xl:block">
        <nav
          aria-label="목차"
          className="sticky top-6 max-h-[calc(100vh-48px)] overflow-y-auto"
        >
          <p className="mb-1 text-[14px] font-bold">목차</p>
          {list}
        </nav>
      </div>
    </>
  );
}
