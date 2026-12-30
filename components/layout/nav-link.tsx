"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function NavLink({
  href,
  ...props
}: { href: string } & Omit<React.ComponentProps<typeof Link>, "href">) {
  const pathname = usePathname();
  const current =
    pathname === href
      ? "page"
      : pathname.startsWith(`${href}/`)
        ? "true"
        : undefined;

  return <Link href={href} aria-current={current} {...props} />;
}
