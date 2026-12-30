import { Search } from "lucide-react";
import Link from "next/link";
import { CategoryGlyph } from "@/components/artwork/category-glyph";
import { LogoMark } from "@/components/artwork/logo-mark";
import { categoryPath } from "@/lib/catalog/categories";
import { getActiveCategories } from "@/lib/catalog/queries";
import { site } from "@/lib/site";
import { AccountLink } from "./account-link";
import { Container } from "./container";
import { MobileNav } from "./mobile-nav";
import { NavLink } from "./nav-link";

const desktopLink =
  "flex min-h-11 min-w-11 items-center justify-center rounded-control px-3 font-medium text-ink/80 hover:text-ink aria-[current]:font-bold aria-[current]:text-blue";

export async function SiteHeader() {
  const categories = await getActiveCategories();

  return (
    <header className="relative border-b">
      <Container className="flex h-16 items-center gap-6">
        <Link
          href="/"
          aria-label={`${site.name} 홈`}
          className="flex min-h-11 items-center gap-2 text-lg font-extrabold tracking-tight"
        >
          <LogoMark className="size-8" />
          {site.name}
        </Link>

        <nav aria-label="카테고리" className="hidden md:block">
          <ul className="flex">
            {categories.map(({ id, label }) => (
              <li key={id}>
                <NavLink href={categoryPath(id)} className={desktopLink}>
                  {label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>

        <div className="ml-auto flex items-center gap-1">
          <NavLink
            href="/search"
            aria-label="검색"
            className="flex size-11 items-center justify-center rounded-control hover:bg-ink/5 aria-[current]:text-blue"
          >
            <Search className="size-[22px]" aria-hidden="true" />
          </NavLink>
          <AccountLink className="hidden min-h-11 w-20 items-center justify-center rounded-control font-medium hover:bg-ink/5 md:flex" />
          <MobileNav>
            <Container className="py-3">
              <nav aria-label="모바일 메뉴">
                <ul>
                  {categories.map(({ id, label }) => (
                    <li key={id}>
                      <NavLink
                        href={categoryPath(id)}
                        className="flex min-h-14 items-center gap-3 text-xl font-bold aria-[current]:text-blue"
                      >
                        <CategoryGlyph id={id} className="size-5 text-blue" />
                        {label}
                      </NavLink>
                    </li>
                  ))}
                  <li className="mt-2 border-t pt-2">
                    <AccountLink className="flex min-h-12 items-center font-medium" />
                  </li>
                </ul>
              </nav>
            </Container>
          </MobileNav>
        </div>
      </Container>
    </header>
  );
}
