import Link from "next/link";
import { categoryPath } from "@/lib/catalog/categories";
import { getActiveCategories } from "@/lib/catalog/queries";
import { site } from "@/lib/site";
import { Container } from "./container";

export async function SiteFooter() {
  const categories = await getActiveCategories();
  const link =
    "inline-flex min-h-11 items-center text-paper/80 underline-offset-4 hover:text-paper hover:underline";

  return (
    <footer className="on-dark mt-20 bg-ink text-paper md:mt-28">
      <Container className="flex flex-col gap-8 py-10 md:flex-row md:items-end md:justify-between md:py-14">
        <div>
          <p className="text-2xl font-extrabold tracking-tight">{site.name}</p>
          <p className="mt-2 text-paper/80">
            눌러 보고, 읽어 보고, 다시 눌러 보세요.
          </p>
        </div>
        <nav aria-label="바닥글">
          <ul className="flex flex-wrap gap-x-6">
            {categories.map(({ id, label }) => (
              <li key={id}>
                <Link href={categoryPath(id)} className={link}>
                  {label}
                </Link>
              </li>
            ))}
            <li>
              <Link href="/search" className={link}>
                검색
              </Link>
            </li>
          </ul>
        </nav>
      </Container>
    </footer>
  );
}
