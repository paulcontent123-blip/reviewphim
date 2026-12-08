import "server-only";
import { cache } from "react";
import { hasSupabase } from "@/lib/env";
import {
  ADMIN_NEWS_PAGE_SIZE,
  type AdminNewsFull,
  type AdminNewsQuery,
  type AdminNewsRow,
  monthRange,
  type NewsArticle,
  type NewsCategory,
  type NewsItem,
  type NewsRevision,
  NEWS_PAGE_SIZE,
} from "@/lib/news";
import { publicClient } from "@/lib/supabase/public";
import { sessionClient } from "@/lib/supabase/server";

const LIST_COLUMNS = "id,slug,title,excerpt,lead,category,tags,cover_url,featured,published_at,author_name";
const ARTICLE_COLUMNS = `${LIST_COLUMNS},body,source_name,source_url,updated_at`;

type DbError = { code?: string; message: string } | null;

/**
 * Bản thật có thể chưa chạy migration 0012: bảng chưa có thì coi như chưa có tin tức thay vì làm hỏng trang chủ và thanh menu.
 * Các lỗi khác vẫn báo.
 */
function missingTable(error: DbError): boolean {
  return error?.code === "PGRST205" || error?.code === "42P01";
}

function unwrap<T>(res: { data: unknown; error: DbError }, empty: T): T {
  if (missingTable(res.error)) return empty;
  if (res.error) throw new Error(`Supabase: ${res.error.message}`);
  return (res.data ?? empty) as T;
}

/** Bài công khai theo thể loại hoặc thẻ, mới nhất trước. */
export async function listNews({ muc, the, limit = NEWS_PAGE_SIZE, offset = 0 }: { muc?: NewsCategory | null; the?: string | null; limit?: number; offset?: number }) {
  if (!hasSupabase) return { items: [] as NewsItem[], total: 0 };
  let query = publicClient().from("news_feed").select(LIST_COLUMNS, { count: "exact" });
  if (muc) query = query.eq("category", muc);
  if (the) query = query.contains("tags", [the]);
  const res = await query.order("published_at", { ascending: false }).order("id").range(offset, offset + limit - 1);
  return { items: unwrap<NewsItem[]>(res, []), total: res.count ?? 0 };
}

/** Bài được ghim (mới nhất trước), cho khối nổi bật. */
export async function pinnedNews(muc: NewsCategory | null, limit = 4): Promise<NewsItem[]> {
  if (!hasSupabase) return [];
  let query = publicClient().from("news_feed").select(LIST_COLUMNS).eq("featured", true);
  if (muc) query = query.eq("category", muc);
  return unwrap<NewsItem[]>(await query.order("published_at", { ascending: false }).limit(limit), []);
}

export async function getNews(slug: string): Promise<NewsArticle | null> {
  if (!hasSupabase) return null;
  return unwrap<NewsArticle | null>(await publicClient().from("news_feed").select(ARTICLE_COLUMNS).eq("slug", slug).maybeSingle(), null);
}

export async function relatedNews(category: NewsCategory, excludeId: string, limit = 3): Promise<NewsItem[]> {
  if (!hasSupabase) return [];
  return unwrap<NewsItem[]>(
    await publicClient().from("news_feed").select(LIST_COLUMNS).eq("category", category).neq("id", excludeId).order("published_at", { ascending: false }).limit(limit),
    [],
  );
}

/** Có ít nhất một bài đang công khai không; dùng cho thanh menu và trang chủ. Một lần mỗi yêu cầu. */
export const hasNews = cache(async (): Promise<boolean> => {
  if (!hasSupabase) return false;
  const res = await publicClient().from("news_feed").select("id", { count: "exact", head: true });
  if (missingTable(res.error)) return false;
  if (res.error) throw new Error(`Supabase: ${res.error.message}`);
  return (res.count ?? 0) > 0;
});

export async function countNews(): Promise<number> {
  if (!hasSupabase) return 0;
  const res = await publicClient().from("news_feed").select("id", { count: "exact", head: true });
  if (missingTable(res.error)) return 0;
  if (res.error) throw new Error(`Supabase: ${res.error.message}`);
  return res.count ?? 0;
}

/** Dữ liệu cho sitemap; PostgREST trả tối đa 1000 dòng mỗi lần. */
export async function listNewsSitemap(): Promise<{ slug: string; updated_at: string }[]> {
  if (!hasSupabase) return [];
  const rows: { slug: string; updated_at: string }[] = [];
  for (let from = 0; ; from += 1000) {
    const page = unwrap<{ slug: string; updated_at: string }[]>(await publicClient().from("news_feed").select("slug,updated_at").order("slug").range(from, from + 999), []);
    rows.push(...page);
    if (page.length < 1000) return rows;
  }
}

