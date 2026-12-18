import type { MetadataRoute } from "next";
import { listSitemap } from "@/lib/data";
import { listNewsSitemap } from "@/lib/data/news";
import { newsEnabled, watchEnabled } from "@/lib/features";
import { siteUrl } from "@/lib/env";
import { GENRES } from "@/lib/genres";
import { legalSitemapPaths } from "@/lib/legal";
import { LIST_PAGES } from "@/lib/list-pages";
import { partnerEmail } from "@/lib/partner";
import { categoryPath, REVIEW_CATEGORIES } from "@/lib/review-page";

export const revalidate = 3600;

// Priority theo tech spec mục 6: phim 0.9 > review 0.8 > trang tĩnh 0.5.
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [{ films, reviews }, news] = await Promise.all([listSitemap(), listNewsSitemap()]);
  const years = [...new Set(films.map((f) => f.year).filter((y): y is number => y !== null))];
  return [
    { url: siteUrl, priority: 0.5 },
    { url: `${siteUrl}/review`, priority: 0.5 },
    ...films.map((f) => ({ url: `${siteUrl}/phim/${f.slug}`, lastModified: f.updated_at, priority: 0.9 })),
    ...reviews.map((r) => ({ url: `${siteUrl}/review/${r.slug}`, lastModified: r.published_at, priority: 0.8 })),
    ...(newsEnabled() && news.length ? [{ url: `${siteUrl}/tin-tuc`, priority: 0.5 }] : []),
    ...(newsEnabled() ? news : []).map((n) => ({ url: `${siteUrl}/tin-tuc/${n.slug}`, lastModified: n.updated_at, priority: 0.7 })),
    ...REVIEW_CATEGORIES.map((c) => ({ url: `${siteUrl}${categoryPath(c.slug)}`, priority: 0.6 })),
    ...GENRES.map((g) => ({ url: `${siteUrl}/the-loai/${g.slug}`, priority: 0.5 })),
    ...years.map((y) => ({ url: `${siteUrl}/nam/${y}`, priority: 0.5 })),
    ...Object.values(LIST_PAGES)
      .filter((p) => watchEnabled() || p.path !== "/xem-truc-tuyen")
      .map((p) => ({ url: `${siteUrl}${p.path}`, priority: 0.5 })),
    ...(partnerEmail() ? [{ url: `${siteUrl}/hop-tac`, priority: 0.3 }] : []),
    // Chỉ khi văn bản pháp lý đã được duyệt (LEGAL_APPROVED).
    ...legalSitemapPaths().map((path) => ({ url: `${siteUrl}${path}`, priority: 0.3 })),
  ];
}
