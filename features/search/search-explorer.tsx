"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { CategoryGlyph } from "@/components/artwork/category-glyph";
import { CategoryFilter } from "@/components/content/category-filter";
import { EmptyState } from "@/components/content/empty-state";
import { Button } from "@/components/ui/button";
import { searchItems, type SearchItem } from "@/lib/catalog/search";

const URL_SYNC_DELAY_MS = 250;

/**
 * 입력 즉시 브라우저에서 거른다. 검색어와 필터는 주소에 남겨
 * 공유하거나 뒤로 돌아왔을 때 같은 결과가 보이게 한다.
 */
export function SearchExplorer({
  items,
  categories,
}: {
  items: SearchItem[];
  categories: { id: string; label: string }[];
}) {
  const params = useSearchParams();
  const urlQuery = params.get("q") ?? "";
  const urlCategory = params.get("category") ?? "";

  const [query, setQuery] = useState(urlQuery);
  const inputRef = useRef<HTMLInputElement>(null);
  const writtenQuery = useRef(urlQuery);

  const category = categories.some(({ id }) => id === urlCategory)
    ? urlCategory
    : "";

  // 주제 링크나 뒤로 가기처럼 바깥에서 주소가 바뀌면 입력창을 맞춘다.
  useEffect(() => {
    if (urlQuery === writtenQuery.current) return;
    writtenQuery.current = urlQuery;
    setQuery(urlQuery);
  }, [urlQuery]);

  const writeUrl = (nextQuery: string, nextCategory: string) => {
    const next = new URLSearchParams();
    if (nextQuery.trim()) next.set("q", nextQuery);
    if (nextCategory) next.set("category", nextCategory);
    writtenQuery.current = next.get("q") ?? "";
    const search = next.toString();
    window.history.replaceState(
      null,
      "",
      search ? `/search?${search}` : "/search",
    );
  };

  const syncQuery = () => {
    if ((query.trim() ? query : "") !== writtenQuery.current) {
      writeUrl(query, category);
    }
  };
  const syncRef = useRef(syncQuery);
  useEffect(() => {
    syncRef.current = syncQuery;
  });

  useEffect(() => {
    const timer = setTimeout(() => syncRef.current(), URL_SYNC_DELAY_MS);
    return () => clearTimeout(timer);
  }, [query]);

  const deferredQuery = useDeferredValue(query);
  const results = useMemo(
    () => searchItems(items, deferredQuery, category),
    [items, deferredQuery, category],
  );

  const reset = () => {
    setQuery("");
    writeUrl("", "");
    inputRef.current?.focus();
  };

  return (
    <div>
      <form
        role="search"
        onSubmit={(event) => {
          event.preventDefault();
          syncQuery();
        }}
      >
        <label htmlFor="search-query" className="sr-only">
          검색어
        </label>
        <input
          ref={inputRef}
          id="search-query"
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onBlur={syncQuery}
          autoComplete="off"
          enterKeyHint="search"
          placeholder="제목이나 주제로 찾기"
          className="h-14 w-full rounded-control border border-ink bg-white px-4 text-lg placeholder:text-muted-foreground"
        />
      </form>

      {categories.length > 1 && (
        <div className="mt-4">
          <CategoryFilter
            categories={categories}
            value={category}
            onChange={(next) => writeUrl(query, next)}
          />
        </div>
      )}

      <p role="status" className="mt-10 font-semibold">
        {results.length > 0 ? `콘텐츠 ${results.length}개` : "찾은 콘텐츠 없음"}
      </p>

      {results.length > 0 ? (
        <ul className="mt-3 border-t border-ink">
          {results.map((item) => (
            <li key={item.href} className="border-b">
              <Link
                href={item.href}
                className="group grid grid-cols-[24px_1fr] gap-x-4 py-5 md:grid-cols-[24px_1fr_auto]"
              >
                <CategoryGlyph
                  id={item.category}
                  className="mt-1 size-5 text-blue"
                />
                <div>
                  <h2 className="text-[21px] font-bold leading-[1.35] decoration-2 underline-offset-4 group-hover:underline">
                    {item.title}
                  </h2>
                  <p className="mt-1 text-muted-foreground">{item.summary}</p>
                </div>
                <span className="col-start-2 mt-2 text-sm font-semibold text-blue md:col-start-auto md:mt-1">
                  {item.categoryLabel}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <div className="mt-3">
          <EmptyState
            title="조건에 맞는 콘텐츠가 없어요"
            description="더 짧은 단어로 찾거나 조건을 지워 보세요."
          >
            <Button onClick={reset}>검색 초기화</Button>
          </EmptyState>
        </div>
      )}
    </div>
  );
}