// ---------------------------------------------------------------- Quản trị (theo phiên admin, RLS và hàm database kiểm quyền)

const ADMIN_COLUMNS = "id,slug,title,category,tags,status,featured,published_at,updated_at,author_id";

async function authorNames(ids: (string | null)[]): Promise<Map<string, string>> {
  const unique = [...new Set(ids.filter((i): i is string => Boolean(i)))];
  const names = new Map<string, string>();
  if (!unique.length) return names;
  const res = await (await sessionClient()).from("profiles").select("id,display_name").in("id", unique);
  for (const row of (res.data ?? []) as { id: string; display_name: string | null }[]) if (row.display_name) names.set(row.id, row.display_name);
  return names;
}

export interface NewsCounts {
  published: number;
  scheduled: number;
  draft: number;
  trashed: number;
}

export async function adminNewsCounts(): Promise<NewsCounts> {
  const res = await (await sessionClient()).rpc("admin_news_counts");
  const empty = { published: 0, scheduled: 0, draft: 0, trashed: 0 };
  if (missingTable(res.error) || res.error?.code === "PGRST202") return empty;
  const rows = unwrap<NewsCounts[]>(res, []);
  const row = rows[0];
  return row ? { published: Number(row.published), scheduled: Number(row.scheduled), draft: Number(row.draft), trashed: Number(row.trashed) } : empty;
}

/** Ký tự đặc biệt của bộ lọc PostgREST và LIKE thành khoảng trắng. */
const safeLike = (q: string) => q.replace(/[,()%_*\\]/g, " ").trim();

export async function adminNewsList(q: AdminNewsQuery): Promise<{ rows: AdminNewsRow[]; total: number }> {
  const db = await sessionClient();
  const now = new Date().toISOString();
  let query = db.from("news").select(ADMIN_COLUMNS, { count: "exact" });
  if (q.trangThai === "all") query = query.neq("status", "trashed");
  else if (q.trangThai === "published") query = query.eq("status", "published").lte("published_at", now);
  else if (q.trangThai === "scheduled") query = query.eq("status", "published").gt("published_at", now);
  else query = query.eq("status", q.trangThai);
  if (q.muc) query = query.eq("category", q.muc);
  const like = safeLike(q.q);
  if (like) query = query.or(`title.ilike.%${like}%,body.ilike.%${like}%`);
  if (q.thang) {
    const { from, to } = monthRange(q.thang);
    // Bài đã có ngày đăng lọc theo ngày đăng, bài chưa có (nháp) lọc theo lần sửa cuối.
    query = query.or(`and(published_at.gte.${from},published_at.lt.${to}),and(published_at.is.null,updated_at.gte.${from},updated_at.lt.${to})`);
  }
  const asc = q.thuTu === "asc";
  query = q.sapXep === "tieude" ? query.order("title", { ascending: asc }) : query.order("published_at", { ascending: asc, nullsFirst: !asc }).order("updated_at", { ascending: asc });
  const start = (q.trang - 1) * ADMIN_NEWS_PAGE_SIZE;
  const res = await query.order("id").range(start, start + ADMIN_NEWS_PAGE_SIZE - 1);
  if (missingTable(res.error)) return { rows: [], total: 0 };
  const data = unwrap<(Omit<AdminNewsRow, "author_name"> & { author_id: string | null })[]>(res, []);
  const names = await authorNames(data.map((r) => r.author_id));
  return { rows: data.map(({ author_id, ...r }) => ({ ...r, author_name: (author_id && names.get(author_id)) || "Ban biên tập" })), total: res.count ?? 0 };
}

export async function adminNewsById(id: string): Promise<AdminNewsFull | null> {
  const res = await (await sessionClient())
    .from("news")
    .select(`${ADMIN_COLUMNS},excerpt,body,cover_url,source_name,source_url`)
    .eq("id", id)
    .maybeSingle();
  if (missingTable(res.error)) return null;
  const row = unwrap<(Omit<AdminNewsFull, "author_name"> & { author_id: string | null }) | null>(res, null);
  if (!row) return null;
  const { author_id, ...rest } = row;
  const names = await authorNames([author_id]);
  return { ...rest, author_name: (author_id && names.get(author_id)) || "Ban biên tập" };
}

export async function adminNewsRevisions(id: string): Promise<NewsRevision[]> {
  const res = await (await sessionClient()).from("news_revisions").select("id,saved_at,title").eq("news_id", id).order("saved_at", { ascending: false }).limit(20);
  return unwrap<NewsRevision[]>(res, []);
}
