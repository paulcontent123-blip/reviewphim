import Link from "next/link";
import { categoryByKey, type NewsItem } from "@/lib/news";
import { formatDate } from "@/lib/text";

/** Hộp phụ "Tin tức nổi bật" ở trang chủ theo demo, bài thật. Không có bài thì không hiện. */
export function NewsSidebar({ items }: { items: NewsItem[] }) {
  if (items.length === 0) return null;
  return (
    <aside className="card overflow-hidden">
      <h2 className="border-b-2 border-gold px-4 py-3 text-[11px] font-extrabold uppercase tracking-wider text-fg2">Tin tức nổi bật</h2>
      <ul className="px-4">
        {items.map((n) => (
          <li key={n.id}>
            <Link href={`/tin-tuc/${n.slug}`} prefetch={false} className="block min-h-[56px] border-b border-line py-3 hover:bg-bg3">
              <span className="block text-sm font-semibold leading-snug">{n.title}</span>
              <span className="block text-xs text-fg3">
                {formatDate(n.published_at)} · {categoryByKey(n.category)?.label ?? n.category}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </aside>
  );
}
