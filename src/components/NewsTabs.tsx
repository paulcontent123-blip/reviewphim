import Link from "next/link";
import { NEWS_CATEGORIES, type NewsCategory } from "@/lib/news";

const TAB =
  "inline-flex min-h-[44px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-line bg-bg3 px-3.5 text-[13px] font-semibold text-fg2 transition hover:border-gold aria-[current=page]:border-goldtext aria-[current=page]:bg-goldtext aria-[current=page]:text-white";

/** Tab thể loại (news-tabs của demo); liên kết ?muc= nên dùng được khi chưa chạy JavaScript. */
export function NewsTabs({ active }: { active: NewsCategory | null }) {
  return (
    <nav aria-label="Thể loại tin tức" className="mb-5 flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      <Link href="/tin-tuc" prefetch={false} aria-current={active === null ? "page" : undefined} className={TAB}>
        Tất cả
      </Link>
      {NEWS_CATEGORIES.map((c) => (
        <Link key={c.key} href={`/tin-tuc?muc=${c.key}`} prefetch={false} aria-current={active === c.key ? "page" : undefined} className={TAB}>
          <span aria-hidden>{c.icon}</span>
          {c.label}
        </Link>
      ))}
    </nav>
  );
}
