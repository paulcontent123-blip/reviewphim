import { excerpt as plainExcerpt, slugify } from "./text";

/** Tin tức (T42): thể loại, đường dẫn, kiểm dữ liệu form, trạng thái hiển thị. Giới hạn khớp ràng buộc trong migration 0012. */

export const NEWS_CATEGORIES = [
  { key: "phim-rap", label: "Phim rạp", icon: "🎬", color: "#C8102E" },
  { key: "sap-ra-mat", label: "Phim sắp ra mắt", icon: "📅", color: "#1d4ed8" },
  { key: "giai-thuong", label: "Giải thưởng", icon: "⭐", color: "#9333EA" },
  { key: "han-quoc", label: "Hàn Quốc", icon: "🇰🇷", color: "#1565C0" },
  { key: "anime-nhat", label: "Anime / Nhật", icon: "🇯🇵", color: "#2A8A45" },
  { key: "hollywood", label: "Hollywood", icon: "🌍", color: "#7c3aed" },
  { key: "phim-viet", label: "Phim Việt", icon: "🇻🇳", color: "#C47D10" },
] as const;

export type NewsCategory = (typeof NEWS_CATEGORIES)[number]["key"];
export type NewsStatus = "draft" | "published" | "trashed";
export type NewsState = "draft" | "scheduled" | "published" | "trashed";

export const categoryByKey = (key: string) => NEWS_CATEGORIES.find((c) => c.key === key);
const isCategory = (value: string): value is NewsCategory => NEWS_CATEGORIES.some((c) => c.key === value);

export const TITLE_MIN = 5;
export const TITLE_MAX = 150;
export const EXCERPT_MAX = 300;
export const BODY_MAX = 50000;
export const BODY_MIN_PUBLISH = 20;
export const TAGS_MAX = 10;
export const NEWS_PAGE_SIZE = 12;
export const ADMIN_NEWS_PAGE_SIZE = 20;

type Param = string | string[] | undefined;
const one = (value: Param) => (typeof value === "string" ? value : Array.isArray(value) ? value[0] : undefined);

/** Thể loại từ địa chỉ ?muc=; giá trị lạ hay lặp lại là "tất cả" (null). */
export function parseMuc(value: Param): NewsCategory | null {
  return typeof value === "string" && isCategory(value) ? value : null;
}

/** Thẻ từ địa chỉ ?the=: chữ thường, 2 đến 30 ký tự. */
export function parseTag(value: Param): string | null {
  if (typeof value !== "string") return null;
  const tag = value.trim().toLowerCase();
  return tag.length >= 2 && tag.length <= 30 ? tag : null;
}

/** Đường dẫn bài từ tiêu đề (dùng slugify chung): tối đa 100 ký tự, tối thiểu 3 (database ép giới hạn này). */
export function newsSlug(title: string): string {
  const base = slugify(title).slice(0, 100).replace(/-+$/, "");
  if (base.length >= 3) return base;
  return base ? `bai-viet-${base}` : "bai-viet";
}

/** 200 từ mỗi phút, tối thiểu 1 phút. */
export function readMinutes(body: string): number {
  const words = body.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(Math.ceil(words / 200), 1);
}

/** Trạng thái hiển thị: bài đã đăng mà chưa tới giờ là "đã lên lịch". */
export function newsState(row: { status: string; published_at: string | null }, now = Date.now()): NewsState {
  if (row.status === "trashed") return "trashed";
  if (row.status === "published") return row.published_at && Date.parse(row.published_at) > now ? "scheduled" : "published";
  return "draft";
}

