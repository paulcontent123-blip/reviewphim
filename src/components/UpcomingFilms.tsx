import Link from "next/link";
import { smallPoster } from "@/lib/text";
import type { Film } from "@/lib/types";
import { Poster } from "./Poster";
import { SectionHeading } from "./SectionHeading";

/** Khối "Phim sắp ra mắt" ở trang Tin tức. Web chỉ lưu năm phát hành nên không có ngày hay đếm ngược. Không có phim thì không hiện. */
export function UpcomingFilms({ films }: { films: Film[] }) {
  if (films.length === 0) return null;
  return (
    <section className="mb-8" aria-label="Phim sắp ra mắt">
      <SectionHeading title="📅 Phim sắp ra mắt" href="/sap-chieu" />
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {films.map((f) => (
          <li key={f.id}>
            <Link href={`/phim/${f.slug}`} prefetch={false} className="card flex min-h-[72px] items-center gap-3 p-2 hover:border-gold">
              <span className="relative block h-[60px] w-10 shrink-0 overflow-hidden rounded">
                {f.poster_url ? <Poster src={smallPoster(f.poster_url)} title={f.title} compact /> : <span className="block h-full w-full bg-gradient-to-br from-bg4 to-[#cfc7b8]" />}
              </span>
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold">{f.title}</span>
                <span className="block truncate text-xs text-fg3">{[f.year, f.genres?.[0], "Sắp chiếu"].filter(Boolean).join(" · ")}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
