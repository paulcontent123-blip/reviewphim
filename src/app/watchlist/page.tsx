import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { WatchlistCard } from "@/components/WatchlistCard";
import { listWatchlist } from "@/lib/data/watchlist";
import { hasSupabase } from "@/lib/env";
import { sessionClient } from "@/lib/supabase/server";
import { groupByKind, parseTab, viewHref, WL_VIEWS } from "@/lib/watchlist";

export const metadata: Metadata = {
  title: "Watchlist của tôi",
  robots: { index: false, follow: false },
};

type Props = { searchParams: Promise<{ tab?: string | string[] }> };

export default async function WatchlistPage({ searchParams }: Props) {
  const tab = parseTab((await searchParams).tab);
  if (!hasSupabase) {
    return (
      <div className="wrap">
        <h1 className="sec-title mb-3">Watchlist của tôi</h1>
        <p className="card p-6 text-sm text-fg2">Chưa nối Supabase nên chưa dùng được Watchlist.</p>
      </div>
    );
  }
  const db = await sessionClient();
  const { data } = await db.auth.getUser();
  if (!data.user) redirect(`/dang-nhap?next=${encodeURIComponent(viewHref(tab))}`);
  const groups = groupByKind(await listWatchlist(db, tab));

  return (
    <div className="wrap">
      <div className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-2">
        <h1 className="sec-title flex items-center gap-2">
          <span aria-hidden>📚</span>
          Watchlist của tôi
        </h1>
        <nav aria-label="Trạng thái" className="flex flex-wrap gap-1.5">
          {WL_VIEWS.map((t) => (
            <Link key={t.view} href={viewHref(t.view)} aria-current={t.view === tab ? "page" : undefined}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-line bg-bg3 px-4 text-[13px] font-semibold text-fg2 transition hover:border-gold aria-[current=page]:border-goldtext aria-[current=page]:bg-goldtext aria-[current=page]:text-white"
            >
              <span aria-hidden>{t.icon}</span>
              {t.label}
            </Link>
          ))}
        </nav>
      </div>
      {groups.length === 0 && (
        <p className="card p-6 text-sm text-fg2">
          Chưa có phim nào ở mục này.{" "}
          <Link href="/review" className="font-semibold text-goldtext underline">
            Tìm phim để thêm
          </Link>
          .
        </p>
      )}
      {groups.map((g) => (
        <section key={g.title} className="mb-7">
          <h2 className="mb-3 flex items-center gap-2 border-b-2 border-gold pb-2 font-display text-base font-bold">
            <span aria-hidden>{g.title === "Phim bộ" ? "📺" : "🎬"}</span>
            {g.title}
          </h2>
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-3">
            {g.items.map((item) => (
              <WatchlistCard key={item.film.id} item={item} />
            ))}
          </ul>
        </section>
      ))}
      <p className="text-xs text-fg3">Tiến độ tập được lưu trên trình duyệt này, chưa đồng bộ giữa các thiết bị.</p>
    </div>
  );
}
