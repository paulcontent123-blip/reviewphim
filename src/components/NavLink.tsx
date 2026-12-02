"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/** Mục menu trên thanh đầu; mục của trang đang xem được tô nổi (T26). */
export function NavLink({ href, exact, children }: { href: string; exact?: boolean; children: React.ReactNode }) {
  const path = usePathname();
  const active = exact ? path === href : path === href || path.startsWith(`${href}/`);
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`flex min-h-[44px] items-center rounded-lg px-2 text-sm ${active ? "bg-bg3 font-semibold text-goldtext" : "font-medium text-fg2 hover:text-fg"}`}
    >
      {children}
    </Link>
  );
}
