import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FilmGrid } from "@/components/FilmRow";
import { ReviewCard } from "@/components/ReviewCard";
import { listFilms, listReviews } from "@/lib/data";
import { categoryPath, REVIEW_CATEGORIES } from "@/lib/review-page";

export const revalidate = 300;
export const generateStaticParams = () => [];

type Props = { params: Promise<{ slug: string }> };

const PILL = "chip shrink-0 aria-[current=page]:!border-goldtext aria-[current=page]:!bg-goldtext aria-[current=page]:!text-white";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const slug = (await params).slug;
  const c = REVIEW_CATEGORIES.find((x) => x.slug === slug);
  if (!c) return { title: "Không tìm thấy loại phim" };
  return { title: `Review ${c.name}`, description: c.blurb, alternates: { canonical: categoryPath(c.slug) } };
}

/** Trang một loại phim (T54): phim của loại đó và các bài review của chúng. */
export default async function CategoryPage({ params }: Props) {
  const slug = (await params).slug;
  const category = REVIEW_CATEGORIES.find((x) => x.slug === slug);
  if (!category) notFound();
  const films = await listFilms({ ...category.query, sort: "new", limit: 60 });
  const reviews = films.length ? await listReviews({ filmIds: films.map((f) => f.id), sort: "new", limit: 40 }) : [];

  return (
    <div className="wrap">
      <h1 className="sec-title mb-1">Review {category.name}</h1>
      <p className="mb-4 text-sm text-fg2">{category.blurb}</p>
      <nav aria-label="Loại phim" className="-mx-4 mb-6 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
        <Link href="/review" className={PILL} prefetch={false}>
          Tất cả
        </Link>
        {REVIEW_CATEGORIES.map((c) => (
          <Link key={c.slug} href={categoryPath(c.slug)} className={PILL} aria-current={c.slug === category.slug ? "page" : undefined} prefetch={false}>
            {c.name}
          </Link>
        ))}
      </nav>
      <section className="mb-10">
        <h2 className="sec-title mb-3">Phim</h2>
        <FilmGrid films={films} empty="Chưa có phim thuộc loại này." />
      </section>
      <section>
        <h2 className="sec-title mb-3">Bài review</h2>
        {reviews.length ? (
          <div className="grid gap-4 sm:grid-cols-2">
            {reviews.map((r) => (
              <ReviewCard key={r.id} review={r} />
            ))}
          </div>
        ) : (
          <p className="card p-6 text-sm text-fg2">Chưa có review cho loại phim này.</p>
        )}
      </section>
    </div>
  );
}
