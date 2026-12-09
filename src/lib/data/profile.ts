import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { splitMyReviews } from "@/lib/profile";
import type { Post } from "@/lib/data/community";

export interface MyReview {
  id: string;
  slug: string;
  title: string | null;
  score: number;
  likes: number;
  status: string;
  published_at: string;
  has_content: boolean;
  film: { slug: string; title: string };
  /** Nội dung của bài đang hiển thị, dùng cho trích đoạn; bài bị ẩn thì null. */
  content: string | null;
}

export interface MyProfile {
  displayName: string | null;
  role: string | null;
  reviewCount: number;
  ratedOnly: number;
  watchlistCount: number;
  /** Số bài Cộng đồng của mình (kể cả bài đang bị ẩn). */
  postCount: number;
  /** 10 bài Cộng đồng mới nhất của mình, kể cả bài đang bị ẩn. */
  posts: (Post & { status: string })[];
  reviews: MyReview[];
}

/** Hồ sơ của chính người đăng nhập. Mọi truy vấn qua client theo phiên (RLS) và lọc theo id của họ. */
export async function getMyProfile(db: SupabaseClient, userId: string): Promise<MyProfile> {
  const [profile, reviewCount, ratedOnly, watchlistCount, rows, postCount, posts] = await Promise.all([
    db.from("profiles").select("display_name, role").eq("id", userId).maybeSingle(),
    db.from("reviews").select("id", { count: "exact", head: true }).eq("author_id", userId).eq("has_content", true),
    db.from("reviews").select("id", { count: "exact", head: true }).eq("author_id", userId).eq("has_content", false),
    db.from("watchlist").select("film_id", { count: "exact", head: true }).eq("user_id", userId),
    db
      .from("reviews")
      .select("id, slug, title, score, likes, status, published_at, has_content, films(slug, title)")
      .eq("author_id", userId)
      .eq("has_content", true)
      .order("published_at", { ascending: false })
      .limit(10),
    db.from("posts").select("id", { count: "exact", head: true }).eq("author_id", userId),
    db
      .from("post_feed")
      .select("id,body,spoiler,hashtags,likes,status,created_at,author_id,author_name,author_role,film_slug,film_title,edited_at")
      .eq("author_id", userId)
      .order("created_at", { ascending: false })
      .limit(10),
  ]);
  for (const r of [profile, reviewCount, ratedOnly, watchlistCount, rows]) if (r.error) throw new Error(`Supabase: ${r.error.message}`);
  // Bài Cộng đồng chỉ có sau migration 0014: bảng chưa có thì coi như chưa có bài, không làm hỏng trang.
  const postsMissing = (e: { code?: string } | null) => e?.code === "PGRST205" || e?.code === "42P01";
  for (const r of [postCount, posts]) if (r.error && !postsMissing(r.error)) throw new Error(`Supabase: ${r.error.message}`);

  const list = splitMyReviews(
    (rows.data ?? []).flatMap((r) => {
      const film = r.films as unknown as { slug: string; title: string } | null;
      return film ? [{ ...r, film, has_content: Boolean(r.has_content) }] : [];
    }),
  ).written;

  // Nội dung không đọc trực tiếp từ bảng reviews; bài đang hiển thị lấy qua view review_feed.
  const shown = list.filter((r) => r.status === "published").map((r) => r.id as string);
  const bodies = new Map<string, string>();
  if (shown.length) {
    const feed = await db.from("review_feed").select("id, content").in("id", shown);
    for (const row of feed.data ?? []) if (typeof row.content === "string") bodies.set(row.id as string, row.content);
  }

  return {
    displayName: (profile.data?.display_name as string | null) ?? null,
    role: (profile.data?.role as string | null) ?? null,
    reviewCount: reviewCount.count ?? 0,
    ratedOnly: ratedOnly.count ?? 0,
    watchlistCount: watchlistCount.count ?? 0,
    postCount: postCount.error ? 0 : (postCount.count ?? 0),
    posts: posts.error ? [] : ((posts.data ?? []) as unknown as (Post & { status: string })[]),
    reviews: list.map((r) => ({
      id: r.id as string,
      slug: r.slug as string,
      title: (r.title as string | null) ?? null,
      score: r.score as number,
      likes: r.likes as number,
      status: r.status as string,
      published_at: r.published_at as string,
      has_content: true,
      film: r.film,
      content: bodies.get(r.id as string) ?? null,
    })),
  };
}
