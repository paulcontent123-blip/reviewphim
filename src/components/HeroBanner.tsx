import Image from "next/image";
import Link from "next/link";
import { watchEnabled } from "@/lib/features";
import { genreByName } from "@/lib/genres";
import { platformTag, thumbInfo } from "@/lib/home";
import { otherTitle, smallBackdrop, youtubeId } from "@/lib/text";
import type { Film, Platform } from "@/lib/types";
import { WatchlistButton } from "./WatchlistButton";

const CHIP = "relative rounded bg-white/10 px-[9px] py-0.5 text-[10.5px] text-[#F5F0E8]/75 border border-white/10";
const BUTTON = "inline-flex min-h-[44px] items-center gap-2 rounded-[9px] px-[22px] text-[13px] font-bold";

/** Ảnh lớn đầu trang chủ theo demo v4: nền tối đặc, hình mờ, nội dung sát đáy, cột 3 ô phim khác bên phải (từ 1024px). */
export function HeroBanner({ film, platforms, thumbs = [] }: { film: Film; platforms: Platform[]; thumbs?: Film[] }) {
  const genres = (film.genres ?? []).flatMap((name) => genreByName(name) ?? []).slice(0, 3);
  const hasLinks = watchEnabled() && platforms.length > 0;
  const tag = watchEnabled() ? platformTag(platforms) : null;
  const hasTrailer = Boolean(youtubeId(film.trailer_url));
  return (
    <section className="relative mb-8 flex min-h-[420px] items-end overflow-hidden rounded-2xl bg-[#0a0a14] text-white">
      {/* Banner của phim nổi bật ở độ đậm vừa phải (T31); lớp phủ bên dưới giữ chữ bên trái đọc rõ. */}
      {film.backdrop_url && <Image src={film.backdrop_url} alt="" fill priority sizes="100vw" className="pointer-events-none object-cover opacity-35" />}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,rgba(10,10,20,.98)_28%,rgba(10,10,20,.4)_68%,rgba(10,10,20,.08))]" />
      <div className="absolute inset-0 bg-[linear-gradient(to_top,rgba(10,10,20,.96)_0%,transparent_55%)]" />
      {thumbs.length > 0 && (
        <ul aria-label="Phim khác" className="absolute inset-y-0 right-0 z-[1] hidden w-[35%] grid-rows-3 gap-1 p-1 lg:grid">
          {thumbs.map((t) => {
            const art = smallBackdrop(t.backdrop_url) ?? t.poster_url;
            const info = thumbInfo(t);
            // Rê chuột hoặc Tab vào ô thì hiện thông tin cơ bản (T30). Chữ nằm trong liên kết nên trình đọc màn hình vẫn đọc được.
            const SHOW = "opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100";
            return (
              <li key={t.id} className="min-h-0">
                <Link
                  href={`/phim/${t.slug}`}
                  className="group relative block h-full overflow-hidden rounded-[7px] bg-[#2a2833] opacity-70 transition-opacity duration-150 hover:opacity-100 focus-visible:opacity-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-300"
                  prefetch={false}
                >
                  {art && <Image src={art} alt="" fill sizes="35vw" className="object-cover object-top" />}
                  {info.status && (
                    <span className={`pointer-events-none absolute left-2 top-2 rounded bg-black/70 px-1.5 py-0.5 text-[10px] font-bold text-white ${SHOW}`}>{info.status}</span>
                  )}
                  <span
                    data-thumb-info
                    className={`pointer-events-none absolute inset-x-0 bottom-0 block bg-[linear-gradient(to_top,rgba(10,10,20,.95),transparent)] p-2.5 pt-8 ${SHOW}`}
                  >
                    <span className="block line-clamp-1 text-[13px] font-bold text-white">{t.title}</span>
                    {info.meta && <span className="block text-[11px] text-white/75">{info.meta}</span>}
                    <span className="block text-[11px] font-semibold text-amber-300">{info.score}</span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      <div className="relative z-[2] max-w-[560px] px-5 pb-9 pt-7 sm:px-7">
        <p className="flex items-center gap-[7px] text-[10px] font-bold uppercase tracking-[0.12em] text-red-400">
          <span aria-hidden className="h-0.5 w-[22px] bg-red-500" />
          Phim nổi bật tuần này
        </p>
        <h1 className="mt-2.5 font-display text-4xl font-bold leading-[1.1] text-[#F5F0E8]">{film.title}</h1>
        <p className="mt-1.5 text-[13px] italic text-[#F5F0E8]/60">
          {[otherTitle(film.title, film.original_title), film.year, film.country].filter(Boolean).join(" · ")}
        </p>
        {(genres.length > 0 || tag) && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {genres.map((g) => (
              <Link key={g.slug} href={`/the-loai/${g.slug}`} className={`${CHIP} before:absolute before:-inset-x-1 before:-inset-y-3 before:content-['']`} prefetch={false}>
                {g.name}
              </Link>
            ))}
            {tag && <span className={CHIP}>{tag}</span>}
          </div>
        )}
        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1">
          {film.imdb_score !== null && <span className="rounded-[3px] bg-[#F5C518] px-[7px] py-0.5 text-[10px] font-extrabold text-black">IMDb {film.imdb_score}</span>}
          {film.site_score !== null ? (
            <>
              <span className="text-[28px] font-extrabold leading-none text-[#F5C870]">{film.site_score}</span>
              <span className="text-[10px] text-[#F5F0E8]/60">/ 10 · {film.vote_count} đánh giá</span>
            </>
          ) : (
            <span className="text-[12px] text-[#F5F0E8]/60">Chưa có đánh giá</span>
          )}
        </div>
        {film.synopsis && <p className="mt-3 line-clamp-3 max-w-[440px] text-[12.5px] leading-[1.65] text-[#F5F0E8]/70">{film.synopsis}</p>}
        <div className="mt-[18px] flex flex-wrap gap-2">
          {/* Xem Phim dẫn tới phần "Xem ở đâu" của trang phim: web không phát phim, chỉ liệt kê nền tảng bên ngoài. */}
          {hasLinks ? (
            <Link href={`/phim/${film.slug}#xem-o-dau`} className={`${BUTTON} bg-[#E8A040] text-[#0a0a14]`}>
              <span aria-hidden>▶</span> Xem Phim
            </Link>
          ) : (
            <Link href={`/phim/${film.slug}`} className={`${BUTTON} bg-[#E8A040] text-[#0a0a14]`}>
              Chi tiết
            </Link>
          )}
          {hasTrailer && (
            <Link href={`/phim/${film.slug}#trailer`} className={`${BUTTON} border border-white/15 bg-white/10 px-[18px] font-semibold text-[#F5F0E8]/90`}>
              <span aria-hidden>▷</span> Trailer
            </Link>
          )}
          <WatchlistButton filmId={film.id} />
        </div>
      </div>
    </section>
  );
}
