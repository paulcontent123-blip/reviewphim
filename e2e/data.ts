// Dữ liệu thử của E2E trên Supabase thật. Khóa secret chỉ dùng ở đây (Node), không đưa vào trình duyệt.
import { randomUUID } from "node:crypto";

const FILM_SLUG = /^e2e-[0-9a-f]{8}$/;
const NEWS_SLUG = /^e2e-[0-9a-f]{8}-[a-z0-9-]+$/;
const USER_EMAIL = /^e2e-[0-9a-f]{8}(-admin|-pw|-rt|-pf[1-9]|-cd[1-9]|-ca[1-3])?@example\.com$/;
const STALE_MS = 60 * 60 * 1000;

export interface TestData {
  email: string;
  password: string;
  userId: string;
  filmId: string;
  filmSlug: string;
  optionId: string;
  watchUrl: string;
  runId: string;
  /** Tài khoản admin tạm, xóa cùng lần chạy. */
  admin: { id: string; email: string; password: string };
  /** Tài khoản riêng cho test đổi mật khẩu, để không ảnh hưởng test khác. */
  reset: { id: string; email: string; password: string };
}

function env(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`E2E dừng: thiếu biến môi trường ${name}.`);
  return value;
}

/** Chỉ cho ghi vào project được khai báo rõ, để không lỡ ghi dữ liệu thử vào production. */
export function assertAllowedProject(): void {
  const url = env("NEXT_PUBLIC_SUPABASE_URL");
  const ref = env("E2E_PROJECT_REF");
  env("NEXT_PUBLIC_SUPABASE_ANON_KEY");
  env("SUPABASE_SERVICE_ROLE_KEY");
  if (!URL.canParse(url) || new URL(url).hostname !== `${ref}.supabase.co`) {
    throw new Error("E2E dừng: E2E_PROJECT_REF không khớp project trong NEXT_PUBLIC_SUPABASE_URL.");
  }
}

