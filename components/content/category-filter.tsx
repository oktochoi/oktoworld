"use client";

import { cn } from "@/lib/utils";

export function CategoryFilter({
  categories,
  value,
  onChange,
}: {
  categories: { id: string; label: string }[];
  /** 빈 문자열이면 전체. */
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div role="group" aria-label="카테고리 필터" className="flex flex-wrap gap-2">
      {[{ id: "", label: "전체" }, ...categories].map(({ id, label }) => (
        <button
          key={id}
          type="button"
          aria-pressed={value === id}
          onClick={() => onChange(id)}
          className={cn(
            "min-h-11 rounded-control border px-4 font-medium",
            value === id
              ? "border-ink bg-ink text-paper"
              : "border-ink/25 hover:border-ink",
          )}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
