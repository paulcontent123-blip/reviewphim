import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActorChip } from "@/components/ActorChip";
import { DetailSection } from "@/components/DetailSection";
import { EpisodeGrid } from "@/components/EpisodeGrid";
import { FilmHero } from "@/components/FilmHero";
import { JsonLd } from "@/components/JsonLd";
import { PostCard } from "@/components/PostCard";
import { RatingWidget } from "@/components/RatingWidget";
import { ReviewItem } from "@/components/ReviewItem";
import { ScoreSummary } from "@/components/ScoreSummary";
import { WatchOptions } from "@/components/WatchOptions";
import { getFilm, listReviews } from "@/lib/data";
import { listPosts } from "@/lib/data/community";
import { watchEnabled } from "@/lib/features";
import { filmFacts, filmTags } from "@/lib/film-detail";
import { movieJsonLd } from "@/lib/jsonld";
import { excerpt, youtubeId } from "@/lib/text";

export const revalidate = 300;
export const generateStaticParams = () => [];

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const film = await getFilm((await params).slug);
  if (!film) return { title: "Không tìm thấy phim" };
  const title = `${film.title} - Review & Đánh giá`;
  return {
    title,
    description: film.synopsis ? excerpt(film.synopsis) : `Điểm đánh giá, review phim ${film.title}.`,
    alternates: { canonical: `/phim/${film.slug}` },
    openGraph: { title, url: `/phim/${film.slug}`, images: film.poster_url ? [film.poster_url] : undefined },
  };
}

export default async function FilmPage({ params }: Props) {
  const film = await getFilm((await params).slug);
  if (!film) notFound();
  const [reviews, { posts }] = await Promise.all([listReviews({ filmId: film.id, limit: 4 }), listPosts({ phim: film.slug })]);
  const trailer = youtubeId(film.trailer_url);
  const episodes = film.total_episodes ?? 1;
  const facts = filmFacts(film);
  const tags = filmTags(film);

  return (
    <>
      <JsonLd data={movieJsonLd(film, reviews)} />
      <FilmHero film={film} hasTrailer={Boolean(trailer)} />
      <div className="wrap">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="order-2 min-w-0 space-y-4 lg:order-1">
            {facts.length > 0 && (
              <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {facts.map((f) => (
                  <div key={f.label} className="rounded-lg bg-bg3 p-3">
                    <dt className="text-[11px] font-semibold uppercase tracking-wide text-fg3">{f.label}</dt>
                    <dd className="text-sm font-semibold">
                      {f.href ? (
                        <Link href={f.href} className="underline">
                          {f.value}
                        </Link>
                      ) : (
                        f.value
                      )}
                    </dd>
                  </div>
                ))}
              </dl>
            )}
            {film.cast.length > 0 && (
              <DetailSection title="Diễn viên">
                <ul className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
                  {film.cast.map((a, i) => (
                    <ActorChip key={i} actor={a} />
                  ))}
                </ul>
              </DetailSection>
            )}
            {film.synopsis && (
              <DetailSection title="Nội dung">
                <p className="leading-relaxed text-fg2">{film.synopsis}</p>
              </DetailSection>
            )}
            {trailer && (
              <DetailSection title="Trailer" id="trailer">
                <iframe
                  className="aspect-video w-full rounded-xl"
                  src={`https://www.youtube-nocookie.com/embed/${trailer}`}
                  title={`Trailer ${film.title}`}
                  loading="lazy"
                  allow="fullscreen; picture-in-picture"
                  referrerPolicy="strict-origin-when-cross-origin"
                />
              </DetailSection>
            )}
            {watchEnabled() && episodes > 1 && <EpisodeGrid filmId={film.id} total={episodes} />}
            <DetailSection
              title="Đánh giá cộng đồng"
              action={
                reviews.length > 0 && (
                  <Link href={`/phim/${film.slug}/review`} className="more">
                    Xem tất cả
                  </Link>
                )
              }
            >
              {film.site_score !== null && film.vote_count > 0 && <ScoreSummary filmSlug={film.slug} score={film.site_score} count={film.vote_count} />}
              {reviews.length ? (
                <div className="mt-4">
                  {reviews.map((r) => (
                    <ReviewItem key={r.id} review={r} />
                  ))}
                </div>
              ) : (
                <p className="mt-2 text-sm text-fg2">Chưa có review. Hãy là người đầu tiên.</p>
              )}
            </DetailSection>
            {/* Bình luận của người xem về phim này (T54): bài Cộng đồng gắn với phim; ảnh sẽ thêm ở đợt sau. */}
            <DetailSection
              title="Bình luận"
              id="binh-luan"
              action={
                <Link href={`/cong-dong?phim=${film.slug}`} className="more" prefetch={false}>
                  Viết bình luận
                </Link>
              }
            >
              {posts.length ? (
                <div className="mt-2 space-y-3">
                  {posts.slice(0, 5).map((p) => (
                    <PostCard key={p.id} post={p} />
                  ))}
                </div>
              ) : (
                <p className="mt-2 text-sm text-fg2">Chưa có bình luận về phim này.</p>
              )}
            </DetailSection>
          </div>
          <div className="order-1 space-y-4 lg:order-2">
            {watchEnabled() && <WatchOptions options={film.watch_options} />}
            <RatingWidget filmId={film.id} filmSlug={film.slug} />
            {tags.length > 0 && (
              <DetailSection title="Tags">
                <ul className="flex flex-wrap gap-2">
                  {tags.map((t) => (
                    <li key={t.href}>
                      <Link href={t.href} prefetch={false} className="chip">
                        {t.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </DetailSection>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
