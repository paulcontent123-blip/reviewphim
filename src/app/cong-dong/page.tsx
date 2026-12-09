import type { Metadata } from "next";
import Link from "next/link";
import { CommunityMenu, TagCloud, TopReviewersBox, TrendingBox } from "@/components/CommunitySide";
import { MyHiddenPosts } from "@/components/MyHiddenPosts";
import { PostCard } from "@/components/PostCard";
import { PostComposer } from "@/components/PostComposer";
import { ReviewCard } from "@/components/ReviewCard";
import { communityHref, COMMUNITY_MENU, parseBefore, parseMuc, parseTag } from "@/lib/community";
import { getTopReviewers, getTopTags, getTrending, listFilmOptions, listPosts } from "@/lib/data/community";
import { listReviews } from "@/lib/data";

// Nội dung người dùng chưa kiểm duyệt đủ để lập chỉ mục (T40 R9).
export const metadata: Metadata = {
  title: "Cộng đồng",
  description: "Chia sẻ cảm nhận về phim, theo dõi hashtag đang được bàn tán.",
  robots: { index: false, follow: true },
};

const POSTS_REVIEW = 20;

type Search = Record<string, string | string[] | undefined>;

export default async function CommunityPage({ searchParams }: { searchParams: Promise<Search> }) {
  const params = await searchParams;
  const muc = parseMuc(params.muc);
  const tag = parseTag(params.tag);
  const before = parseBefore(params.before);
  const phim = typeof params.phim === "string" && /^[a-z0-9-]+$/.test(params.phim) ? params.phim : null;

  const [films, trending, tags, reviewers, feed, reviews] = await Promise.all([
    listFilmOptions(),
    getTrending(),
    getTopTags(),
    getTopReviewers(),
    muc === "review" ? { posts: [], hasMore: false } : listPosts({ muc, tag, phim, before }),
    muc === "review" ? listReviews({ limit: POSTS_REVIEW }) : [],
  ]);
  const defaultFilm = films.find((f) => f.slug === phim)?.id;
  const last = feed.posts.at(-1);
  const heading = COMMUNITY_MENU.find((m) => m.muc === muc)!.label;
  const filtered = Boolean(tag || phim);

  return (
    <div className="wrap">
      <h1 className="sr-only">Cộng đồng</h1>
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-[200px_minmax(0,1fr)_240px]">
        <div className="order-1 min-w-0 lg:order-none">
          <CommunityMenu active={muc} />
          <div className="hidden lg:block">
            <TagCloud tags={tags} />
          </div>
        </div>

        <div className="order-2 min-w-0 lg:order-none">
          <PostComposer films={films} defaultFilm={defaultFilm} />
          <MyHiddenPosts />
          {filtered && (
            <p className="mb-3 flex flex-wrap items-center gap-2 text-sm text-fg2">
              Đang lọc: {tag && <strong>#{tag}</strong>}
              {phim && <strong>phim {films.find((f) => f.slug === phim)?.title ?? phim}</strong>}
              <Link href={communityHref({ muc })} className="more" prefetch={false}>
                Bỏ lọc
              </Link>
            </p>
          )}
          {muc === "review" ? (
            <section aria-label="Review mới đăng" className="space-y-3">
              {reviews.length === 0 && <p className="card p-6 text-sm text-fg2">Chưa có review nào.</p>}
              {reviews.map((r) => (
                <ReviewCard key={r.id} review={r} />
              ))}
            </section>
          ) : (
            <section aria-label={heading} className="space-y-3">
              {feed.posts.length === 0 && (
                <p className="card p-6 text-sm text-fg2">{filtered || muc !== "tat-ca" ? "Chưa có bài nào ở mục này." : "Chưa có bài nào. Hãy là người đầu tiên chia sẻ!"}</p>
              )}
              {feed.posts.map((p) => (
                <PostCard key={p.id} post={p} />
              ))}
              {feed.hasMore && last && (
                <Link href={communityHref({ muc, tag, phim, before: last.created_at })} className="btn-ghost w-full justify-center" prefetch={false}>
                  Xem thêm
                </Link>
              )}
              {before && (
                <Link href={communityHref({ muc, tag, phim })} className="more" prefetch={false}>
                  Về bài mới nhất
                </Link>
              )}
            </section>
          )}
        </div>

        <div className="order-3 min-w-0 lg:order-none">
          <TrendingBox tags={trending} />
          <TopReviewersBox reviewers={reviewers} />
          <div className="lg:hidden">
            <TagCloud tags={tags} />
          </div>
        </div>
      </div>
    </div>
  );
}
