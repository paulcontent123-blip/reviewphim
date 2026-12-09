import Link from "next/link";
import { SignOutButton } from "./SignOutButton";

const LINKS = [
  { href: "/ca-nhan", label: "Trang cá nhân", current: true },
  { href: "/", label: "Trang chủ" },
  { href: "/watchlist", label: "Watchlist" },
  { href: "/cong-dong", label: "Cộng đồng" },
];

/** Thanh riêng của trang cá nhân theo demo v4 (user-dash-nav): logo, các liên kết, "← Về site", Đăng xuất (T52). */
export function UserNav() {
  return (
    <header className="sticky top-0 z-50 border-b border-line bg-bg2">
      <nav aria-label="Điều hướng cá nhân" className="mx-auto flex max-w-[1100px] flex-wrap items-center gap-x-3 px-4 py-1.5 sm:px-5 lg:flex-nowrap">
        <Link href="/" className="flex min-h-[44px] items-center font-display text-[17px] font-bold">
          Review<span className="text-crimson">Phim</span>.vn
        </Link>
        <div className="order-1 flex w-full gap-0.5 overflow-x-auto [scrollbar-width:none] lg:order-none lg:w-auto lg:min-w-0 lg:flex-1 [&::-webkit-scrollbar]:hidden">
          {LINKS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              prefetch={false}
              aria-current={l.current ? "page" : undefined}
              className="flex min-h-[44px] shrink-0 items-center whitespace-nowrap rounded-[5px] px-2.5 text-xs font-medium text-fg2 transition hover:bg-bg3 hover:text-goldtext aria-[current=page]:bg-bg3 aria-[current=page]:text-goldtext"
            >
              {l.label}
            </Link>
          ))}
        </div>
        <div className="ml-auto flex shrink-0 items-center gap-2 lg:order-last">
          <Link href="/" className="btn-ghost px-3 text-xs">
            ← Về site
          </Link>
          <SignOutButton className="btn bg-crimson px-3 text-xs text-white" />
        </div>
      </nav>
    </header>
  );
}
