import Image from "next/image";
import Link from "next/link";
import { excerpt, initials, smallBackdrop } from "@/lib/text";
import type { Review } from "@/lib/types";

/** Thẻ "Review nổi bật" theo demo v4: ảnh bìa ngang phía trên, nhãn, tiêu đề, trích đoạn, tác giả và điểm. */
export function FeaturedReviewCard({ review }: { review: Review }) {
  // Ảnh nền của phim; view chưa có cột này (trước migration 0009) hoặc phim không có ảnh nền thì dùng poster cắt ngang.
  const cover = smallBackdrop(review.film_backdrop_url ?? null) ?? review.film_poster_url;
  return (
    <article className="card overflow-hidden">
      <Link href={`/review/${review.slug}`} className="relative block h-36 bg-gradient-to-br from-bg4 to-[#cfc7b8]" tabIndex={-1} aria-hidden>
        {cover && <Image src={cover} alt="" fill sizes="(min-width: 1024px) 460px, 100vw" className="object-cover object-top" />}
        <span className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-bg2 to-transparent" />
      </Link>
      <div className="p-4 pt-2">
        <Link href={`/phim/${review.film_slug}`} className="text-[11px] font-bold uppercase tracking-wide text-goldtext">
          {review.film_title}
        </Link>
        <h3 className="mt-1 font-display text-lg font-bold leading-snug">
          <Link href={`/review/${review.slug}`} className="hover:underline">
            {review.title}
          </Link>
        </h3>
        <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-fg2">
          {review.spoiler ? "Bài viết có tiết lộ nội dung phim." : excerpt(review.content)}
        </p>
        <div className="mt-3 flex items-center justify-between gap-2 text-xs text-fg3">
          <span className="flex min-w-0 items-center gap-2">
            <span aria-hidden className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-goldtext text-[10px] font-bold text-white">
              {initials(review.author_name)}
            </span>
            <span className="truncate">
              {review.author_name} · {review.likes} hữu ích
              {review.locked && <strong className="text-goldtext"> · Premium</strong>}
            </span>
          </span>
          <span className="shrink-0 font-bold text-fg">★ {review.score}/10</span>
        </div>
      </div>
    </article>
  );
}
