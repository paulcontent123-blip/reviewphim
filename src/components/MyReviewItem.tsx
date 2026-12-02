import Link from "next/link";
import type { MyReview } from "@/lib/data/profile";
import { reviewStatusLabel } from "@/lib/profile";
import { excerpt, formatDate } from "@/lib/text";

/** Mục review của chính mình ở trang cá nhân. Bài đang bị ẩn không có liên kết (trang bài chỉ mở được bài công khai). */
export function MyReviewItem({ review }: { review: MyReview }) {
  const status = reviewStatusLabel(review.status);
  const title = review.title ?? "(Không có tiêu đề)";
  return (
    <article className="border-t border-line py-4 first:border-t-0 first:pt-0">
      <div className="flex items-center gap-3">
        <Link href={`/phim/${review.film.slug}`} className="min-w-0 flex-1 truncate text-sm font-semibold hover:underline">
          {review.film.title}
        </Link>
        {status && <span className="shrink-0 rounded bg-crimson/10 px-2 py-0.5 text-[11px] font-bold text-crimson">{status}</span>}
        <span className="shrink-0 text-sm font-bold">★ {review.score}/10</span>
      </div>
      <h3 className="mt-1 font-display font-bold leading-snug">
        {status ? (
          title
        ) : (
          <Link href={`/review/${review.slug}`} className="hover:underline">
            {title}
          </Link>
        )}
      </h3>
      {review.content && <p className="mt-1 line-clamp-2 text-sm leading-relaxed text-fg2">{excerpt(review.content)}</p>}
      <p className="mt-2 text-xs text-fg3">
        {formatDate(review.published_at)} · ♥ {review.likes} Hữu ích
      </p>
    </article>
  );
}
