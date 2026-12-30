import { Search } from "lucide-react";
import Form from "next/form";
import { Button } from "@/components/ui/button";

/** 자바스크립트가 없어도 /search?q=로 이동하는 검색창. */
export function SearchBar() {
  return (
    <Form action="/search" role="search" className="relative">
      <label htmlFor="site-search" className="sr-only">
        콘텐츠 검색
      </label>
      <input
        id="site-search"
        name="q"
        type="search"
        autoComplete="off"
        enterKeyHint="search"
        placeholder="제목이나 주제로 찾기"
        className="h-12 w-full rounded-control border border-ink bg-white pl-4 pr-16 text-base placeholder:text-muted-foreground"
      />
      <Button
        type="submit"
        size="icon"
        aria-label="검색하기"
        className="absolute right-0.5 top-0.5 rounded-[10px]"
      >
        <Search aria-hidden="true" />
      </Button>
    </Form>
  );
}
