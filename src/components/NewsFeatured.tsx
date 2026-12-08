import Link from "next/link";
import { itemExcerpt, type NewsItem } from "@/lib/news";
import { formatDate } from "@/lib/text";
import { NewsCover } from "./NewsCover";

/** Khối bài nổi bật (nf-main và nf-side của demo): một bài lớn và tối đa ba bài nhỏ. */
export function NewsFeatured({ main, side }: { main: NewsItem; side: NewsItem[] }) {
  return (
    <section aria-label="Bài nổi bật" className="mb-8 grid gap-4 lg:grid-cols-2">
      <article className="card group overflow-hidden transition hover:border-gold">
        <Link href={`/tin-tuc/${main.slug}`} className="block" prefetch={false}>
          <NewsCover category={main.category} src={main.cover_url} className="h-52 text-6xl sm:h-64" />
          <div className="p-4">
            <h2 className="font-display text-xl font-bold leading-snug group-hover:text-goldtext">{main.title}</h2>
            <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-fg2">{itemExcerpt(main)}</p>
            <p className="mt-3 text-xs text-fg3">
              {formatDate(main.published_at)} · {main.author_name}
            </p>
          </div>
        </Link>
      </article>
      {side.length > 0 && (
        <ul className="grid content-start gap-3">
          {side.map((n) => (
            <li key={n.id}>
              <Link href={`/tin-tuc/${n.slug}`} prefetch={false} className="card group flex min-h-[72px] items-stretch overflow-hidden transition hover:border-gold">
                <NewsCover category={n.category} src={n.cover_url} label={false} className="w-24 shrink-0 text-2xl sm:w-32" />
                <span className="min-w-0 p-3">
                  <span className="block text-[13px] font-bold leading-snug group-hover:text-goldtext">{n.title}</span>
                  <span className="mt-1 block text-[11px] text-fg3">{formatDate(n.published_at)}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
