import "server-only";
import { notFound, redirect } from "next/navigation";
import type { DailyStat, SiteSettings, TopFilm } from "@/lib/admin-report";
import { hasSupabase } from "@/lib/env";
import { currentUser, sessionClient } from "@/lib/supabase/server";
import { unaccent } from "@/lib/text";
import type { WatchOption } from "@/lib/types";

// Mọi truy vấn chạy theo phiên người đăng nhập, không dùng khóa secret: database quyết quyền.

export const PAGE_SIZE = 50;
export const REVIEW_PAGE_SIZE = 20;

/** Chặn trang quản trị: chưa đăng nhập thì đi đăng nhập, không phải admin thì như trang không tồn tại. */
export async function requireAdmin(path: string): Promise<void> {
  if (!hasSupabase) notFound();
  const user = await currentUser();
  if (!user) redirect(`/dang-nhap?next=${encodeURIComponent(path)}`);
  const db = await sessionClient();
  const { data } = await db.from("profiles").select("role").eq("id", user.id).maybeSingle();
  if (data?.role !== "admin") notFound();
}

/**
 * Kiểm tra ở layout quản trị: người đã đăng nhập mà không phải admin thì như trang không tồn tại.
 * Khách không bị chuyển hướng ở đây vì layout không biết đường dẫn trang con: để từng trang tự chuyển (requireAdmin(path))
 * thì địa chỉ quay lại sau khi đăng nhập mới đúng. Mọi trang quản trị đều phải gọi requireAdmin.
 */
export async function guardAdminLayout(): Promise<void> {
  if (!hasSupabase) notFound();
  const user = await currentUser();
  if (!user) return;
  const { data } = await (await sessionClient()).from("profiles").select("role").eq("id", user.id).maybeSingle();
  if (data?.role !== "admin") notFound();
}

function unwrap<T>(res: { data: unknown; error: { message: string } | null }): T {
  if (res.error) throw new Error(`Supabase: ${res.error.message}`);
  return res.data as T;
}

export interface AdminFilm {
  id: string;
  slug: string;
  title: string;
  year: number | null;
  watch_options: { id: string }[];
}

export async function adminFilms({ q, missing, page }: { q: string; missing: boolean; page: number }) {
  let query = (await sessionClient()).from("films").select("id,slug,title,year,watch_options(id)", { count: "exact" });
  if (q) query = query.ilike("search_text", `%${unaccent(q).replace(/[\\%_*]/g, " ").trim()}%`);
  // Phim không có dòng nào trong watch_options.
  if (missing) query = query.is("watch_options", null);
  const res = await query.order("created_at", { ascending: false }).order("id").range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1);
  return { films: unwrap<AdminFilm[]>(res), total: res.count ?? 0 };
}

export type AdminFilmDetail = { id: string; slug: string; title: string; watch_options: WatchOption[] };

export async function adminFilm(slug: string): Promise<AdminFilmDetail | null> {
  const res = await (await sessionClient())
    .from("films")
    .select("id,slug,title,watch_options(id,film_id,platform,url,type,quality,label)")
    .eq("slug", slug)
    .maybeSingle();
  return unwrap<AdminFilmDetail | null>(res);
}

export interface AdminStats {
  users_total: number;
  users_7d: number;
  reviews_total: number;
  reviews_today: number;
  reviews_hidden: number;
  films_without_links: number;
  clicks_7d: number;
  platforms_7d: number;
}

export interface AdminUser {
  id: string;
  display_name: string | null;
  role: string;
  created_at: string;
  review_count: number;
  /** Đã che trong database (ab***@gmail.com), không có email đầy đủ. */
  email_masked: string | null;
}

export async function adminStats(): Promise<AdminStats> {
  const rows = unwrap<AdminStats[]>(await (await sessionClient()).rpc("admin_stats"));
  return rows[0];
}

export async function adminRecentUsers(lim = 10): Promise<AdminUser[]> {
  return unwrap<AdminUser[]>(await (await sessionClient()).rpc("admin_recent_users", { lim }));
}

export const USER_PAGE_SIZE = 50;

export async function adminUsers(q: string, page: number): Promise<{ users: AdminUser[]; total: number }> {
  const rows = unwrap<(AdminUser & { total: number })[]>(
    await (await sessionClient()).rpc("admin_users", { q, page_size: USER_PAGE_SIZE, page_offset: page * USER_PAGE_SIZE }),
  );
  return { users: rows, total: Number(rows[0]?.total ?? 0) };
}

