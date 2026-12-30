import Link from "next/link";
import { categoryPath } from "@/lib/catalog/categories";
import { getActiveCategories } from "@/lib/catalog/queries";
import { INFO_PAGES, site } from "@/lib/site";
import { Container } from "./container";

export async function SiteFooter() {
  const categories = await getActiveCategories();
  const link =
    "inline-flex min-h-11 items-center text-paper/80 underline-offset-4 hover:text-paper hover:underline";

  return (
    <footer className="on-dark mt-14 bg-ink text-paper md:mt-16">
      <Container className="flex flex-col gap-3 py-6 md:flex-row md:items-center md:justify-between">
        <div>
          <p className="text-lg font-extrabold tracking-tight">{site.name}</p>
          <p className="text-[15px] text-paper/80">
            {site.slogan}
          </p>
          <p className="text-[15px] text-paper/80">
            운영자 {site.operator.name}
          </p>
        </div>
        <nav aria-label="바닥글">
          <ul className="flex flex-wrap gap-x-6 md:justify-end">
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
          <ul className="flex flex-wrap gap-x-6 text-[15px] md:justify-end">
            {INFO_PAGES.map(({ href, label }) => (
              <li key={href}>
                <Link href={href} className={link}>
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </Container>
    </footer>
  );
}
