import Link from "next/link";
import { categoryLabel, categoryPath } from "@/lib/catalog/categories";
import type { CategoryId } from "@/lib/catalog/types";

export function Breadcrumb({ category }: { category: CategoryId }) {
  const link =
    "inline-flex min-h-11 items-center font-medium underline-offset-4 hover:underline";
  return (
    <nav aria-label="현재 위치">
      <ol className="flex items-center gap-2 text-muted-foreground">
        <li>
          <Link href="/" className={link}>
            홈
          </Link>
        </li>
        <li aria-hidden="true">/</li>
        <li>
          <Link href={categoryPath(category)} className={`${link} text-blue`}>
            {categoryLabel(category)}
          </Link>
        </li>
      </ol>
    </nav>
  );
}
