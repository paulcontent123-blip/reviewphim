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
      className={`flex min-h-[44px] shrink-0 items-center whitespace-nowrap rounded-md px-2.5 text-[13px] ${active ? "bg-bg3 font-semibold text-goldtext" : "font-medium text-fg2 hover:bg-bg3 hover:text-fg"}`}
    >
      {children}
    </Link>
  );
}