export async function adminClickStats(days = 30): Promise<{ platform: string; clicks: number }[]> {
  return unwrap<{ platform: string; clicks: number }[]>(await (await sessionClient()).rpc("admin_click_stats", { days }));
}

/** Review mới nhất, cả đang hiện và đang ẩn, cho bảng ở Dashboard. */
export async function adminRecentReviews(limit = 10): Promise<AdminReview[]> {
  const db = await sessionClient();
  const [shown, hidden] = await Promise.all([
    db.rpc("admin_reviews", { only_status: "published", page_size: limit, page_offset: 0 }),
    db.rpc("admin_reviews", { only_status: "hidden", page_size: limit, page_offset: 0 }),
  ]);
  return [...unwrap<AdminReview[]>(shown), ...unwrap<AdminReview[]>(hidden)]
    .sort((a, b) => Date.parse(b.published_at) - Date.parse(a.published_at))
    .slice(0, limit);
}

export interface AdminReview {
  id: string;
  slug: string;
  title: string;
  content: string;
  score: number;
  spoiler: boolean;
  status: "published" | "hidden";
  published_at: string;
  film_slug: string;
  film_title: string;
  author_name: string;
}

/** Lấy dư một dòng để biết còn trang sau hay không. */
export async function adminReviews(status: AdminReview["status"], page: number) {
  const rows = unwrap<AdminReview[]>(
    await (await sessionClient()).rpc("admin_reviews", {
      only_status: status,
      page_size: REVIEW_PAGE_SIZE + 1,
      page_offset: page * REVIEW_PAGE_SIZE,
    }),
  );
  return { reviews: rows.slice(0, REVIEW_PAGE_SIZE), hasNext: rows.length > REVIEW_PAGE_SIZE };
}

export interface AdminPost {
  id: string;
  body: string;
  spoiler: boolean;
  hashtags: string[];
  likes: number;
  status: "published" | "hidden";
  created_at: string;
  author_name: string;
  film_slug: string | null;
  film_title: string | null;
}

export async function adminPosts(status: AdminPost["status"], page: number) {
  const rows = unwrap<AdminPost[]>(
    await (await sessionClient()).rpc("admin_posts", { only_status: status, page_size: REVIEW_PAGE_SIZE + 1, page_offset: page * REVIEW_PAGE_SIZE }),
  );
  return { posts: rows.slice(0, REVIEW_PAGE_SIZE), hasNext: rows.length > REVIEW_PAGE_SIZE };
}

export interface ReportedPost {
  id: string;
  body: string;
  spoiler: boolean;
  likes: number;
  created_at: string;
  author_name: string;
  film_title: string | null;
  report_count: number;
  reasons: Record<string, number>;
  notes: string[];
  /** Đường dẫn ảnh của bài (migration 0017). */
  images?: string[];
}

export async function adminReportedPosts(page: number) {
  const rows = unwrap<ReportedPost[]>(
    await (await sessionClient()).rpc("admin_reported_posts", { page_size: REVIEW_PAGE_SIZE + 1, page_offset: page * REVIEW_PAGE_SIZE }),
  ).map((r) => ({ ...r, report_count: Number(r.report_count) }));
  return { posts: rows.slice(0, REVIEW_PAGE_SIZE), hasNext: rows.length > REVIEW_PAGE_SIZE };
}

/** Số bài đang có báo cáo chờ xử lý, cho thanh quản trị. Lỗi hoặc chưa chạy migration 0016 thì coi như 0 để không làm hỏng trang. */
export async function pendingReportCount(): Promise<number> {
  if (!hasSupabase) return 0;
  const { data, error } = await (await sessionClient()).rpc("admin_pending_reports");
  return error ? 0 : Number(data ?? 0);
}

export async function adminSettings(): Promise<SiteSettings> {
  const rows = unwrap<{ ugc_enabled: boolean; premium_enabled: boolean; guest_free_reviews: number; member_free_reviews: number }[]>(
    await (await sessionClient()).rpc("admin_settings"),
  );
  const s = rows[0];
  return { ugc: s.ugc_enabled, premium: s.premium_enabled, guest: s.guest_free_reviews, member: s.member_free_reviews };
}

export async function adminReport(days: number): Promise<{ daily: DailyStat[]; films: TopFilm[] }> {
  const db = await sessionClient();
  const [daily, films] = await Promise.all([db.rpc("admin_daily_stats", { days }), db.rpc("admin_top_clicked_films", { days, lim: 10 })]);
  return { daily: unwrap<DailyStat[]>(daily), films: unwrap<TopFilm[]>(films) };
}
