import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DemoNewsPage } from "@/components/DemoNews";
import { NewsAdminButton } from "@/components/NewsAdminButton";
import { NewsCard } from "@/components/NewsCard";
import { NewsFeatured } from "@/components/NewsFeatured";
import { NewsTabs } from "@/components/NewsTabs";
import { UpcomingFilms } from "@/components/UpcomingFilms";
import { listFilms } from "@/lib/data";
import { countNews, hasNews, listNews, pinnedNews } from "@/lib/data/news";
import { newsEnabled } from "@/lib/features";
import { showDemoSections } from "@/lib/demo-sections";
import { categoryByKey, featuredSplit, type NewsItem, NEWS_PAGE_SIZE, parseMuc, parseTag } from "@/lib/news";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const MAX_PAGES = 10;

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const sp = await searchParams;
  const cat = categoryByKey(parseMuc(sp.muc) ?? "");
  const title = cat ? `Tin tức ${cat.label}` : "Tin tức điện ảnh";
  return {
    title,
    description: "Tin tức điện ảnh mới nhất: phim rạp, phim sắp ra mắt, giải thưởng, phim Hàn, anime, Hollywood và phim Việt.",
    // Trang lọc (thể loại, thẻ, trang sau) trỏ về trang gốc để không loãng chỉ mục.
    alternates: { canonical: "/tin-tuc" },
  };
}

export default async function NewsPage({ searchParams }: Props) {
  if (!newsEnabled()) notFound();
  const sp = await searchParams;
  if (!(await hasNews())) {
    // Chưa có bài thật: bản xem trước giữ trang mẫu, bản thật không có trang này.
    if (!showDemoSections()) notFound();
    return <DemoNewsPage />;
  }

  const muc = parseMuc(sp.muc);
  const the = parseTag(sp.the);
  const page = Math.min(Math.max(Math.trunc(Number(typeof sp.trang === "string" ? sp.trang : 1)) || 1, 1), MAX_PAGES);
  const showBlock = !the;
  const BLOCK = 4;

  const [list, pinned, total, upcoming] = await Promise.all([
    listNews({ muc, the, limit: page * NEWS_PAGE_SIZE + (showBlock ? BLOCK : 0) }),
    showBlock ? pinnedNews(muc, BLOCK) : Promise.resolve([] as NewsItem[]),
    countNews(),
    // Khối phim sắp ra mắt chỉ ở trang đầu, không lọc.
    !the && !muc && page === 1 ? listFilms({ status: "coming_soon", limit: 6 }) : Promise.resolve([]),
  ]);
  const union = [...pinned, ...list.items.filter((i) => !pinned.some((p) => p.id === i.id))];
  const { main, side, rest } = showBlock ? featuredSplit(union) : { main: null, side: [] as NewsItem[], rest: list.items };
  const byDate = (a: NewsItem, b: NewsItem) => Date.parse(b.published_at) - Date.parse(a.published_at);
  const grid = [...rest].sort(byDate).slice(0, page * NEWS_PAGE_SIZE);
  const hasMore = list.items.length < list.total && page < MAX_PAGES;
  const more = new URLSearchParams();
  if (muc) more.set("muc", muc);
  more.set("trang", String(page + 1));
  const cat = categoryByKey(muc ?? "");

  return (
    <div className="wrap">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h1 className="sec-title flex flex-wrap items-center gap-2 text-2xl">
          <span aria-hidden>📰</span>
          Tin tức điện ảnh
          <span className="rounded bg-[rgba(196,125,16,0.12)] px-2 py-0.5 font-sans text-[11px] font-bold uppercase tracking-wider text-goldtext">{total} bài</span>
        </h1>
        <NewsAdminButton />
      </div>
      <NewsTabs active={muc} />
      {the && (
        <p className="mb-4 flex flex-wrap items-center gap-2 text-sm text-fg2">
          Đang lọc theo thẻ <strong>#{the}</strong>
          <Link href={muc ? `/tin-tuc?muc=${muc}` : "/tin-tuc"} prefetch={false} className="font-medium text-goldtext underline">
            Bỏ lọc
          </Link>
        </p>
      )}
      {main && <NewsFeatured main={main} side={side} />}
      <UpcomingFilms films={upcoming} />
      {grid.length > 0 ? (
        <section aria-label="Tin tức mới nhất">
          <h2 className="sec-title mb-3">🌟 Tin tức mới nhất</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {grid.map((n) => (
              <NewsCard key={n.id} item={n} />
            ))}
          </div>
        </section>
      ) : (
        !main && <p className="card p-6 text-sm text-fg2">{cat ? `Chưa có bài nào ở mục ${cat.label}.` : "Chưa có bài nào."}</p>
      )}
      {hasMore && (
        <p className="mt-6 text-center">
          <Link href={`/tin-tuc?${more}`} prefetch={false} className="btn-ghost">
            Xem thêm
          </Link>
        </p>
      )}
    </div>
  );
}
