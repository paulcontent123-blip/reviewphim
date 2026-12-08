import Link from "next/link";
import { itemExcerpt, type NewsItem } from "@/lib/news";
import { formatDate } from "@/lib/text";
import { NewsCover } from "./NewsCover";

/** Thẻ bài ở lưới "Tin tức mới nhất" và trang chủ (news-full-card của demo). */
export function NewsCard({ item }: { item: NewsItem }) {
  return (
    <article className="card group overflow-hidden transition hover:-translate-y-0.5 hover:border-gold">
      <Link href={`/tin-tuc/${item.slug}`} className="block" prefetch={false}>
        <NewsCover category={item.category} src={item.cover_url} />
        <div className="p-3">
          <h3 className="text-[13px] font-bold leading-snug group-hover:text-goldtext">{item.title}</h3>
          <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-fg2">{itemExcerpt(item)}</p>
          <p className="mt-2 text-[11px] text-fg3">
            {formatDate(item.published_at)} · {item.author_name}
          </p>
        </div>
      </Link>
    </article>
  );
}
