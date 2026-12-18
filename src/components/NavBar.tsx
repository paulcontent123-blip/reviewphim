import Link from "next/link";
import { showDemoSections } from "@/lib/demo-sections";
import { hasPosts } from "@/lib/data/community";
import { hasNews } from "@/lib/data/news";
import { newsEnabled } from "@/lib/features";
import { navItems } from "@/lib/nav";
import { AccountButton } from "./AccountButton";
import { NavLink } from "./NavLink";

export async function NavBar() {
  // Mục Tin tức ở bản thật chỉ hiện khi đã có bài đang công khai (T42).
  // Mục Cộng đồng ở bản thật chỉ hiện khi đã có bài đăng (T40).
  const [news, community] = await Promise.all([hasNews(), hasPosts()]);
  return (
    <header className="sticky top-0 z-50 border-b border-line bg-bg/95 backdrop-blur">
      <nav aria-label="Chính" className="mx-auto flex max-w-page flex-wrap items-center gap-x-3 px-4 py-1.5 sm:px-5 lg:flex-nowrap">
        <Link href="/" className="flex min-h-[44px] items-center font-display text-lg font-bold">
          Review<span className="text-crimson">Phim</span>
          <span className="ml-0.5 text-[11px] text-fg3">.vn</span>
        </Link>
        {/* Điện thoại: hàng thứ hai dưới logo và nút tài khoản, để nút không bị đẩy xuống một hàng riêng. */}
        <div className="order-1 flex w-full gap-1 overflow-x-auto [scrollbar-width:none] lg:order-none lg:w-auto lg:min-w-0 [&::-webkit-scrollbar]:hidden">
          {navItems(showDemoSections(), news, community, newsEnabled()).map((item) => (
            <NavLink key={item.href} href={item.href} exact={item.exact}>
              {item.label}
            </NavLink>
          ))}
        </div>
        <div className="ml-auto lg:order-3 lg:ml-0">
          <AccountButton />
        </div>
        {/* Ô tìm kiếm xuống hàng riêng trên điện thoại để thanh đầu không chật. */}
        <div className="order-last flex w-full items-center gap-2 pb-1.5 lg:order-2 lg:ml-auto lg:w-auto lg:pb-0">
          <form action="/tim-kiem" role="search" className="relative flex-1 lg:w-56 lg:flex-none">
            <svg aria-hidden width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-fg3">
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.35-4.35" />
            </svg>
            <input name="q" type="search" required maxLength={80} placeholder="Tìm phim..." aria-label="Tìm phim" className="field rounded-full pl-9" />
          </form>
        </div>
      </nav>
    </header>
  );
}
