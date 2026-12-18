import Image from "next/image";
import Link from "next/link";
import { heroTags, originalLine } from "@/lib/film-detail";
import type { FilmDetail } from "@/lib/types";
import { Poster } from "./Poster";
import { ShareButton } from "./ShareButton";
import { watchEnabled } from "@/lib/features";
import { WatchlistButton } from "./WatchlistButton";

/** Đầu trang phim tràn chiều rộng, theo demo: nền tối, banner mờ, poster góc dưới trái. */
export function FilmHero({ film, hasTrailer }: { film: FilmDetail; hasTrailer: boolean }) {
  const original = originalLine(film);
  const tags = heroTags(film);
  return (
    <section className="relative flex min-h-[400px] items-end bg-[#0a0a14] text-white">
      {/* Ảnh nền cắt trong khung riêng để menu Watchlist (thả xuống) không bị cắt theo. */}
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        {film.backdrop_url && <Image src={film.backdrop_url} alt="" fill priority sizes="100vw" className="object-cover opacity-35" />}
        <div className="absolute inset-0 bg-[linear-gradient(to_right,rgba(10,10,20,.99)_24%,rgba(10,10,20,.5)_60%,transparent)]" />
        <div className="absolute inset-0 bg-[linear-gradient(to_top,rgba(10,10,20,.97)_0%,transparent_55%)]" />
      </div>
      <div className="relative mx-auto flex w-full max-w-page items-end gap-4 px-4 pb-6 pt-24 sm:gap-6 sm:px-5 sm:pb-8">
        <div className="relative aspect-[27/40] w-[84px] shrink-0 overflow-hidden rounded-lg shadow-lg sm:w-[108px]">
          <Poster src={film.poster_url} title={film.title} priority />
        </div>
        <div className="min-w-0">
          <h1 className="font-display text-2xl font-bold leading-tight sm:text-[28px]">{film.title}</h1>
          {original && <p className="mt-1 text-sm italic text-white/70">{original}</p>}
          {(tags.genres.length > 0 || tags.extra.length > 0) && (
            <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
              {tags.genres.map((g) => (
                <Link
                  key={g.slug}
                  href={`/the-loai/${g.slug}`}
                  prefetch={false}
                  className="inline-flex min-h-[44px] items-center rounded bg-amber-400/20 px-3 font-medium text-amber-300 hover:bg-amber-400/30"
                >
                  {g.name}
                </Link>
              ))}
              {tags.extra.map((t) => (
                <span key={t} className="text-white/80">
                  {t}
                </span>
              ))}
            </div>
          )}
          <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
            {film.imdb_score !== null && <span className="rounded bg-amber-400 px-1.5 text-xs font-bold text-black">IMDb {film.imdb_score}</span>}
            {film.site_score !== null ? (
              <span className="text-xl font-bold text-amber-300">
                ★ {film.site_score}/10 <span className="text-sm font-normal text-white/80">{film.vote_count} đánh giá</span>
              </span>
            ) : (
              <span className="text-sm text-white/80">Chưa có đánh giá</span>
            )}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {watchEnabled() && film.watch_options.length > 0 && (
              <a href="#xem-o-dau" className="btn bg-amber-400 text-black">
                ▶ Xem Phim
              </a>
            )}
            {hasTrailer && (
              <a href="#trailer" className="btn border border-white/40 text-white">
                ▷ Trailer
              </a>
            )}
            <WatchlistButton filmId={film.id} />
            <ShareButton title={film.title} />
          </div>
        </div>
      </div>
    </section>
  );
}