/** Thẻ nhập cách nhau dấu phẩy: bỏ #, chữ thường, bỏ trùng; mỗi thẻ 2 đến 30 ký tự, tối đa 10 thẻ. */
export function parseTags(input: string): { tags: string[] } | { error: string } {
  const tags = [
    ...new Set(
      input
        .split(/[,\n]/)
        .map((t) => t.trim().replace(/^#+/, "").replace(/\s+/g, " ").toLowerCase())
        .filter(Boolean),
    ),
  ];
  if (tags.some((t) => t.length < 2 || t.length > 30)) return { error: "Mỗi thẻ dài từ 2 đến 30 ký tự." };
  if (tags.length > TAGS_MAX) return { error: `Tối đa ${TAGS_MAX} thẻ.` };
  return { tags };
}

/** Giờ nhập trong form (datetime-local) là giờ Việt Nam (UTC+7, không đổi giờ mùa hè). */
export function vnLocalToIso(local: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(local)) return null;
  const ms = Date.parse(`${local}:00+07:00`);
  return Number.isNaN(ms) ? null : new Date(ms).toISOString();
}

export function isoToVnLocal(iso: string | null | undefined): string {
  if (!iso) return "";
  const ms = Date.parse(iso);
  return Number.isNaN(ms) ? "" : new Date(ms + 7 * 3600_000).toISOString().slice(0, 16);
}

export function parseThang(value: Param): string | null {
  return typeof value === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(value) ? value : null;
}

/** Khoảng [from, to) của một tháng theo giờ Việt Nam, dạng UTC. */
export function monthRange(thang: string): { from: string; to: string } {
  const [y, m] = thang.split("-").map(Number);
  return { from: new Date(Date.UTC(y, m - 1, 1) - 7 * 3600_000).toISOString(), to: new Date(Date.UTC(y, m, 1) - 7 * 3600_000).toISOString() };
}

function httpsUrl(raw: string): string | null {
  if (!URL.canParse(raw)) return null;
  const url = new URL(raw);
  if (url.protocol !== "https:" || !url.hostname.includes(".") || url.username || url.password) return null;
  return url.href.length <= 2000 ? url.href : null;
}

export interface NewsValues {
  slug: string;
  title: string;
  excerpt: string;
  body: string;
  category: NewsCategory;
  tags: string[];
  cover_url: string | null;
  source_name: string | null;
  source_url: string | null;
  featured: boolean;
  status: "draft" | "published";
  /** Chỉ có khi hẹn giờ; đăng ngay thì để database tự ghi. */
  published_at?: string;
}

const SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/** Kiểm dữ liệu form soạn bài. Quyền và ràng buộc thật do database ép; đây để báo lỗi rõ và giữ nội dung đã nhập. */
export function parseNewsForm(form: FormData): { values: NewsValues } | { error: string } {
  const text = (key: string) => String(form.get(key) ?? "").trim();
  const title = text("title");
  if (title.length < TITLE_MIN || title.length > TITLE_MAX) return { error: `Tiêu đề dài từ ${TITLE_MIN} đến ${TITLE_MAX} ký tự.` };
  const slug = text("slug") || newsSlug(title);
  if (!SLUG_RE.test(slug) || slug.length < 3 || slug.length > 100) {
    return { error: "Đường dẫn chỉ gồm chữ thường không dấu, số và dấu gạch ngang (3 đến 100 ký tự)." };
  }
  const category = text("category");
  if (!isCategory(category)) return { error: "Hãy chọn thể loại trong danh sách." };
  const excerpt = text("excerpt");
  if (excerpt.length > EXCERPT_MAX) return { error: `Tóm tắt dài tối đa ${EXCERPT_MAX} ký tự.` };
  const body = String(form.get("body") ?? "").replace(/\r\n/g, "\n").trim();
  if (body.length > BODY_MAX) return { error: "Nội dung dài tối đa 50.000 ký tự." };
  const status = text("status");
  if (status !== "draft" && status !== "published") return { error: "Trạng thái không hợp lệ." };
  if (status === "published" && body.length < BODY_MIN_PUBLISH) return { error: `Bài cần nội dung ít nhất ${BODY_MIN_PUBLISH} ký tự mới đăng được.` };
  const tags = parseTags(text("tags"));
  if ("error" in tags) return tags;
  const coverRaw = text("cover_url");
  const cover_url = coverRaw ? httpsUrl(coverRaw) : null;
  if (coverRaw && !cover_url) return { error: "Địa chỉ ảnh phải là link https đầy đủ." };
  const source_name = text("source_name");
  if (source_name.length > 100) return { error: "Tên nguồn dài tối đa 100 ký tự." };
  const sourceRaw = text("source_url");
  const source_url = sourceRaw ? httpsUrl(sourceRaw) : null;
  if (sourceRaw && !source_url) return { error: "Địa chỉ nguồn phải là link https đầy đủ." };

  const values: NewsValues = {
    slug,
    title,
    excerpt,
    body,
    category,
    tags: tags.tags,
    cover_url,
    source_name: source_name || null,
    source_url,
    featured: form.get("featured") === "on",
    status,
  };
  if (status === "published" && text("publish_mode") === "schedule") {
    const at = vnLocalToIso(text("publish_at"));
    if (!at) return { error: "Hãy chọn ngày giờ đăng." };
    values.published_at = at;
  }
  return { values };
}

export type AdminNewsFilter = "all" | "published" | "scheduled" | "draft" | "trashed";

export interface AdminNewsQuery {
  trangThai: AdminNewsFilter;
  q: string;
  muc: NewsCategory | null;
  thang: string | null;
  sapXep: "ngay" | "tieude";
  thuTu: "asc" | "desc";
  trang: number;
}

/** Tham số của màn hình Bài viết quản trị; giá trị lạ về mặc định. */
export function parseAdminNewsQuery(sp: Record<string, Param>): AdminNewsQuery {
  const status = one(sp["trang-thai"]);
  return {
    trangThai: status === "published" || status === "scheduled" || status === "draft" || status === "trashed" ? status : "all",
    q: (one(sp.q) ?? "").trim().slice(0, 80),
    muc: parseMuc(one(sp.muc)),
    thang: parseThang(one(sp.thang)),
    sapXep: one(sp["sap-xep"]) === "tieu-de" ? "tieude" : "ngay",
    thuTu: one(sp["thu-tu"]) === "asc" ? "asc" : "desc",
    trang: Math.max(Math.trunc(Number(one(sp.trang))) || 1, 1),
  };
}

/** Khối nổi bật: bài ghim trước (mới nhất trước), rồi bài mới nhất; 1 bài lớn, 3 bài nhỏ, phần còn lại. */
export function featuredSplit<T extends { featured: boolean; published_at: string | null }>(items: T[]): { main: T | null; side: T[]; rest: T[] } {
  const time = (i: T) => (i.published_at ? Date.parse(i.published_at) : 0);
  const byDate = (a: T, b: T) => time(b) - time(a);
  const ordered = [...items.filter((i) => i.featured).sort(byDate), ...items.filter((i) => !i.featured).sort(byDate)];
  return { main: ordered[0] ?? null, side: ordered.slice(1, 4), rest: ordered.slice(4) };
}

/** Trích đoạn: dùng tóm tắt; thiếu thì lấy từ đầu nội dung đã bỏ ký hiệu Markdown. */
export function newsExcerpt({ excerpt, body }: { excerpt: string; body: string }): string {
  if (excerpt.trim()) return excerpt.trim();
  return plainExcerpt(body);
}

/** Bài trong danh sách công khai (view news_feed). lead là 600 ký tự đầu nội dung, để tạo trích đoạn khi chưa có tóm tắt. */
export interface NewsItem {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  lead: string;
  category: NewsCategory;
  tags: string[];
  cover_url: string | null;
  featured: boolean;
  published_at: string;
  author_name: string;
}

export interface NewsArticle extends NewsItem {
  body: string;
  source_name: string | null;
  source_url: string | null;
  updated_at: string;
}

/** Dòng ở màn hình Bài viết quản trị. */
export interface AdminNewsRow {
  id: string;
  slug: string;
  title: string;
  category: NewsCategory;
  tags: string[];
  status: NewsStatus;
  featured: boolean;
  published_at: string | null;
  updated_at: string;
  author_name: string;
}

export interface AdminNewsFull extends AdminNewsRow {
  excerpt: string;
  body: string;
  cover_url: string | null;
  source_name: string | null;
  source_url: string | null;
}

export interface NewsRevision {
  id: string;
  saved_at: string;
  title: string;
}

/** Bài cho khối "Tin tức nổi bật" ở cột phụ: bài ghim trước, thiếu thì lấy bài mới nhất; tối đa 3, không trùng. Danh sách vào là mới nhất trước. */
export function sidebarNews<T extends Pick<NewsItem, "id" | "featured">>(latest: T[], limit = 3): T[] {
  return [...latest.filter((i) => i.featured), ...latest.filter((i) => !i.featured)].slice(0, limit);
}

export const itemExcerpt = (item: Pick<NewsItem, "excerpt" | "lead">) => newsExcerpt({ excerpt: item.excerpt, body: item.lead });

export interface QuickEditValues {
  title: string;
  slug: string;
  category: NewsCategory;
  tags: string[];
  featured: boolean;
  status: "draft" | "published";
  /** Chỉ có khi nhập ngày giờ; trống thì giữ ngày đăng hiện có. */
  published_at?: string;
}

/** "Sửa nhanh" trong danh sách: chỉ tiêu đề, đường dẫn, thể loại, thẻ, trạng thái, ghim, ngày; không đụng nội dung. */
export function parseQuickEdit(form: FormData): { values: QuickEditValues } | { error: string } {
  const text = (key: string) => String(form.get(key) ?? "").trim();
  const title = text("title");
  if (title.length < TITLE_MIN || title.length > TITLE_MAX) return { error: `Tiêu đề dài từ ${TITLE_MIN} đến ${TITLE_MAX} ký tự.` };
  const slug = text("slug") || newsSlug(title);
  if (!SLUG_RE.test(slug) || slug.length < 3 || slug.length > 100) {
    return { error: "Đường dẫn chỉ gồm chữ thường không dấu, số và dấu gạch ngang (3 đến 100 ký tự)." };
  }
  const category = text("category");
  if (!isCategory(category)) return { error: "Hãy chọn thể loại trong danh sách." };
  const status = text("status");
  if (status !== "draft" && status !== "published") return { error: "Trạng thái không hợp lệ." };
  const tags = parseTags(text("tags"));
  if ("error" in tags) return tags;
  const values: QuickEditValues = { title, slug, category, tags: tags.tags, featured: form.get("featured") === "on", status };
  const when = text("publish_at");
  if (when) {
    const at = vnLocalToIso(when);
    if (!at) return { error: "Ngày giờ không hợp lệ." };
    values.published_at = at;
  }
  return { values };
}

/** Thao tác hàng loạt cho phép ở màn hình Bài viết; khớp hàm database admin_news_bulk. */
export const BULK_ACTIONS = ["publish", "draft", "feature", "unfeature", "trash", "restore", "delete"] as const;
export type BulkAction = (typeof BULK_ACTIONS)[number];
export const isBulkAction = (value: string): value is BulkAction => (BULK_ACTIONS as readonly string[]).includes(value);

/** Địa chỉ quay lại sau thao tác: chỉ trong /admin/tin-tuc, không cho chuyển hướng ra ngoài. */
export function safeBack(value: unknown): string {
  const path = typeof value === "string" ? value : "";
  const ok = /^\/admin\/tin-tuc(\/[a-z0-9-]*)*(\?[^\s#]*)?$/i.test(path) && !path.includes("//") && !path.includes("\\");
  return ok ? path : "/admin/tin-tuc";
}
