"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/", label: "Gallery" },
  { href: "/raw", label: "Raw Files" },
  { href: "/shoots", label: "Shoots" },
  { href: "/software", label: "Software" },
  { href: "/seestar", label: "Seestar" },
];

export default function MainNav() {
  const path = usePathname();
  return (
    <nav aria-label="Main" className="order-last w-full sm:order-none sm:w-auto">
      <ul className="flex flex-wrap gap-x-4 sm:gap-x-6">
        {LINKS.map(({ href, label }) => {
          const current = href === "/" ? path === "/" : path.startsWith(href);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={current ? "page" : undefined}
                className={`inline-flex min-h-11 items-center border-b-2 font-medium hover:text-bone active:text-torch ${
                  current ? "border-torch text-bone" : "border-transparent text-dim"
                }`}
              >
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
