import Link from "next/link";
import { AppCta } from "@/components/AppCta";
import { NewsList } from "@/components/DemoNews";
import { ReviewCard } from "@/components/ReviewCard";
import { FeaturedReviewCard } from "@/components/FeaturedReviewCard";
import { FilmRow } from "@/components/FilmRow";
import { HeroBanner } from "@/components/HeroBanner";
import { HomeNews } from "@/components/HomeNews";
import { NewsSidebar } from "@/components/NewsSidebar";
import { PartnerSnippet } from "@/components/PartnerSnippet";
import { RankingSidebar } from "@/components/RankingSidebar";
import { SectionHeading } from "@/components/SectionHeading";
import { WatchPlatforms } from "@/components/WatchPlatforms";
import { listFilms, listReviews, listWatchPlatforms } from "@/lib/data";
import { listNews } from "@/lib/data/news";
import { newsEnabled, watchEnabled } from "@/lib/features";
import { showDemoSections } from "@/lib/demo-sections";
import { GENRES } from "@/lib/genres";
import { heroThumbs, pickHero } from "@/lib/home";
import { LIST_PAGES } from "@/lib/list-pages";
import { partnerEmail, showPartner } from "@/lib/partner";
import { categoryPath, REVIEW_CATEGORIES } from "@/lib/review-page";
import { type NewsItem, sidebarNews } from "@/lib/news";

export const revalidate = 300;

/** Các loại phim có hàng riêng ở trang chủ (T54); đủ chín loại thì trang chủ quá dài nên chỉ lấy sáu. */
const HOME_CATEGORIES = REVIEW_CATEGORIES.filter((c) => ["rap", "sap-chieu", "viet", "han", "au-my", "anime"].includes(c.slug));

export default async function HomePage() {
  // Web chỉ làm review (T54): "Xem trực tuyến" và tin tức chỉ có khi bật công tắc.
  const watch = watchEnabled();
  const news = newsEnabled();
  const [showing, soon, streaming, top, hot, featured, latest, newsData, ...byCategory] = await Promise.all([
    listFilms({ status: "now_showing", limit: 12 }),
    listFilms({ status: "coming_soon", limit: 12 }),
    watch ? listFilms({ status: "streaming", limit: 12 }) : Promise.resolve([]),
    listFilms({ sort: "score", limit: 10 }),
    listFilms({ sort: "votes", limit: 12 }),
    listReviews({ sort: "likes", limit: 4 }),
    listReviews({ sort: "new", limit: 4 }),
    news ? listNews({ limit: 8 }) : Promise.resolve({ items: [] as NewsItem[] }),
    ...HOME_CATEGORIES.map((c) => listFilms({ ...c.query, sort: "new", limit: 12 })),
  ]);
  const hero = pickHero(showing, streaming, soon);
  const thumbs = heroThumbs(hero, showing, streaming, soon);
  const heroPlatforms = hero && watch ? await listWatchPlatforms(hero.id) : [];
  // Khối mẫu (Tin tức, Tải app) chỉ ở máy local và bản xem trước, không lên bản chạy thật (T27).
  const demo = showDemoSections() && news;
  const sideNews = sidebarNews(newsData.items);
  const hasSidebar = top.length > 0 || demo || sideNews.length > 0;

  return (
    <div className="wrap">
      {hero ? <HeroBanner film={hero} platforms={heroPlatforms} thumbs={thumbs} /> : <p className="card mb-8 p-6 text-sm text-fg2">Chưa có phim. Hãy chạy đồng bộ TMDB.</p>}
      {/* Không có gì cho cột phụ thì không chừa cột trống. */}
      <div className={`grid gap-8 ${hasSidebar ? "lg:grid-cols-[minmax(0,1fr)_284px]" : ""}`}>
        <div className="min-w-0">
          {news && <HomeNews items={newsData.items.slice(0, 2)} demo={demo} />}
          {featured.length > 0 && (
            <section className="mb-8">
              <SectionHeading title="Review nổi bật" href="/review?sap-xep=nhieu" />
              <div className="grid gap-4 sm:grid-cols-2">
                {featured.map((r) => (
                  <FeaturedReviewCard key={r.id} review={r} />
                ))}
              </div>
            </section>
          )}
          {latest.length > 0 && (
            <section className="mb-8">
              <SectionHeading title="Review mới" href="/review" />
              <div className="grid gap-4 sm:grid-cols-2">
                {latest.map((r) => (
                  <ReviewCard key={r.id} review={r} />
                ))}
              </div>
            </section>
          )}
          <FilmRow title="Đang hot" label="Nhiều đánh giá" films={hot} ranked href={LIST_PAGES["dang-hot"].path} />
          {HOME_CATEGORIES.map((c, i) => (
            <FilmRow key={c.slug} title={c.name} films={byCategory[i]} href={categoryPath(c.slug)} />
          ))}
          {watch && <FilmRow title="Xem trực tuyến" films={streaming} href={LIST_PAGES["xem-truc-tuyen"].path} />}
          {watch && <WatchPlatforms />}
          {/* Khối hợp tác chỉ hiện ở bản thật khi đã có email liên hệ (T53). */}
          {showPartner(partnerEmail(), demo) && <PartnerSnippet />}
          <section>
            <h2 className="sec-title mb-3">Loại phim</h2>
            <div className="mb-6 flex flex-wrap gap-2">
              {REVIEW_CATEGORIES.map((c) => (
                <Link key={c.slug} href={categoryPath(c.slug)} className="chip" prefetch={false}>
                  {c.name}
                </Link>
              ))}
            </div>
            <h2 className="sec-title mb-3">Thể loại</h2>
            <div className="flex flex-wrap gap-2">
              {GENRES.map((g) => (
                <Link key={g.slug} href={`/the-loai/${g.slug}`} className="chip" prefetch={false}>
                  {g.name}
                </Link>
              ))}
            </div>
          </section>
        </div>
        {hasSidebar && (
          <div className="min-w-0 space-y-4">
            <RankingSidebar films={top} />
            <NewsSidebar items={sideNews} />
            {demo && (
              <>
                {newsData.items.length === 0 && <NewsList />}
                <AppCta />
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
