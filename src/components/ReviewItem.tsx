import Link from "next/link";
import { excerpt, formatDate, initials } from "@/lib/text";
import { LikeButton } from "./LikeButton";
import { ShareButton } from "./ShareButton";
import type { Review } from "@/lib/types";

/** Mục review dọc ở trang phim (r-item của demo). */
export function ReviewItem({ review }: { review: Review }) {
  const hidden = review.spoiler || review.locked;
  return (
    <article className="border-t border-line py-4 first:border-t-0 first:pt-0">
      <div className="flex items-center gap-3">
        <span aria-hidden className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-bg4 text-sm font-bold text-fg2">
          {initials(review.author_name)}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{review.author_name}</p>
          <p className="text-xs text-fg3">{formatDate(review.published_at)}</p>
        </div>
        <span className="text-sm font-bold">★ {review.score}/10</span>
      </div>
      <h3 className="mt-2 font-display font-bold leading-snug">
        <Link href={`/review/${review.slug}`} className="hover:underline">
          {review.title}
        </Link>
      </h3>
      <p className="mt-1 line-clamp-3 text-sm leading-relaxed text-fg2">
        {review.spoiler ? "Bài viết có tiết lộ nội dung phim." : excerpt(review.content)}
        {review.locked && <strong className="text-goldtext"> Premium</strong>}
      </p>
      <div className="mt-2 flex flex-wrap items-start gap-x-3 gap-y-1 text-xs text-fg3">
        <LikeButton reviewId={review.id} slug={review.slug} likes={review.likes} />
        <ShareButton title={review.title} path={`/review/${review.slug}`} className="btn-ghost" statusClass="text-fg3" />
        <Link href={`/review/${review.slug}`} className="inline-flex min-h-[44px] items-center font-medium text-goldtext">
          {hidden ? "Mở bài" : "Đọc tiếp"} →
        </Link>
      </div>
    </article>
  );
}
