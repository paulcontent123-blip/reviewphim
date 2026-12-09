"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ADMIN_NAV, adminNavActive } from "@/lib/admin-dashboard";
import { SignOutButton } from "../SignOutButton";

/** Thanh quản trị tối theo demo (admin-nav): logo, nhãn ADMIN, các mục, Về site, Đăng xuất. */
export function AdminNav({ pendingReports = 0 }: { pendingReports?: number }) {
  const path = usePathname();
  return (
    <header className="sticky top-0 z-50 border-b border-[rgba(197,48,48,0.2)] bg-[#1A0A14] text-[rgba(245,240,232,0.92)]">
      <nav aria-label="Quản trị" className="mx-auto flex max-w-[1200px] flex-wrap items-center gap-x-3 px-4 py-1.5 sm:px-5 lg:flex-nowrap">
        <Link href="/" className="flex min-h-[44px] items-center font-display text-[17px] font-bold text-[#F5F0E8]">
          Review<span className="text-[#E04545]">Phim</span>.vn
        </Link>
        <span className="shrink-0 rounded-[3px] bg-[rgba(197,48,48,0.2)] px-[7px] py-[2px] text-[10px] font-bold tracking-wider text-[#E04545]">ADMIN</span>
        <div className="order-1 flex w-full gap-0.5 overflow-x-auto [scrollbar-width:none] lg:order-none lg:w-auto lg:min-w-0 lg:flex-1 [&::-webkit-scrollbar]:hidden">
          {ADMIN_NAV.map((item) => {
            if (item.soon) {
              return (
                <span key={item.label} aria-disabled="true" title="Sắp có" className="relative flex min-h-[44px] shrink-0 cursor-not-allowed items-center gap-1 whitespace-nowrap px-2.5 text-xs font-medium text-[rgba(245,240,232,0.35)]">
                  {item.label}
                  <span className="sr-only">(sắp có)</span>
                </span>
              );
            }
            const active = adminNavActive(path, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch={false}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-[44px] shrink-0 items-center whitespace-nowrap rounded-[5px] px-2.5 text-xs font-medium transition ${active ? "bg-white/10 text-white" : "text-[rgba(245,240,232,0.6)] hover:bg-white/10 hover:text-[rgba(245,240,232,0.92)]"}`}
              >
                {item.label}
                {item.href === "/admin/bai-viet" && pendingReports > 0 && (
                  <span className="ml-1.5 rounded-full bg-[#E04545] px-1.5 text-[10px] font-bold leading-4 text-white">
                    {pendingReports}
                    <span className="sr-only"> báo cáo đang chờ</span>
                  </span>
                )}
              </Link>
            );
          })}
        </div>
        <div className="ml-auto flex shrink-0 items-center gap-2 lg:order-last">
          <Link href="/" className="btn bg-white/10 px-3 text-xs text-[rgba(245,240,232,0.8)]">
            ← Về site
          </Link>
          <SignOutButton className="btn bg-crimson px-3 text-xs text-white" />
        </div>
      </nav>
    </header>
  );
}
