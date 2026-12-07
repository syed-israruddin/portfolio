"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/* Links back into the home page's sections */
const navigation = [
  { href: "/#work", label: "Work" },
  { href: "/#about", label: "About" },
  { href: "/#resume", label: "Resume" },
];

const redesignedPaths = new Set(["/work/betterboxd"]);

/**
 * Header for the pages that haven't been redesigned yet (the case studies and
 * the old /resume page). The home page draws its own top bar and glass pill.
 */
export function SiteHeader() {
  const pathname = usePathname();
  // The home page and the redesigned case studies draw their own top bar and glass pill
  if (pathname === "/" || redesignedPaths.has(pathname)) return null;

  const activeLabel = pathname === "/resume" ? "Resume" : pathname.startsWith("/work/") ? "Work" : null;

  return (
    <header className="site-header site-header--case-study" aria-label="Primary navigation">
      <Link className="site-header__name" href="/" aria-label="Syed Israruddin home">
        Syed Israruddin
      </Link>
      <nav>
        <ul>
          {navigation.map((item) => (
            <li key={item.label}>
              <Link
                className={activeLabel === item.label ? "site-header__link site-header__link--active" : "site-header__link"}
                href={item.href}
                data-label={item.label}
                aria-current={activeLabel === item.label ? "page" : undefined}
              >
                <span>{item.label}</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </header>
  );
}