async function call<T>(method: string, path: string, body?: unknown, key = env("SUPABASE_SERVICE_ROLE_KEY")): Promise<T> {
  const res = await fetch(env("NEXT_PUBLIC_SUPABASE_URL") + path, {
    method,
    headers: { apikey: key, "content-type": "application/json", prefer: "return=representation" },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(30_000),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`Supabase ${method} ${path.split("?")[0]}: HTTP ${res.status} ${text.slice(0, 200)}`);
  return (text ? JSON.parse(text) : null) as T;
}

export const rows = <T>(query: string) => call<T[]>("GET", `/rest/v1/${query}`);
/** Tên file ảnh bài (T54 đợt 2) trong thư mục của một người. Đọc thẳng Storage, không qua CDN nên không bị cache. */
export async function storedImages(userId: string): Promise<string[]> {
  const list = await call<{ name: string }[]>("POST", "/storage/v1/object/list/post-images", { prefix: userId, limit: 100 });
  return list.map((o) => `${userId}/${o.name}`);
}
export async function removeStoredImages(userId: string): Promise<void> {
  const names = await storedImages(userId);
  if (names.length) await call("DELETE", "/storage/v1/object/post-images", { prefixes: names });
}
const drop = (query: string) => call("DELETE", `/rest/v1/${query}`);

export async function assertPostingOn(): Promise<void> {
  const on = await call<boolean>("POST", "/rest/v1/rpc/can_post_content", {}, env("NEXT_PUBLIC_SUPABASE_ANON_KEY"));
  if (!on) throw new Error("E2E dừng: công tắc nội dung đang tắt (site_settings.ugc_enabled). Test không tự đổi công tắc.");
}

type Item = { name: string; createdAt: string };

/** Xóa phim và tài khoản thử thỏa điều kiện, cùng lượt click và review của chúng. */
/** Bài tin tức thử (slug e2e-<runId>-...). Bảng news chỉ có sau migration 0012; chưa có thì bỏ qua để các test khác vẫn chạy được. */
async function removeNews(match: (item: Item) => boolean): Promise<void> {
  let list: { id: string; slug: string; created_at: string }[];
  try {
    list = await rows<{ id: string; slug: string; created_at: string }>("news?select=id,slug,created_at&slug=like.e2e-*");
  } catch (e) {
    if (String(e).includes("PGRST205") || String(e).includes("42P01")) return;
    throw e;
  }
  for (const n of list) {
    if (!NEWS_SLUG.test(n.slug) || !match({ name: n.slug, createdAt: n.created_at })) continue;
    await drop(`news?id=eq.${n.id}`);
  }
}

async function remove(match: (item: Item) => boolean): Promise<void> {
  await removeNews(match);
  const films = await rows<{ id: string; slug: string; created_at: string }>("films?select=id,slug,created_at&slug=like.e2e-*");
  for (const f of films) {
    if (!FILM_SLUG.test(f.slug) || !match({ name: f.slug, createdAt: f.created_at })) continue;
    await drop(`affiliate_clicks?film_id=eq.${f.id}`);
    await drop(`watchlist?film_id=eq.${f.id}`);
    await drop(`reviews?film_id=eq.${f.id}`);
    await drop(`films?id=eq.${f.id}`);
  }
  const { users } = await call<{ users: { id: string; email?: string; created_at: string }[] }>(
    "GET",
    "/auth/v1/admin/users?per_page=1000",
  );
  for (const u of users) {
    if (!u.email || !USER_EMAIL.test(u.email) || !match({ name: u.email, createdAt: u.created_at })) continue;
    await drop(`affiliate_clicks?user_id=eq.${u.id}`);
    await drop(`watchlist?user_id=eq.${u.id}`);
    await drop(`reviews?author_id=eq.${u.id}`);
    await call("DELETE", `/auth/v1/admin/users/${u.id}`);
  }
}

export const removeRun = (runId: string) => remove((i) => i.name.includes(runId));
/** Dọn dữ liệu còn sót từ lần chạy bị ngắt; chừa lần chạy mới hơn một giờ. */
export const removeStale = () => remove((i) => Date.parse(i.createdAt) < Date.now() - STALE_MS);

export async function createTestData(runId: string): Promise<TestData> {
  const email = `e2e-${runId}@example.com`;
  const password = randomUUID();
  const filmSlug = `e2e-${runId}`;
  const watchUrl = `https://example.com/?e2e=${runId}`;
  const user = await call<{ id: string }>("POST", "/auth/v1/admin/users", { email, password, email_confirm: true });
  const [film] = await call<{ id: string }[]>("POST", "/rest/v1/films", { slug: filmSlug, title: `[E2E] Phim thử ${runId}` });
  const [option] = await call<{ id: string }[]>("POST", "/rest/v1/watch_options", {
    film_id: film.id,
    platform: "other",
    url: watchUrl,
    type: "free",
  });
  const admin = await createAdmin(runId);
  const reset = await extraUser(runId, "pw");
  return { email, password, userId: user.id, filmId: film.id, filmSlug, optionId: option.id, watchUrl, runId, admin, reset };
}

/** Tài khoản thường thêm cho một kịch bản riêng; tag chỉ gồm -pw, -rt hoặc -pf1 đến -pf9 để removeRun dọn được. */
export async function extraUser(runId: string, tag: "pw" | "rt" | "pf1" | "pf2" | "pf3" | "pf4" | "pf5" | "pf6" | "pf7") {
  const email = `e2e-${runId}-${tag}@example.com`;
  const password = randomUUID();
  const { id } = await call<{ id: string }>("POST", "/auth/v1/admin/users", { email, password, email_confirm: true });
  return { id, email, password };
}

/** Tài khoản cho test Cộng đồng (tag cd1 đến cd9). name null: chưa đặt tên hiển thị. */
export async function communityUser<N extends string | null>(runId: string, tag: "cd1" | "cd2" | "cd3" | "cd4" | "cd5" | "cd6" | "cd7" | "cd8" | "cd9" | "cd10" | "cd11" | "cd12" | "cd13" | "ca1" | "ca2" | "ca3", name: N) {
  const email = `e2e-${runId}-${tag}@example.com`;
  const password = randomUUID();
  const { id } = await call<{ id: string }>("POST", "/auth/v1/admin/users", { email, password, email_confirm: true });
  if (name) await call("PATCH", `/rest/v1/profiles?id=eq.${id}&select=id`, { display_name: name });
  return { id, email, password, name };
}

/** Bài đăng tạo sẵn bằng khóa secret (không qua luật giới hạn của người dùng). Xóa cùng tài khoản tác giả. */
export async function seedPost(authorId: string, body: string): Promise<string> {
  const [row] = await call<{ id: string }[]>("POST", "/rest/v1/posts?select=id", { author_id: authorId, body });
  return row.id;
}

/** Báo cáo tạo sẵn bằng khóa secret (xóa cùng tài khoản người báo cáo). */
export async function seedReport(postId: string, reporterId: string, reason: string, note: string | null = null): Promise<void> {
  await call("POST", "/rest/v1/post_reports?select=id", { post_id: postId, reporter_id: reporterId, reason, note });
}

/** Ẩn bài đăng như quản trị (để thử bài bị ẩn không sửa được). */
export async function hidePost(id: string): Promise<void> {
  await call("PATCH", `/rest/v1/posts?id=eq.${id}&select=id`, { status: "hidden" });
}

async function createAdmin(runId: string) {
  const email = `e2e-${runId}-admin@example.com`;
  const password = randomUUID();
  const { id } = await call<{ id: string }>("POST", "/auth/v1/admin/users", { email, password, email_confirm: true });
  await call("PATCH", `/rest/v1/profiles?id=eq.${id}&select=id`, { role: "admin", display_name: `E2E Admin ${runId}` });
  return { id, email, password };
}

/** Bài review tạo sẵn bằng khóa secret, trả về slug. */
export async function seedReview(authorId: string, filmId: string, title: string): Promise<string> {
  const content = "Bài do test tự động tạo để thử ẩn và hiện lại, đủ dài hơn năm mươi ký tự.";
  const [review] = await call<{ slug: string }[]>("POST", "/rest/v1/reviews?select=slug", {
    film_id: filmId,
    author_id: authorId,
    score: 7,
    title,
    content,
  });
  return review.slug;
}

/** Ẩn bài như quản trị (để thử trang cá nhân hiện bài bị ẩn). */
export async function hideReview(slug: string): Promise<void> {
  await call("PATCH", `/rest/v1/reviews?slug=eq.${slug}&select=id`, { status: "hidden" });
}

/** Bài tin tức thử tạo sẵn bằng khóa secret (slug e2e-<runId>-<key>); over ghi đè trường mặc định. */
export async function seedNews(runId: string, key: string, over: Record<string, unknown> = {}): Promise<{ id: string; slug: string; title: string }> {
  const slug = `e2e-${runId}-${key}`;
  const title = `Tin thử ${key} ${runId}`;
  const [row] = await call<{ id: string }[]>("POST", "/rest/v1/news?select=id", {
    slug,
    title,
    excerpt: "Tóm tắt tin thử.",
    body: "Nội dung tin thử do test tự động tạo, đủ dài để đăng.",
    category: "phim-viet",
    status: "published",
    tags: [`e2e-${runId}`],
    ...over,
  });
  return { id: row.id, slug, title: String(over.title ?? title) };
}

/** Dữ liệu do global-setup tạo, truyền sang tiến trình chạy test qua biến môi trường. */
/** Thêm một diễn viên cho phim thử trong lúc một test chạy; gọi removeCast ngay sau đó để các test khác thấy phim không có diễn viên. */
export const addCast = (filmId: string, name: string) => call("POST", "/rest/v1/film_cast", { film_id: filmId, position: 0, name, role: "Vai thử" });
export const removeCast = (filmId: string) => drop(`film_cast?film_id=eq.${filmId}`);

export const testData = () => JSON.parse(env("E2E_DATA")) as TestData;
