import type { Metadata } from "next";
import Link from "next/link";
import { FilmGrid, FilmRow } from "@/components/FilmRow";
import { ReviewCard } from "@/components/ReviewCard";
import { ReviewSortSelect } from "@/components/ReviewSortSelect";
import { countReviews, listFilms, listReviews } from "@/lib/data";
import { GENRES } from "@/lib/genres";
import { parseReviewParams, REVIEW_CATEGORIES, reviewHref, SCORES, SORTS } from "@/lib/review-page";

export const metadata: Metadata = {
  title: "Review phim mới nhất",
  description: "Review phim tiếng Việt mới nhất, lọc theo loại phim, thể loại và điểm.",
  alternates: { canonical: "/review" },
};

type Search = Record<string, string | string[] | undefined>;

// Nút lọc loại phim theo demo: nút đang chọn màu vàng.
const PILL = "chip shrink-0 aria-[current=page]:!border-goldtext aria-[current=page]:!bg-goldtext aria-[current=page]:!text-white";

/** Trang danh mục phim theo trang Review của demo v4 (T29); bài review nằm ở phần "Bài review" bên dưới. */
export default async function ReviewsPage({ searchParams }: { searchParams: Promise<Search> }) {
  const params = parseReviewParams(await searchParams);
  const { category, sort, genre, minScore } = params;
  const sortInfo = SORTS.find((s) => s.slug === sort)!;
  const shown = category ? [category] : REVIEW_CATEGORIES;
  const filmLimit = category ? 60 : 12;

  const [groups, reviews, total] = await Promise.all([
    Promise.all(shown.map(async (c) => ({ c, films: await listFilms({ ...c.query, sort: sortInfo.film, limit: filmLimit }) }))),
    listReviews({ genre: genre?.name, minScore: minScore || undefined, sort: sortInfo.review, limit: 40 }),
    countReviews(),
  ]);
  const hasFilms = groups.some((g) => g.films.length > 0);
  // Ô sắp xếp giữ các bộ lọc đang chọn khi gửi.
  const keep: Record<string, string> = {};
  if (category) keep.loai = category.slug;
  if (genre) keep["the-loai"] = genre.slug;
  if (minScore) keep.diem = String(minScore);

  return (
    <div className="wrap">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="sec-title flex flex-wrap items-center gap-2">
          Tất cả Review
          <span className="rounded bg-[rgba(196,125,16,0.12)] px-2 py-0.5 font-sans text-[10px] font-bold uppercase tracking-wider text-goldtext">{total} bài</span>
        </h1>
        <ReviewSortSelect value={sort} keep={keep} />
      </div>

      <nav aria-label="Lọc theo loại phim" className="-mx-4 mb-5 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
        <Link href={reviewHref({ sapXep: sort })} className={PILL} aria-current={category ? undefined : "page"} prefetch={false}>
          Tất cả
        </Link>
        {REVIEW_CATEGORIES.map((c) => (
          <Link key={c.slug} href={reviewHref({ loai: c.slug, sapXep: sort })} className={PILL} aria-current={category?.slug === c.slug ? "page" : undefined} prefetch={false}>
            {c.name}
          </Link>
        ))}
      </nav>

      {category ? (
        <section className="mb-10">
          <h2 className="sec-title mb-3">{category.name}</h2>
          <FilmGrid films={groups[0].films} empty="Chưa có phim thuộc loại này." />
        </section>
      ) : hasFilms ? (
        groups.map(({ c, films }) => <FilmRow key={c.slug} title={c.name} films={films} href={reviewHref({ loai: c.slug, sapXep: sort })} />)
      ) : (
        <p className="card mb-10 p-6 text-sm text-fg2">Chưa có phim.</p>
      )}

      <section>
        <h2 className="sec-title mb-3">Bài review</h2>
        <nav aria-label="Lọc thể loại" className="-mx-4 mb-3 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
          <Link href={reviewHref({ loai: category?.slug, sapXep: sort, diem: minScore })} className="chip shrink-0" aria-current={genre ? undefined : "page"} prefetch={false}>
            Tất cả thể loại
          </Link>
          {GENRES.map((g) => (
            <Link
              key={g.slug}
              href={reviewHref({ loai: category?.slug, sapXep: sort, theLoai: g.slug, diem: minScore })}
              className="chip shrink-0"
              aria-current={genre?.slug === g.slug ? "page" : undefined}
              prefetch={false}
            >
              {g.name}
            </Link>
          ))}
        </nav>
        <nav aria-label="Lọc điểm" className="mb-6 flex flex-wrap gap-2">
          {SCORES.map((s) => (
            <Link key={s} href={reviewHref({ loai: category?.slug, sapXep: sort, theLoai: genre?.slug, diem: s })} className="chip" aria-current={minScore === s ? "page" : undefined} prefetch={false}>
              {s ? `Từ ${s} điểm` : "Mọi điểm"}
            </Link>
          ))}
        </nav>
        {reviews.length ? (
          <div className="grid gap-4 sm:grid-cols-2">
            {reviews.map((r) => (
              <ReviewCard key={r.id} review={r} />
            ))}
          </div>
        ) : (
          <p className="card p-6 text-sm text-fg2">Không có review phù hợp.</p>
        )}
      </section>
    </div>
  );
}
