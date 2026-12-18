import "server-only";
import { cache } from "react";
import { POSTS_PER_PAGE, type CommunityMuc } from "@/lib/community";
import { imagesEnabled } from "@/lib/features";
import { hasSupabase } from "@/lib/env";
import { publicClient } from "@/lib/supabase/public";

export interface Post {
  id: string;
  body: string;
  spoiler: boolean;
  hashtags: string[];
  likes: number;
  created_at: string;
  author_id: string;
  author_name: string;
  author_role: string;
  film_slug: string | null;
  film_title: string | null;
  film_year?: number | null;
  /** Có khi chủ bài đã sửa nội dung hoặc Spoiler (migration 0015). */
  edited_at?: string | null;
  /** Đường dẫn ảnh trong bucket post-images (migration 0017); chỉ đọc khi bật công tắc ảnh. */
  images?: string[];
}

export interface TagCount {
  tag: string;
  posts: number;
}
export interface TopReviewer {
  display_name: string;
  reviews: number;
}
export interface FilmOption {
  id: string;
  slug: string;
  title: string;
}

const BASE_COLUMNS = "id,body,spoiler,hashtags,likes,created_at,author_id,author_name,author_role,film_slug,film_title,edited_at";
/** Cột images chỉ có sau migration 0017, nên chỉ đọc khi công tắc ảnh bật. */
export const postColumns = () => (imagesEnabled() ? `${BASE_COLUMNS},images` : BASE_COLUMNS);

type DbError = { code?: string; message: string } | null;

/** Bản thật có thể chưa chạy migration 0014: chưa có bảng hoặc hàm thì coi như chưa có bài thay vì làm hỏng trang. */
function missing(error: DbError): boolean {
  return error?.code === "PGRST205" || error?.code === "PGRST202" || error?.code === "42P01" || error?.code === "42883";
}

function rows<T>(res: { data: unknown; error: DbError }): T[] {
  if (missing(res.error)) return [];
  if (res.error) throw new Error(`Supabase: ${res.error.message}`);
  return (res.data ?? []) as T[];
}

/** Bài công khai, mới nhất trước (Trending: nhiều lượt thích trong 7 ngày). Mục Review do trang tự lấy từ danh sách review. */
export async function listPosts({
  muc = "tat-ca",
  tag,
  phim,
  before,
}: {
  muc?: CommunityMuc;
  tag?: string | null;
  phim?: string | null;
  before?: string | null;
}): Promise<{ posts: Post[]; hasMore: boolean }> {
  if (!hasSupabase) return { posts: [], hasMore: false };
  let query = publicClient().from("post_feed").select(postColumns()).eq("status", "published");
  if (tag) query = query.contains("hashtags", [tag]);
  if (phim) query = query.eq("film_slug", phim);
  if (muc === "thao-luan") query = query.is("film_id", null);
  if (muc === "spoiler") query = query.eq("spoiler", true);
  if (muc === "trending") {
    query = query.gte("created_at", new Date(Date.now() - 7 * 86400_000).toISOString()).order("likes", { ascending: false });
  } else if (before) {
    query = query.lt("created_at", before);
  }
  const list = rows<Post>(await query.order("created_at", { ascending: false }).order("id").limit(POSTS_PER_PAGE + 1));
  // Năm phim cho nhãn "Tên phim · năm" (view post_feed không có cột này).
  const slugs = [...new Set(list.map((p) => p.film_slug).filter((s): s is string => Boolean(s)))];
  const years = slugs.length ? rows<{ slug: string; year: number | null }>(await publicClient().from("films").select("slug,year").in("slug", slugs)) : [];
  for (const p of list) p.film_year = years.find((y) => y.slug === p.film_slug)?.year ?? null;
  // Trending là bảng xếp hạng, không có trang tiếp theo.
  return { posts: list.slice(0, POSTS_PER_PAGE), hasMore: muc !== "trending" && list.length > POSTS_PER_PAGE };
}

async function tags(days: number, lim: number): Promise<TagCount[]> {
  if (!hasSupabase) return [];
  return rows<TagCount>(await publicClient().rpc("trending_hashtags", { days, lim })).map((t) => ({ tag: t.tag, posts: Number(t.posts) }));
}

/** 5 hashtag nhiều nhất 7 ngày (khối "Trending bây giờ"). */
export const getTrending = cache(() => tags(7, 5));
/** 10 hashtag nhiều nhất 30 ngày (khối "Hashtag nổi bật"). */
export const getTopTags = cache(() => tags(30, 10));

/** 3 người viết nhiều review nhất 7 ngày. */
export const getTopReviewers = cache(async (): Promise<TopReviewer[]> => {
  if (!hasSupabase) return [];
  return rows<TopReviewer>(await publicClient().rpc("top_reviewers", { days: 7, lim: 3 })).map((r) => ({ display_name: r.display_name, reviews: Number(r.reviews) }));
});

/** Đã có bài công khai nào chưa: quyết định có hiện mục "Cộng đồng" trên menu bản thật. */
export const hasPosts = cache(async (): Promise<boolean> => {
  if (!hasSupabase) return false;
  return rows<{ id: string }>(await publicClient().from("posts").select("id").eq("status", "published").limit(1)).length > 0;
});

/** 200 phim mới nhất cho hộp chọn phim trong ô soạn bài. */
export const listFilmOptions = cache(async (): Promise<FilmOption[]> => {
  if (!hasSupabase) return [];
  return rows<FilmOption>(await publicClient().from("films").select("id,slug,title").order("created_at", { ascending: false }).limit(200));
});
