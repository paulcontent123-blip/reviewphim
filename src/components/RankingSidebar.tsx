import Link from "next/link";
import { smallPoster } from "@/lib/text";
import type { Film } from "@/lib/types";
import { Poster } from "./Poster";

const COLORS = ["text-crimson", "text-goldtext", "text-[#1f6e36]"];

/** Cột phụ "Đánh giá cao" theo demo v4: số thứ tự, poster nhỏ, tên, năm và thể loại, điểm và số đánh giá. */
export function RankingSidebar({ films }: { films: Film[] }) {
  if (!films.length) return null;
  return (
    <aside className="card h-fit overflow-hidden">
      <h2 className="border-b-2 border-gold px-4 py-3 text-[11px] font-extrabold uppercase tracking-wider text-fg2">Top 10 đánh giá cao</h2>
      <ol className="px-4">
        {films.slice(0, 10).map((f, i) => (
          <li key={f.id}>
            <Link href={`/phim/${f.slug}`} className="flex min-h-[56px] items-center gap-3 border-b border-line py-2 last:border-b-0 hover:bg-bg3">
              <span className={`w-5 text-center font-display text-lg font-bold ${COLORS[i] ?? "text-fg3"}`}>{i + 1}</span>
              <span className="relative block h-[42px] w-7 shrink-0 overflow-hidden rounded">
                {/* Ô quá nhỏ để in tên phim khi chưa có poster, nên dùng ô trơn. */}
                {f.poster_url ? <Poster src={smallPoster(f.poster_url)} title={f.title} compact /> : <span className="block h-full w-full bg-gradient-to-br from-bg4 to-[#cfc7b8]" />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">{f.title}</span>
                <span className="block truncate text-xs text-fg3">{[f.year, f.genres?.[0]].filter(Boolean).join(" · ")}</span>
              </span>
              <span className="shrink-0 text-right">
                <strong className="block text-sm">★ {f.site_score}</strong>
                <span className="block text-[11px] text-fg3">{f.vote_count} đánh giá</span>
              </span>
            </Link>
          </li>
        ))}
      </ol>
    </aside>
  );
}
