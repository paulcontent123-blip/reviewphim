import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";

const A = "a1111111-1111-4111-8111-111111111111";
const B = "b2222222-2222-4222-8222-222222222222";
const LONG = "Nội dung review đủ dài để vượt qua giới hạn tối thiểu năm mươi ký tự của bảng.";

let db: PGlite;
let film: string;

// Giả lập các vai trò và hàm mà Supabase có sẵn.
const SUPABASE_STUB = `
  create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
  create schema auth;
  create table auth.users (id uuid primary key, email text);
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant usage on schema auth, public to anon, authenticated, service_role;
  grant execute on function auth.uid() to anon, authenticated, service_role;
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  -- Storage giả: chỉ đủ để chạy 0017. Giới hạn dung lượng và loại file của bucket do dịch vụ Storage ép, không kiểm tra được ở đây.
  create schema storage;
  create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text, owner_id uuid, created_at timestamptz default now());
  alter table storage.objects enable row level security;
  grant usage on schema storage to anon, authenticated, service_role;
  grant select, insert, delete on storage.objects to authenticated;
  grant all on storage.objects to service_role;
`;

async function as<T = Record<string, unknown>>(role: string, uid: string | null, sql: string, params: unknown[] = []) {
  return db.transaction(async (tx) => {
    await tx.query("select set_config('request.jwt.claim.sub', $1, true)", [uid ?? ""]);
    await tx.exec(`set local role ${role}`);
    return (await tx.query<T>(sql, params)).rows;
  });
}
const anon = (sql: string, p?: unknown[]) => as("anon", null, sql, p);
const user = (uid: string, sql: string, p?: unknown[]) => as("authenticated", uid, sql, p);
/** Đặt tên bằng quyền database, cho các test cần người đăng bài. */
const name = (uid: string, value: string) => db.query("update profiles set display_name = $1 where id = $2", [value, uid]);

beforeAll(async () => {
  db = new PGlite();
  await db.exec(SUPABASE_STUB);
  for (const f of ["0001_techspec", "0002_phase1", "0003_review_moderation", "0004_content_switch", "0005_display_name", "0006_premium", "0007_admin", "0008_no_self_like", "0009_review_feed_backdrop", "0010_watchlist", "0011_admin_dashboard", "0012_news", "0013_admin_settings_stats", "0014_community", "0015_edit_posts", "0016_post_reports", "0017_post_images"]) {
    await db.exec(readFileSync(`supabase/migrations/${f}.sql`, "utf8"));
  }
  await db.query("insert into auth.users values ($1), ($2)", [A, B]);
  const r = await db.query<{ id: string }>(
    "insert into films (slug, title, original_title) values ('bo-gia-2021', 'Bố Già: Đặc Biệt', 'Dad') returning id",
  );
  film = r.rows[0].id;
  await db.query("insert into watch_options (film_id, platform, url) values ($1, 'vieon', 'https://example.com')", [film]);
}, 60000);

describe("catalog", () => {
  it("khách đọc được phim nhưng không ghi được", async () => {
    expect(await anon("select slug from films")).toEqual([{ slug: "bo-gia-2021" }]);
    await expect(anon("insert into films (slug, title) values ('x', 'x')")).rejects.toThrow(/permission denied/);
    await expect(user(A, "update films set title = 'x'")).rejects.toThrow(/permission denied/);
  });

  it("tìm được khi gõ không dấu", async () => {
    expect(await anon("select slug from films where search_text ilike '%bo gia: dac biet%'")).toHaveLength(1);
  });

  // syncTmdb dựa vào tên ràng buộc này để biết phải thử slug khác.
  it("trùng slug báo đúng ràng buộc films_slug_key", async () => {
    await expect(db.query("insert into films (slug, title) values ('bo-gia-2021', 'x')")).rejects.toMatchObject({
      code: "23505",
      message: expect.stringContaining("films_slug_key"),
    });
  });

  it("chỉ nhận link https và nền tảng trong spec", async () => {
    const ins = "insert into watch_options (film_id, platform, url) values ($1, $2, $3)";
    await expect(db.query(ins, [film, "vieon", "javascript:alert(1)"])).rejects.toThrow(/url_https/);
    await expect(db.query(ins, [film, "lau", "https://example.com"])).rejects.toThrow(/platform/);
  });
});

describe("profiles", () => {
  it("tự tạo khi đăng ký và không lộ hoa hồng", async () => {
    expect(await anon("select role from profiles where id = $1", [A])).toEqual([{ role: "viewer" }]);
    await expect(anon("select total_commission from profiles")).rejects.toThrow(/permission denied/);
    await expect(user(A, "select affiliate_code from profiles")).rejects.toThrow(/permission denied/);
  });

  it("không tự nâng quyền, không đổi username, không sửa hồ sơ người khác", async () => {
    await expect(user(A, "update profiles set role = 'admin' where id = $1", [A])).rejects.toThrow(/permission denied/);
    await expect(user(A, "update profiles set username = 'admin' where id = $1", [A])).rejects.toThrow(/permission denied/);
    expect(await user(A, "update profiles set display_name = 'Bị Đổi Trộm' where id = $1 returning id", [B])).toEqual([]);
  });
});

describe("reviews", () => {
  const rate = "insert into reviews (film_id, author_id, score) values ($1, $2, $3)";
  const score = async () =>
    (await db.query<{ site_score: string; vote_count: number }>("select site_score, vote_count from films where id = $1", [film])).rows[0];

  beforeAll(async () => {
    await name(A, "Minh A");
    await name(B, "Bình B");
  });

  it("khách không chấm điểm được, không mạo danh được", async () => {
    await expect(anon(rate, [film, A, 8])).rejects.toThrow(/permission denied/);
    await expect(user(A, rate, [film, B, 8])).rejects.toThrow(/row-level security/);
  });

  it("chấm điểm cập nhật site_score, không bấm trùng, đúng khoảng 1–10", async () => {
    await user(A, rate, [film, A, 8]);
    await user(B, rate, [film, B, 9]);
    expect(Number((await score()).site_score)).toBe(8.5);
    expect((await score()).vote_count).toBe(2);
    await expect(user(A, rate, [film, A, 1])).rejects.toThrow(/reviews_one_per_user/);
    await expect(user(A, "update reviews set score = 11 where author_id = $1", [A])).rejects.toThrow(/score_range/);
  });

  it("điểm nhanh không hiện thành bài; thêm nội dung thì có slug", async () => {
    expect(await anon("select id from review_feed")).toHaveLength(0);
    await user(A, "update reviews set title = 'Phim rất hay', content = $1 where author_id = $2", [LONG, A]);
    const feed = await anon("select slug, author_name, film_slug from review_feed");
    expect(feed).toHaveLength(1);
    expect(feed[0]).toMatchObject({ author_name: "Minh A", film_slug: "bo-gia-2021" });
    expect(feed[0].slug).toMatch(/^bo-gia-2021-[0-9a-f]{8}$/);
  });

  it("không tự sửa likes, status; không sửa bài người khác", async () => {
    await expect(user(A, "update reviews set likes = 999 where author_id = $1", [A])).rejects.toThrow(/permission denied/);
    await expect(user(A, "update reviews set status = 'hidden'")).rejects.toThrow(/permission denied/);
    expect(await user(B, "update reviews set title = 'Bị sửa trộm' where author_id = $1 returning id", [A])).toEqual([]);
    expect(await user(B, "delete from reviews where author_id = $1 returning id", [A])).toEqual([]);
  });

  it("like đếm đúng và chỉ một lần mỗi người", async () => {
    const [{ id }] = (await anon("select id from review_feed")) as { id: string }[];
    const like = "insert into review_likes (user_id, review_id) values ($1, $2)";
    await user(B, like, [B, id]);
    await expect(user(B, like, [B, id])).rejects.toThrow(/duplicate key/);
    await expect(user(B, like, [A, id])).rejects.toThrow(/row-level security/);
    expect(await anon("select likes from review_feed")).toEqual([{ likes: 1 }]);
    await user(B, "delete from review_likes where review_id = $1", [id]);
    expect(await anon("select likes from review_feed")).toEqual([{ likes: 0 }]);
  });

  it("tác giả không tự bấm Hữu ích cho bài của mình, kể cả bài đang ẩn", async () => {
    const like = "insert into review_likes (user_id, review_id) values ($1, $2)";
    const [{ id }] = (await db.query<{ id: string }>("select id from reviews where author_id = $1", [A])).rows;
    await expect(user(A, like, [A, id])).rejects.toThrow(/self_like/);
    await db.query("update reviews set status = 'hidden' where author_id = $1", [A]);
    await expect(user(A, like, [A, id])).rejects.toThrow(/self_like/);
    await db.query("update reviews set status = 'published' where author_id = $1", [A]);
    expect(await anon("select likes from review_feed")).toEqual([{ likes: 0 }]);
    // Người khác vẫn bấm được và bỏ bấm được.
    await user(B, like, [B, id]);
    expect(await anon("select likes from review_feed")).toEqual([{ likes: 1 }]);
    await user(B, "delete from review_likes where review_id = $1", [id]);
    expect(await anon("select likes from review_feed")).toEqual([{ likes: 0 }]);
  });

  it("view review_feed có ảnh nền của phim, khách đọc được", async () => {
    await db.query("update films set backdrop_url = 'https://image.tmdb.org/t/p/w1280/nen.jpg' where id = $1", [film]);
    expect(await anon("select film_backdrop_url from review_feed")).toEqual([{ film_backdrop_url: "https://image.tmdb.org/t/p/w1280/nen.jpg" }]);
    await db.query("update films set backdrop_url = null where id = $1", [film]);
  });

  it("bài bị ẩn biến mất với người khác và không tính điểm", async () => {
    await db.query("update reviews set status = 'hidden' where author_id = $1", [A]);
    expect(await anon("select id from review_feed")).toHaveLength(0);
    expect(await user(A, "select id from reviews where author_id = $1", [A])).toHaveLength(1);
    expect(Number((await score()).site_score)).toBe(9);
    await db.query("update reviews set status = 'published' where author_id = $1", [A]);
  });
});

describe("kiểm duyệt và tag", () => {
  const C = "c3333333-3333-4333-8333-333333333333";
  const post = "insert into reviews (film_id, author_id, score, title, content) values ($1, $2, 7, 'Xem được', $3)";
  const mine = async () =>
    (await db.query<{ status: string }>("select status from reviews where author_id = $1", [C])).rows;
  const setTags = (tags: unknown) => user(C, "update reviews set tags = $1 where author_id = $2 returning id", [tags, C]);

  beforeAll(async () => {
    await db.query("insert into auth.users values ($1)", [C]);
    await name(C, "Châu C");
    await user(C, post, [film, C, LONG]);
  });
  // Xóa dữ liệu của C để các nhóm test khác không bị ảnh hưởng.
  afterAll(async () => {
    await db.query("delete from auth.users where id = $1", [C]);
  });

  it("bài bị ẩn không xóa được, nên không đăng lại thành bài mới", async () => {
    await db.query("update reviews set status = 'hidden' where author_id = $1", [C]);
    expect(await user(C, "delete from reviews where author_id = $1 returning id", [C])).toEqual([]);
    await expect(user(C, post, [film, C, LONG])).rejects.toThrow(/reviews_one_per_user/);
    expect(await mine()).toEqual([{ status: "hidden" }]);
  });

  it("tác giả sửa được bài đang ẩn nhưng bài vẫn ẩn và không tính điểm", async () => {
    const score = async () =>
      (await db.query<{ site_score: string; vote_count: number }>("select site_score, vote_count from films where id = $1", [film])).rows[0];
    const before = await score();
    const edit = "update reviews set score = 1, title = 'Sửa bài đang ẩn' where author_id = $1 returning status";
    expect(await user(C, edit, [C])).toEqual([{ status: "hidden" }]);
    expect(await anon("select id from review_feed where title = 'Sửa bài đang ẩn'")).toEqual([]);
    expect(await score()).toEqual(before);
  });

  it("tác giả vẫn xóa được bài đang hiển thị của mình", async () => {
    await db.query("update reviews set status = 'published' where author_id = $1", [C]);
    expect(await user(C, "delete from reviews where author_id = $1 returning id", [C])).toHaveLength(1);
    expect(await mine()).toEqual([]);
    await user(C, post, [film, C, LONG]);
  });

  it.each([
    ["không có tag", null],
    ["mảng rỗng", []],
    ["5 tag, mỗi tag 30 ký tự có dấu", Array(5).fill("đ".repeat(30))],
  ])("nhận tag hợp lệ: %s", async (_name, tags) => {
    expect(await setTags(tags)).toHaveLength(1);
  });

  it.each([
    ["6 tag", Array(6).fill("a")],
    ["tag 31 ký tự", ["a".repeat(31)]],
    ["tag rỗng", [""]],
    ["tag chỉ có khoảng trắng", ["   "]],
    ["phần tử null", ["a", null]],
    ["tag chỉ có tab", ["\t"]],
    ["tag chỉ có xuống dòng", ["\r\n"]],
  ])("từ chối tag sai: %s", async (_name, tags) => {
    await expect(setTags(tags)).rejects.toThrow(/reviews_tags_valid/);
  });

  const setText = (column: "title" | "content", value: string) =>
    user(C, `update reviews set ${column} = $1 where author_id = $2 returning id`, [value, C]);

  it.each([
    ["title", "toàn dấu cách", " ".repeat(10)],
    ["title", "toàn tab và xuống dòng", "\t\n\r\f\v\t"],
    ["title", "thiếu ký tự sau khi cắt", "  abcd\n\n"],
    ["content", "toàn khoảng trắng", " \t\r\n".repeat(20)],
    ["content", "thiếu ký tự sau khi cắt", `\n\n  ${"a".repeat(49)}  \t`],
  ] as const)("từ chối %s %s", async (column, _name, value) => {
    await expect(setText(column, value)).rejects.toThrow(new RegExp(`reviews_${column}_trimmed_len`));
  });

  it.each([
    ["title", "  abcde\n"],
    ["content", `\n${"a".repeat(50)}\t`],
  ] as const)("nhận %s đủ ký tự dù có khoảng trắng ở hai đầu", async (column, value) => {
    expect(await setText(column, value)).toHaveLength(1);
  });

  it("từ chối mảng tag nhiều chiều và tag sai ngay khi đăng", async () => {
    await expect(user(C, "update reviews set tags = array[array['a'], array['b']] where author_id = $1", [C])).rejects.toThrow(
      /reviews_tags_valid/,
    );
    await db.query("delete from reviews where author_id = $1", [C]);
    const insert = "insert into reviews (film_id, author_id, score, tags) values ($1, $2, 7, $3)";
    await expect(user(C, insert, [film, C, Array(6).fill("a")])).rejects.toThrow(/reviews_tags_valid/);
  });
});

describe("tự xóa bài và điểm", () => {
  const D = "d4444444-4444-4444-8444-444444444444";
  const filmScore = async () =>
    (await db.query<{ site_score: string | null; vote_count: number }>("select site_score, vote_count from films where id = $1", [film])).rows[0];
  const post = "insert into reviews (film_id, author_id, score, title, content) values ($1, $2, 3, 'Chưa hay lắm', $3)";
  const rate = "insert into reviews (film_id, author_id, score) values ($1, $2, 4)";
  const remove = "delete from reviews where film_id = $1 and author_id = $2 returning slug";

  beforeAll(async () => {
    await db.query("insert into auth.users values ($1)", [D]);
    await name(D, "Dũng D");
  });
  afterAll(async () => {
    await db.query("delete from auth.users where id = $1", [D]);
  });

  it("xóa bài: điểm và số đánh giá tính lại, bài và lượt Hữu ích biến mất", async () => {
    const before = await filmScore();
    await user(D, post, [film, D, LONG]);
    const [{ id }] = (await db.query<{ id: string }>("select id from reviews where author_id = $1", [D])).rows;
    await user(B, "insert into review_likes (user_id, review_id) values ($1, $2)", [B, id]);
    expect((await filmScore()).vote_count).toBe(before.vote_count + 1);
    expect(await user(D, remove, [film, D])).toHaveLength(1);
    expect(await filmScore()).toEqual(before);
    expect(await anon("select id from review_feed where id = $1", [id])).toEqual([]);
    expect((await db.query("select 1 from review_likes where review_id = $1", [id])).rows).toEqual([]);
  });

  it("chỉ chấm điểm, chưa viết bài: xóa được và điểm phim tính lại", async () => {
    const before = await filmScore();
    await user(D, rate, [film, D]);
    expect((await filmScore()).vote_count).toBe(before.vote_count + 1);
    expect(await user(D, remove, [film, D])).toEqual([{ slug: null }]);
    expect(await filmScore()).toEqual(before);
  });

  it("xóa được cả khi công tắc nội dung đang tắt", async () => {
    await user(D, post, [film, D, LONG]);
    await db.query("update site_settings set ugc_enabled = false");
    try {
      expect(await user(D, remove, [film, D])).toHaveLength(1);
    } finally {
      await db.query("update site_settings set ugc_enabled = true");
    }
  });

  it("xóa có điều kiện chưa có bài: không đụng tới bài đã viết", async () => {
    await user(D, post, [film, D, LONG]);
    expect(await user(D, "delete from reviews where film_id = $1 and author_id = $2 and has_content = false returning slug", [film, D])).toEqual([]);
    expect(await user(D, remove, [film, D])).toHaveLength(1);
  });

  it("người khác không xóa được bài của mình", async () => {
    await user(D, post, [film, D, LONG]);
    expect(await user(B, remove, [film, D])).toEqual([]);
    expect(await user(D, remove, [film, D])).toHaveLength(1);
  });
});

describe("công tắc nội dung người dùng", () => {
  const VIEWER = "d4444444-4444-4444-8444-444444444444";
  const NEWCOMER = "e5555555-5555-4555-8555-555555555555";
  const ADMIN = "f6666666-6666-4666-8666-666666666666";
  const rate = "insert into reviews (film_id, author_id, score) values ($1, $2, 7)";
  const post = "insert into reviews (film_id, author_id, score, title, content) values ($1, $2, 7, 'Xem được', $3)";
  const like = "insert into review_likes (user_id, review_id) values ($1, $2)";
  const edit = "update reviews set score = 6 where author_id = $1 returning id";
  let target: string; // bài của người khác để bấm "Hữu ích"

  const setSwitch = (on: boolean) => db.query("update site_settings set ugc_enabled = $1", [on]);
  const canPost = async (role: string, uid: string | null) =>
    (await as<{ ok: boolean }>(role, uid, "select can_post_content() as ok"))[0].ok;
  const votes = async () =>
    (await db.query<{ vote_count: number }>("select vote_count from films where id = $1", [film])).rows[0].vote_count;

  beforeAll(async () => {
    await db.query("insert into auth.users values ($1), ($2), ($3)", [VIEWER, NEWCOMER, ADMIN]);
    await db.query("update profiles set role = 'admin' where id = $1", [ADMIN]);
    await name(VIEWER, "Người Xem");
    await name(NEWCOMER, "Người Mới");
    await name(ADMIN, "Biên Tập");
    target = (await db.query<{ id: string }>("select id from review_feed limit 1")).rows[0].id;
    await user(VIEWER, post, [film, VIEWER, LONG]);
    await user(VIEWER, like, [VIEWER, target]);
  });
  afterAll(async () => {
    await db.query("delete from auth.users where id in ($1, $2, $3)", [VIEWER, NEWCOMER, ADMIN]);
  });

  it("mặc định đang bật", async () => {
    expect(await canPost("anon", null)).toBe(true);
    expect(await canPost("authenticated", VIEWER)).toBe(true);
  });

  it("chỉ service_role đọc và đổi được cờ", async () => {
    for (const run of [anon, (sql: string) => user(VIEWER, sql), (sql: string) => user(ADMIN, sql)]) {
      await expect(run("select ugc_enabled from site_settings")).rejects.toThrow(/permission denied/);
      await expect(run("update site_settings set ugc_enabled = false")).rejects.toThrow(/permission denied/);
    }
    expect(await as("service_role", null, "update site_settings set ugc_enabled = false returning ugc_enabled")).toEqual([
      { ugc_enabled: false },
    ]);
  });

  it("tắt: người thường không chấm điểm, đăng hay sửa được", async () => {
    await setSwitch(false);
    expect(await canPost("anon", null)).toBe(false);
    expect(await canPost("authenticated", VIEWER)).toBe(false);
    await expect(user(NEWCOMER, rate, [film, NEWCOMER])).rejects.toThrow(/row-level security/);
    await expect(user(NEWCOMER, post, [film, NEWCOMER, LONG])).rejects.toThrow(/row-level security/);
    // Phải báo lỗi, không được lặng lẽ sửa 0 dòng.
    await expect(user(VIEWER, edit, [VIEWER])).rejects.toThrow(/row-level security/);
  });

  it("tắt: không thêm được lượt Hữu ích", async () => {
    await expect(user(NEWCOMER, like, [NEWCOMER, target])).rejects.toThrow(/row-level security/);
  });

  it("tắt: admin vẫn đăng, sửa và bấm Hữu ích được", async () => {
    expect(await canPost("authenticated", ADMIN)).toBe(true);
    await user(ADMIN, post, [film, ADMIN, LONG]);
    expect(await user(ADMIN, edit, [ADMIN])).toHaveLength(1);
    await user(ADMIN, like, [ADMIN, target]);
  });

  it("tắt: khách vẫn đọc được phim và review", async () => {
    expect(await anon("select id from films")).toHaveLength(1);
    expect((await anon("select id from review_feed")).length).toBeGreaterThan(0);
  });

  it("tắt: vẫn bỏ Hữu ích và xóa bài của mình được, điểm phim tính lại", async () => {
    expect(await user(VIEWER, "delete from review_likes where review_id = $1 returning review_id", [target])).toHaveLength(1);
    const before = await votes();
    expect(await user(VIEWER, "delete from reviews where author_id = $1 returning id", [VIEWER])).toHaveLength(1);
    expect(await votes()).toBe(before - 1);
  });

  it("bật lại là đăng được ngay", async () => {
    await setSwitch(true);
    await user(NEWCOMER, rate, [film, NEWCOMER]);
    await user(NEWCOMER, like, [NEWCOMER, target]);
    expect(await user(NEWCOMER, edit, [NEWCOMER])).toHaveLength(1);
  });

  it("mất dòng cờ thì coi như tắt", async () => {
    await db.query("delete from site_settings");
    try {
      expect(await canPost("authenticated", NEWCOMER)).toBe(false);
      expect(await canPost("authenticated", ADMIN)).toBe(true);
      await expect(user(NEWCOMER, edit, [NEWCOMER])).rejects.toThrow(/row-level security/);
    } finally {
      await db.query("insert into site_settings default values");
    }
  });
});

describe("tên hiển thị", () => {
  const D = "d7777777-7777-4777-8777-777777777777";
  const E = "e8888888-8888-4888-8888-888888888888";
  const ADMIN = "f9999999-9999-4999-8999-999999999999";
  const set = (uid: string, value: string | null) =>
    user(uid, "update profiles set display_name = $1 where id = $2 returning display_name", [value, uid]);
  const clear = () => db.query("update profiles set display_name = null where id in ($1, $2, $3)", [D, E, ADMIN]);
  const post = "insert into reviews (film_id, author_id, score, title, content) values ($1, $2, 7, 'Bài của D', $3)";
  const author = async () =>
    (await anon("select author_name from review_feed where title like 'Bài của D%'")).map((r) => r.author_name);

  beforeAll(async () => {
    await db.query("insert into auth.users values ($1), ($2), ($3)", [D, E, ADMIN]);
    await db.query("update profiles set role = 'admin' where id = $1", [ADMIN]);
  });
  afterAll(async () => {
    await db.query("delete from auth.users where id in ($1, $2, $3)", [D, E, ADMIN]);
  });

  it.each(["Minh Anh", "Đỗ Thị Hà", "Quân Trí", "An", "Nguyễn Trần Ngọc Thanh Hà 99"])("nhận tên: %s", async (value) => {
    await clear();
    expect(await set(D, value)).toEqual([{ display_name: value }]);
  });

  it.each([
    ["1 ký tự", "A"],
    ["31 ký tự", "a".repeat(31)],
    ["khoảng trắng đôi", "Minh  Anh"],
    ["khoảng trắng ở đầu", " Minh"],
    ["khoảng trắng ở cuối", "Minh "],
    ["xuống dòng", "Minh\nAnh"],
    ["gạch dưới", "minh_anh"],
    ["ký tự đặc biệt", "Minh <b>"],
    ["chữ Cyrillic giả Latin", "\u0410dmin Phim"],
    ["dấu rời (chưa chuẩn hóa)", "Mi\u0300nh"],
    ["chữ chồng dấu", "Minh\u0301\u0301\u0301"],
  ])("từ chối tên sai: %s", async (_name, value) => {
    await clear();
    await expect(set(D, value)).rejects.toThrow(/profiles_display_name_format/);
  });

  it("không trùng, không phân biệt hoa thường kể cả chữ có dấu", async () => {
    await clear();
    await set(D, "Đỗ Minh Ánh");
    await expect(set(E, "đỗ minh ánh")).rejects.toThrow(/profiles_display_name_key/);
    await expect(set(E, "ĐỖ MINH ÁNH")).rejects.toThrow(/profiles_display_name_key/);
    expect(await set(E, "Đỗ Minh Anh")).toHaveLength(1);
  });

  it.each(["Admin", "admin Phim", "ADMINISTRATOR", "ReviewPhim", "Review Phim VN", "Moderator", "Quản trị", "QUẢN TRỊ VIÊN", "Ban Quản Trị"])(
    "người thường không đặt được tên mạo danh: %s",
    async (value) => {
      await clear();
      await expect(set(D, value)).rejects.toThrow(/display_name_reserved/);
    },
  );

  it("admin đặt được tên dành riêng", async () => {
    await clear();
    expect(await set(ADMIN, "ReviewPhim")).toHaveLength(1);
  });

  it("đặt một lần: không đổi, không xóa; service_role đổi được", async () => {
    await clear();
    await set(D, "Tên Đầu");
    await expect(set(D, "Tên Khác")).rejects.toThrow(/display_name_locked/);
    await expect(set(D, null)).rejects.toThrow(/display_name_locked/);
    expect(await set(D, "Tên Đầu")).toHaveLength(1);
    expect(await as("service_role", null, "update profiles set display_name = 'Tên Mới' where id = $1 returning id", [D])).toHaveLength(1);
  });

  it("công tắc tắt thì người thường không đặt được tên", async () => {
    await clear();
    await db.query("update site_settings set ugc_enabled = false");
    try {
      await expect(set(D, "Lúc Đang Tắt")).rejects.toThrow(/display_name_off/);
      expect(await set(ADMIN, "Quản Lý Nội Dung")).toHaveLength(1);
    } finally {
      await db.query("update site_settings set ugc_enabled = true");
    }
  });

  it("chưa có tên: chấm điểm được, đăng bài có nội dung bị từ chối", async () => {
    await clear();
    await expect(user(D, post, [film, D, LONG])).rejects.toThrow(/review_needs_display_name/);
    await user(D, "insert into reviews (film_id, author_id, score) values ($1, $2, 6)", [film, D]);
    const write = "update reviews set title = 'Bài của D', content = $1 where author_id = $2";
    await expect(user(D, write, [LONG, D])).rejects.toThrow(/review_needs_display_name/);
    await set(D, "Dung D");
    await user(D, write, [LONG, D]);
    expect(await author()).toEqual(["Dung D"]);
  });

  it("bài cũ của người chưa có tên: hiện username, vẫn chấm lại được, sửa bài thì phải đặt tên", async () => {
    await clear();
    const [{ username }] = (await anon("select username from profiles where id = $1", [D])) as { username: string }[];
    expect(await author()).toEqual([username]);
    expect(await user(D, "update reviews set score = 9 where author_id = $1 returning id", [D])).toHaveLength(1);
    await expect(user(D, "update reviews set title = 'Bài của D sửa' where author_id = $1", [D])).rejects.toThrow(
      /review_needs_display_name/,
    );
    // Quản trị vẫn ẩn được bài của người chưa có tên.
    expect(await as("service_role", null, "update reviews set status = 'hidden' where author_id = $1 returning id", [D])).toHaveLength(1);
  });
});

describe("gói Premium", () => {
  const FIRST = "21000000-0000-4000-8000-000000000000"; // tác giả bài đăng sớm nhất
  const SECOND = "22000000-0000-4000-8000-000000000000";
  const THIRD = "23000000-0000-4000-8000-000000000000"; // bài có tiết lộ nội dung
  const MEMBER = "24000000-0000-4000-8000-000000000000";
  const PAID = "25000000-0000-4000-8000-000000000000";
  const ADMIN = "26000000-0000-4000-8000-000000000000";
  const everyone = [FIRST, SECOND, THIRD, MEMBER, PAID, ADMIN];
  const BODY = LONG.repeat(5); // dài hơn đoạn trích 200 ký tự
  const TEASER = BODY.slice(0, 200);
  let premiumFilm: string;
  const ids: Record<string, string> = {};

  type Row = { content: string; locked: boolean };
  const feed = (role: string, uid: string | null) =>
    as<Row>(role, uid, "select content, locked from review_feed where film_id = $1 order by published_at", [premiumFilm]);
  const bodies = async (role: string, uid: string | null) => (await feed(role, uid)).map((r) => (r.locked ? "khóa" : "đọc"));
  const settings = (enabled: boolean, guest = 1, member = 1) =>
    db.query("update site_settings set premium_enabled = $1, guest_free_reviews = $2, member_free_reviews = $3", [enabled, guest, member]);
  const bodyOf = async (role: string, uid: string | null, id: string) =>
    (await as<{ body: string | null }>(role, uid, "select review_body($1) as body", [id]))[0].body;

  beforeAll(async () => {
    const f = await db.query<{ id: string }>("insert into films (slug, title) values ('phim-premium', 'Phim Premium') returning id");
    premiumFilm = f.rows[0].id;
    for (const [i, uid] of everyone.entries()) {
      await db.query("insert into auth.users values ($1)", [uid]);
      await name(uid, `Người Gói ${i}`);
    }
    await db.query("update profiles set role = 'admin' where id = $1", [ADMIN]);
    await db.query("update profiles set premium_until = now() + interval '1 day' where id = $1", [PAID]);
    for (const [i, uid] of [FIRST, SECOND, THIRD].entries()) {
      const [row] = await user(
        uid,
        "insert into reviews (film_id, author_id, score, title, content, spoiler) values ($1, $2, 7, 'Bài có phí', $3, $4) returning id",
        [premiumFilm, uid, BODY, uid === THIRD],
      );
      ids[uid] = row.id as string;
      await db.query("update reviews set published_at = '2026-01-01'::timestamptz + make_interval(days => $1) where id = $2", [i, row.id]);
    }
  });
  afterAll(async () => {
    await settings(false);
    await db.query("delete from auth.users where id = any($1)", [everyone]);
    await db.query("delete from films where id = $1", [premiumFilm]);
  });

  it("mặc định tắt, mỗi bên một bài; tắt thì ai cũng đọc đầy đủ", async () => {
    const r = await db.query("select premium_enabled, guest_free_reviews, member_free_reviews from site_settings");
    expect(r.rows).toEqual([{ premium_enabled: false, guest_free_reviews: 1, member_free_reviews: 1 }]);
    expect(await feed("anon", null)).toEqual(Array(3).fill({ content: BODY, locked: false }));
  });

  it("bật: khách đọc bài sớm nhất, bài khác chỉ có đoạn trích, bài spoiler không trích", async () => {
    await settings(true);
    expect(await feed("anon", null)).toEqual([
      { content: BODY, locked: false },
      { content: TEASER, locked: true },
      { content: "", locked: true },
    ]);
  });

  it("gọi thẳng bảng không lấy hay dò được nội dung", async () => {
    await settings(true);
    for (const run of [anon, (sql: string, p?: unknown[]) => user(MEMBER, sql, p)]) {
      await expect(run("select content from reviews")).rejects.toThrow(/permission denied/);
      await expect(run("select * from reviews")).rejects.toThrow(/permission denied/);
      await expect(run("select id from reviews where content like 'N%'")).rejects.toThrow(/permission denied/);
      await expect(run("select id from reviews order by content")).rejects.toThrow(/permission denied/);
    }
    await expect(user(FIRST, "update reviews set score = 7 where author_id = $1 returning content", [FIRST])).rejects.toThrow(/permission denied/);
    expect(await bodyOf("anon", null, ids[SECOND])).toBe(TEASER);
  });

  it("mức của khách và người miễn phí đổi được riêng", async () => {
    await settings(true, 0, 2);
    expect(await bodies("anon", null)).toEqual(["khóa", "khóa", "khóa"]);
    expect(await bodies("authenticated", MEMBER)).toEqual(["đọc", "đọc", "khóa"]);
    expect(await bodyOf("authenticated", MEMBER, ids[SECOND])).toBe(BODY);
  });

  it("Premium còn hạn và admin đọc hết; hết hạn thì khóa lại", async () => {
    await settings(true);
    expect(await bodies("authenticated", PAID)).toEqual(["đọc", "đọc", "đọc"]);
    expect(await bodies("authenticated", ADMIN)).toEqual(["đọc", "đọc", "đọc"]);
    await db.query("update profiles set premium_until = now() - interval '1 minute' where id = $1", [PAID]);
    expect(await bodies("authenticated", PAID)).toEqual(["đọc", "khóa", "khóa"]);
    await db.query("update profiles set premium_until = now() + interval '1 day' where id = $1", [PAID]);
  });

  it("tác giả đọc được bài của mình và lấy lại để sửa", async () => {
    await settings(true);
    expect(await bodies("authenticated", THIRD)).toEqual(["đọc", "khóa", "đọc"]);
    expect(await user(THIRD, "select title, content, spoiler, status from my_review($1)", [premiumFilm])).toEqual([
      { title: "Bài có phí", content: BODY, spoiler: true, status: "published" },
    ]);
    expect(await user(MEMBER, "select content from my_review($1)", [premiumFilm])).toEqual([]);
    await expect(anon("select content from my_review($1)", [premiumFilm])).rejects.toThrow(/permission denied/);
  });

  it("người dùng không tự cấp Premium, không đọc hạn, không đổi cấu hình", async () => {
    await expect(user(MEMBER, "update profiles set premium_until = now() + interval '1 year' where id = $1", [MEMBER])).rejects.toThrow(
      /permission denied/,
    );
    await expect(user(MEMBER, "select premium_until from profiles")).rejects.toThrow(/permission denied/);
    await expect(user(MEMBER, "update site_settings set premium_enabled = false")).rejects.toThrow(/permission denied/);
  });

  it("bài đang ẩn không lộ nội dung cho người khác", async () => {
    await settings(false);
    await db.query("update reviews set status = 'hidden' where id = $1", [ids[SECOND]]);
    expect(await bodyOf("anon", null, ids[SECOND])).toBeNull();
    expect(await bodyOf("authenticated", MEMBER, ids[SECOND])).toBeNull();
    expect(await bodyOf("authenticated", SECOND, ids[SECOND])).toBe(BODY);
    // Bài ẩn không tính vào số bài đọc miễn phí.
    await settings(true, 2);
    expect(await bodies("anon", null)).toEqual(["đọc", "đọc"]);
    await db.query("update reviews set status = 'published' where id = $1", [ids[SECOND]]);
  });
});

describe("quản trị", () => {
  const ADMIN = "31000000-0000-4000-8000-000000000000";
  const WRITER = "32000000-0000-4000-8000-000000000000";
  const BODY = LONG.repeat(3);
  let adminFilm: string;
  let review: string;

  const add = "insert into watch_options (film_id, platform, url, type, quality, label) values ($1, $2, $3, $4, $5, $6) returning id";
  const link = (over: Partial<Record<"platform" | "url" | "label", string>> = {}) => [
    adminFilm,
    over.platform ?? "vieon",
    over.url ?? "https://example.com/xem",
    "free",
    "HD",
    over.label ?? "Vietsub",
  ];
  const links = async () =>
    (await db.query<{ url: string }>("select url from watch_options where film_id = $1 order by url", [adminFilm])).rows.map((r) => r.url);
  const list = (uid: string, status = "published") => user(uid, "select * from admin_reviews($1)", [status]);
  const setStatus = (uid: string, id: string, status: string) =>
    user(uid, "select * from set_review_status($1, $2)", [id, status]);

  beforeAll(async () => {
    const f = await db.query<{ id: string }>("insert into films (slug, title) values ('phim-quan-tri', 'Phim Quản Trị') returning id");
    adminFilm = f.rows[0].id;
    await db.query("insert into auth.users values ($1), ($2)", [ADMIN, WRITER]);
    await name(WRITER, "Người Viết T21");
    await db.query("update profiles set role = 'admin' where id = $1", [ADMIN]);
    const [row] = await user(
      WRITER,
      "insert into reviews (film_id, author_id, score, title, content) values ($1, $2, 8, 'Bài cần duyệt', $3) returning id",
      [adminFilm, WRITER, BODY],
    );
    review = row.id as string;
  });
  afterAll(async () => {
    await db.query("delete from auth.users where id in ($1, $2)", [ADMIN, WRITER]);
    await db.query("delete from films where id = $1", [adminFilm]);
  });

  it("khách và người thường không thêm, sửa, xóa được link", async () => {
    await db.query("insert into watch_options (film_id, platform, url) values ($1, 'cgv', 'https://cgv.example/ve')", [adminFilm]);
    await expect(anon(add, link())).rejects.toThrow(/permission denied/);
    await expect(user(WRITER, add, link())).rejects.toThrow(/row-level security/);
    expect(await user(WRITER, "update watch_options set url = 'https://xau.example' where film_id = $1 returning id", [adminFilm])).toEqual([]);
    expect(await user(WRITER, "delete from watch_options where film_id = $1 returning id", [adminFilm])).toEqual([]);
    expect(await links()).toEqual(["https://cgv.example/ve"]);
  });

  it("admin thêm, sửa, xóa được link", async () => {
    const [{ id }] = (await user(ADMIN, add, link())) as { id: string }[];
    expect(await user(ADMIN, "update watch_options set url = 'https://example.com/moi' where id = $1 returning id", [id])).toHaveLength(1);
    expect(await links()).toContain("https://example.com/moi");
    expect(await user(ADMIN, "delete from watch_options where id = $1 returning id", [id])).toHaveLength(1);
    expect(await links()).not.toContain("https://example.com/moi");
  });

  it("admin cũng không chuyển link sang phim khác", async () => {
    await expect(user(ADMIN, "update watch_options set film_id = $1", [film])).rejects.toThrow(/permission denied/);
  });

  it.each([
    ["địa chỉ http", { url: "http://example.com" }, /watch_options_url_https/],
    ["địa chỉ quá dài", { url: "https://example.com/" + "a".repeat(2000) }, /watch_options_url_len/],
    ["ghi chú quá dài", { label: "a".repeat(61) }, /watch_options_label_len/],
    ["nền tảng lạ", { platform: "lau" }, /watch_options_platform/],
  ] as const)("từ chối %s", async (_name, over, message) => {
    await expect(user(ADMIN, add, link(over))).rejects.toThrow(message);
  });

  it("chỉ admin xem được danh sách bài để duyệt, kèm nội dung", async () => {
    await expect(anon("select * from admin_reviews('published')")).rejects.toThrow(/permission denied/);
    await expect(list(WRITER)).rejects.toThrow(/admin_only/);
    const rows = (await list(ADMIN)).filter((r) => r.id === review);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ content: BODY, film_slug: "phim-quan-tri", author_name: "Người Viết T21", status: "published" });
  });

  it("người thường và tác giả không đổi được trạng thái bài", async () => {
    await expect(setStatus(WRITER, review, "hidden")).rejects.toThrow(/admin_only/);
    await expect(anon("select * from set_review_status($1, 'hidden')", [review])).rejects.toThrow(/permission denied/);
    await expect(user(WRITER, "update reviews set status = 'hidden' where id = $1", [review])).rejects.toThrow(/permission denied/);
  });

  it("ẩn bài thì rời trang công khai, điểm phim tính lại; hiện lại được", async () => {
    const score = async () =>
      (await db.query<{ site_score: string | null; vote_count: number }>("select site_score, vote_count from films where id = $1", [adminFilm])).rows[0];
    expect((await score()).vote_count).toBe(1);
    expect(await setStatus(ADMIN, review, "hidden")).toEqual([{ review_slug: expect.stringMatching(/^phim-quan-tri-/), film_slug: "phim-quan-tri" }]);
    expect(await anon("select id from review_feed where film_id = $1", [adminFilm])).toEqual([]);
    expect(await score()).toEqual({ site_score: null, vote_count: 0 });
    expect((await list(ADMIN, "hidden")).map((r) => r.id)).toContain(review);
    await setStatus(ADMIN, review, "published");
    expect(await anon("select id from review_feed where film_id = $1", [adminFilm])).toHaveLength(1);
    expect((await score()).vote_count).toBe(1);
  });

  it("báo lỗi khi trạng thái sai hoặc không có bài", async () => {
    await expect(setStatus(ADMIN, review, "xoa")).rejects.toThrow(/reviews_status_check/);
    await expect(setStatus(ADMIN, "00000000-0000-4000-8000-000000000000", "hidden")).rejects.toThrow(/review_not_found/);
  });
});

describe("dữ liệu riêng tư", () => {
  it("watchlist chỉ chủ tài khoản thấy", async () => {
    await user(A, "insert into watchlist (user_id, film_id) values ($1, $2)", [A, film]);
    expect(await user(A, "select film_id from watchlist")).toHaveLength(1);
    expect(await user(B, "select film_id from watchlist")).toHaveLength(0);
    await expect(anon("select film_id from watchlist")).rejects.toThrow(/permission denied/);
  });

  it("lượt click chỉ service_role truy cập được", async () => {
    await expect(user(A, "select id from affiliate_clicks")).rejects.toThrow(/permission denied/);
    await expect(anon("insert into affiliate_clicks (platform) values ('vieon')")).rejects.toThrow(/permission denied/);
    await as("service_role", null, "insert into affiliate_clicks (film_id, user_id, platform) values ($1, $2, 'vieon')", [film, A]);
  });

  it("mọi bảng public đều bật RLS", async () => {
    const r = await db.query("select relname from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity");
    expect(r.rows).toEqual([]);
  });

  it("xóa tài khoản thì xóa dữ liệu cá nhân, giữ lượt click ẩn danh", async () => {
    await db.query("delete from auth.users where id = $1", [A]);
    expect((await db.query("select 1 from reviews where author_id = $1", [A])).rows).toEqual([]);
    expect((await db.query("select user_id from affiliate_clicks")).rows).toEqual([{ user_id: null }]);
  });
});

describe("watchlist (T34)", () => {
  const WA = "41000000-0000-4000-8000-000000000000";
  const WB = "42000000-0000-4000-8000-000000000000";
  let wf: string;
  const rowsOf = (uid: string) => user(uid, "select film_id, state from watchlist");

  beforeAll(async () => {
    const f = await db.query<{ id: string }>("insert into films (slug, title) values ('phim-watchlist', 'Phim Watchlist') returning id");
    wf = f.rows[0].id;
    await db.query("insert into auth.users values ($1), ($2)", [WA, WB]);
  });
  afterAll(async () => {
    await db.query("delete from auth.users where id in ($1, $2)", [WA, WB]);
    await db.query("delete from films where id = $1", [wf]);
  });

  it("khách không đọc, không ghi được", async () => {
    await expect(anon("select * from watchlist")).rejects.toThrow(/permission denied/);
    await expect(anon("insert into watchlist (user_id, film_id, state) values ($1, $2, 'want')", [WA, wf])).rejects.toThrow(/permission denied/);
  });

  it("người dùng thêm, đổi, xóa được dòng của mình", async () => {
    await user(WA, "insert into watchlist (user_id, film_id, state) values ($1, $2, 'want')", [WA, wf]);
    expect(await rowsOf(WA)).toEqual([{ film_id: wf, state: "want" }]);
    expect(await user(WA, "update watchlist set state = 'watching' where film_id = $1 returning state", [wf])).toEqual([{ state: "watching" }]);
    expect(await user(WA, "delete from watchlist where film_id = $1 returning film_id", [wf])).toHaveLength(1);
    expect(await rowsOf(WA)).toEqual([]);
  });

  it("không đọc, không sửa, không xóa được dòng của người khác", async () => {
    await user(WA, "insert into watchlist (user_id, film_id, state) values ($1, $2, 'want')", [WA, wf]);
    expect(await rowsOf(WB)).toEqual([]);
    expect(await user(WB, "update watchlist set state = 'watched' where film_id = $1 returning state", [wf])).toEqual([]);
    expect(await user(WB, "delete from watchlist where film_id = $1 returning film_id", [wf])).toEqual([]);
    expect(await rowsOf(WA)).toEqual([{ film_id: wf, state: "want" }]);
  });

  it("không thêm giùm người khác", async () => {
    await expect(user(WB, "insert into watchlist (user_id, film_id, state) values ($1, $2, 'want')", [WA, wf])).rejects.toThrow(/row-level security/);
  });

  it("không chuyển dòng sang người khác khi sửa", async () => {
    await expect(user(WA, "update watchlist set user_id = $1 where film_id = $2", [WB, wf])).rejects.toThrow();
  });

  it("trạng thái ngoài ba giá trị bị từ chối; mỗi người một dòng mỗi phim", async () => {
    await expect(user(WB, "insert into watchlist (user_id, film_id, state) values ($1, $2, 'khac')", [WB, wf])).rejects.toThrow(/state/);
    await user(WB, "insert into watchlist (user_id, film_id, state) values ($1, $2, 'watched')", [WB, wf]);
    await expect(user(WB, "insert into watchlist (user_id, film_id, state) values ($1, $2, 'want')", [WB, wf])).rejects.toThrow(/duplicate|unique/);
  });

  it("xóa phim hoặc xóa tài khoản thì xóa dòng theo", async () => {
    const f2 = await db.query<{ id: string }>("insert into films (slug, title) values ('phim-watchlist-2', 'Phim 2') returning id");
    await user(WA, "insert into watchlist (user_id, film_id, state) values ($1, $2, 'want')", [WA, f2.rows[0].id]);
    await db.query("delete from films where id = $1", [f2.rows[0].id]);
    expect((await db.query("select 1 from watchlist where film_id = $1", [f2.rows[0].id])).rows).toEqual([]);
    await db.query("delete from auth.users where id = $1", [WB]);
    expect((await db.query("select 1 from watchlist where user_id = $1", [WB])).rows).toEqual([]);
    await db.query("insert into auth.users values ($1)", [WB]);
  });
});

describe("dashboard quản trị (T41)", () => {
  const DADMIN = "51000000-0000-4000-8000-000000000000";
  const DUSER = "52000000-0000-4000-8000-000000000000";
  const DOTHER = "53000000-0000-4000-8000-000000000000";
  const EMAIL = "nguoi.dung@gmail.com";
  let dfilm: string;
  const call = (uid: string, sql: string, p?: unknown[]) => user(uid, sql, p);

  beforeAll(async () => {
    await db.query("insert into auth.users (id, email) values ($1, 'quan.tri@example.com'), ($2, $4), ($3, 'khac@example.com')", [DADMIN, DUSER, DOTHER, EMAIL]);
    await db.query("update profiles set role = 'admin' where id = $1", [DADMIN]);
    await name(DUSER, "Người Dùng Dash");
    await name(DOTHER, "Khác Dash");
    const f = await db.query<{ id: string }>("insert into films (slug, title) values ('phim-dash', 'Phim Dash') returning id");
    dfilm = f.rows[0].id;
    await db.query("insert into reviews (film_id, author_id, score, title, content) values ($1, $2, 8, 'Bài của dash', $3)", [dfilm, DUSER, LONG.repeat(2)]);
    await db.query("insert into affiliate_clicks (film_id, platform, clicked_at) values ($1, 'cgv', now()), ($1, 'cgv', now() - interval '2 days'), ($1, 'netflix', now() - interval '10 days')", [dfilm]);
  });
  afterAll(async () => {
    await db.query("delete from affiliate_clicks where film_id = $1", [dfilm]);
    await db.query("delete from auth.users where id in ($1, $2, $3)", [DADMIN, DUSER, DOTHER]);
    await db.query("delete from films where id = $1", [dfilm]);
  });

  const FUNCS = [
    "select * from admin_stats()",
    "select * from admin_recent_users(10)",
    "select * from admin_users('', 50, 0)",
    "select * from admin_click_stats(30)",
  ];

  it("khách không gọi được hàm nào; người thường bị từ chối", async () => {
    for (const sql of FUNCS) {
      await expect(anon(sql)).rejects.toThrow(/permission denied/);
      await expect(call(DUSER, sql)).rejects.toThrow(/admin_only/);
    }
  });

  it("số liệu tổng hợp khớp với đếm trực tiếp trong bảng", async () => {
    const [s] = (await call(DADMIN, "select * from admin_stats()")) as Record<string, string | number>[];
    const count = async (sql: string) => Number((await db.query<{ n: string }>(sql)).rows[0].n);
    expect(Number(s.users_total)).toBe(await count("select count(*) n from profiles"));
    expect(Number(s.reviews_total)).toBe(await count("select count(*) n from reviews where content is not null"));
    expect(Number(s.reviews_hidden)).toBe(await count("select count(*) n from reviews where status = 'hidden' and content is not null"));
    expect(Number(s.films_without_links)).toBe(await count("select count(*) n from films f where not exists (select 1 from watch_options w where w.film_id = f.id)"));
    // Hai lượt trong 7 ngày (hôm nay và 2 ngày trước), lượt 10 ngày trước không tính.
    expect(Number(s.clicks_7d)).toBeGreaterThanOrEqual(2);
    expect(Number(s.users_7d)).toBeGreaterThanOrEqual(3);
    expect(Number(s.reviews_today)).toBeGreaterThanOrEqual(1);
  });

  it("lượt bấm theo nền tảng trong khoảng ngày", async () => {
    const week = (await call(DADMIN, "select * from admin_click_stats(7)")) as { platform: string; clicks: string | number }[];
    const month = (await call(DADMIN, "select * from admin_click_stats(30)")) as { platform: string; clicks: string | number }[];
    const of = (rows: typeof week, p: string) => Number(rows.find((r) => r.platform === p)?.clicks ?? 0);
    expect(of(week, "cgv")).toBeGreaterThanOrEqual(2);
    expect(of(week, "netflix")).toBe(0);
    expect(of(month, "netflix")).toBeGreaterThanOrEqual(1);
  });

  it("danh sách người dùng: email che bớt, không bao giờ trả email đầy đủ", async () => {
    const all = (await call(DADMIN, "select * from admin_users('', 50, 0)")) as Record<string, unknown>[];
    const mine = all.find((u) => u.id === DUSER)!;
    expect(mine.email_masked).toBe("ng***@gmail.com");
    expect(mine.display_name).toBe("Người Dùng Dash");
    expect(Number(mine.review_count)).toBe(1);
    expect(JSON.stringify(all)).not.toContain(EMAIL);
    expect(JSON.stringify(all)).not.toContain("quan.tri@example.com");
    const recent = (await call(DADMIN, "select * from admin_recent_users(3)")) as Record<string, unknown>[];
    expect(recent.length).toBeLessThanOrEqual(3);
    expect(JSON.stringify(recent)).not.toContain(EMAIL);
  });

  it("tìm theo tên hiển thị (không phân biệt hoa thường, ký tự đặc biệt không phá câu tìm) và phân trang", async () => {
    const found = (await call(DADMIN, "select * from admin_users('dùng dash', 50, 0)")) as { id: string; total: string | number }[];
    expect(found.map((u) => u.id)).toEqual([DUSER]);
    expect(Number(found[0].total)).toBe(1);
    expect(await call(DADMIN, "select * from admin_users('%', 50, 0)")).toEqual([]);
    expect(await call(DADMIN, "select * from admin_users('_', 50, 0)")).toEqual([]);
    const page = (await call(DADMIN, "select * from admin_users('', 1, 0)")) as { total: string | number }[];
    expect(page).toHaveLength(1);
    expect(Number(page[0].total)).toBeGreaterThanOrEqual(3);
  });

  it("che email cả khi tên ngắn hoặc không có email", async () => {
    expect((await db.query<{ m: string | null }>("select public.mask_email('a@x.vn') as m")).rows[0].m).toBe("a***@x.vn");
    expect((await db.query<{ m: string | null }>("select public.mask_email('ab@x.vn') as m")).rows[0].m).toBe("a***@x.vn");
    expect((await db.query<{ m: string | null }>("select public.mask_email(null) as m")).rows[0].m).toBeNull();
    expect((await db.query<{ m: string | null }>("select public.mask_email('khongco') as m")).rows[0].m).toBeNull();
  });
});

describe("tin tức (T42)", () => {
  const NADMIN = "61000000-0000-4000-8000-000000000000";
  const NUSER = "62000000-0000-4000-8000-000000000000";
  const BODY = "Nội dung bài tin tức đủ dài để đăng, hơn hai mươi ký tự.";
  const ins = "insert into news (slug, title, excerpt, body, category, status, published_at) values ($1, $2, 'Tóm tắt', $3, 'phim-rap', $4, $5) returning id";
  const add = async (slug: string, status = "draft", at: string | null = null, body = BODY) =>
    ((await user(NADMIN, ins, [slug, "Tiêu đề " + slug, body, status, at])) as { id: string }[])[0].id;
  const slugs = async (role: "anon" | "user" | "admin") => {
    const sql = "select slug from news where slug like 'nt-%' order by slug";
    const rows = role === "anon" ? await anon(sql) : await user(role === "admin" ? NADMIN : NUSER, sql);
    return (rows as { slug: string }[]).map((r) => r.slug);
  };
  const wipe = () => db.query("delete from news where slug like 'nt-%'");

  beforeAll(async () => {
    await db.query("insert into auth.users (id, email) values ($1, 'bien.tap@example.com'), ($2, 'nguoi.thuong@example.com')", [NADMIN, NUSER]);
    await db.query("update profiles set role = 'admin' where id = $1", [NADMIN]);
  });
  afterAll(async () => {
    await wipe();
    await db.query("delete from auth.users where id in ($1, $2)", [NADMIN, NUSER]);
  });
  afterEach(wipe);

  it("khách và người thường không thêm, sửa, xóa được", async () => {
    await expect(anon(ins, ["nt-a", "Tiêu đề a", BODY, "draft", null])).rejects.toThrow(/permission denied/);
    await expect(user(NUSER, ins, ["nt-a", "Tiêu đề a", BODY, "draft", null])).rejects.toThrow(/row-level security/);
    const id = await add("nt-b");
    expect(await user(NUSER, "update news set title = 'Đổi bởi người thường' where id = $1 returning id", [id])).toEqual([]);
    expect(await user(NUSER, "delete from news where id = $1 returning id", [id])).toEqual([]);
    await expect(anon("update news set title = 'x' where id = $1", [id])).rejects.toThrow(/permission denied/);
    expect((await db.query<{ title: string }>("select title from news where id = $1", [id])).rows[0].title).toBe("Tiêu đề nt-b");
  });

  it("khách chỉ đọc bài đã đăng và đã tới giờ; nháp, lịch, thùng rác chỉ admin thấy", async () => {
    await add("nt-draft");
    await add("nt-live", "published");
    await add("nt-later", "published", new Date(Date.now() + 86400_000).toISOString());
    const trashed = await add("nt-trash", "published");
    await user(NADMIN, "update news set status = 'trashed' where id = $1", [trashed]);
    expect(await slugs("anon")).toEqual(["nt-live"]);
    expect(await slugs("user")).toEqual(["nt-live"]);
    expect(await slugs("admin")).toEqual(["nt-draft", "nt-later", "nt-live", "nt-trash"]);
  });

  it("bài hẹn giờ hiện công khai khi tới giờ", async () => {
    const id = await add("nt-timer", "published", new Date(Date.now() + 3600_000).toISOString());
    expect(await slugs("anon")).toEqual([]);
    await db.query("update news set published_at = now() - interval '1 minute' where id = $1", [id]);
    expect(await slugs("anon")).toEqual(["nt-timer"]);
  });

  it("tác giả mặc định là người tạo; không đổi được tác giả hay ngày tạo", async () => {
    const id = await add("nt-author");
    const row = (await db.query<{ author_id: string }>("select author_id from news where id = $1", [id])).rows[0];
    expect(row.author_id).toBe(NADMIN);
    await expect(user(NADMIN, "update news set author_id = $1 where id = $2", [NUSER, id])).rejects.toThrow(/permission denied/);
    await expect(user(NADMIN, "update news set created_at = now() where id = $1", [id])).rejects.toThrow(/permission denied/);
    await expect(user(NADMIN, "update news set published_at = now(), status = 'draft' where id = $1", [id])).resolves.toBeDefined();
  });

  it("ngày đăng ghi lần đầu khi đăng, giữ nguyên khi sửa, gỡ về nháp rồi đăng lại", async () => {
    const id = await add("nt-date");
    const at = async () => (await db.query<{ p: string | null }>("select published_at::text as p from news where id = $1", [id])).rows[0].p;
    expect(await at()).toBeNull();
    await user(NADMIN, "update news set status = 'published' where id = $1", [id]);
    const first = await at();
    expect(first).not.toBeNull();
    await user(NADMIN, "update news set title = 'Tiêu đề đã sửa lần hai' where id = $1", [id]);
    expect(await at()).toBe(first);
    await user(NADMIN, "update news set status = 'draft' where id = $1", [id]);
    await user(NADMIN, "update news set status = 'published' where id = $1", [id]);
    expect(await at()).toBe(first);
  });

  it("thùng rác ghi giờ bỏ vào, khôi phục thì xóa giờ", async () => {
    const id = await add("nt-bin", "published");
    const trashedAt = async () => (await db.query<{ t: string | null }>("select trashed_at::text as t from news where id = $1", [id])).rows[0].t;
    expect(await trashedAt()).toBeNull();
    await user(NADMIN, "update news set status = 'trashed' where id = $1", [id]);
    expect(await trashedAt()).not.toBeNull();
    await user(NADMIN, "update news set status = 'draft' where id = $1", [id]);
    expect(await trashedAt()).toBeNull();
  });

  it("ràng buộc: đường dẫn, độ dài, thể loại, thẻ, địa chỉ https", async () => {
    const base = (over: Record<string, unknown>) => {
      const v = { slug: "nt-ok", title: "Tiêu đề hợp lệ", excerpt: "t", body: BODY, category: "phim-rap", tags: [] as string[], cover_url: null as string | null, source_name: null, source_url: null as string | null, ...over };
      return user(NADMIN, "insert into news (slug, title, excerpt, body, category, tags, cover_url, source_name, source_url) values ($1, $2, $3, $4, $5, $6, $7, $8, $9)", [v.slug, v.title, v.excerpt, v.body, v.category, v.tags, v.cover_url, v.source_name, v.source_url]);
    };
    await expect(base({})).resolves.toBeDefined();
    await wipe();
    await expect(base({ slug: "Nt-Hoa" })).rejects.toThrow(/slug/);
    await expect(base({ slug: "nt--doi" })).rejects.toThrow(/slug/);
    await expect(base({ slug: "nt" })).rejects.toThrow(/slug/);
    await expect(base({ title: "Ngắn" })).rejects.toThrow(/title/);
    await expect(base({ title: "x".repeat(151) })).rejects.toThrow(/title/);
    await expect(base({ excerpt: "x".repeat(301) })).rejects.toThrow(/excerpt/);
    await expect(base({ body: "x".repeat(50001) })).rejects.toThrow(/body/);
    await expect(base({ category: "khong-co" })).rejects.toThrow(/category/);
    await expect(base({ tags: ["a"] })).rejects.toThrow(/tags/);
    await expect(base({ tags: Array.from({ length: 11 }, (_, i) => "the-" + i) })).rejects.toThrow(/tags/);
    await expect(base({ cover_url: "http://example.com/a.jpg" })).rejects.toThrow(/cover_url/);
    await expect(base({ cover_url: "javascript:alert(1)" })).rejects.toThrow(/cover_url/);
    await expect(base({ source_url: "ftp://example.com" })).rejects.toThrow(/source_url/);
    await expect(base({ cover_url: "https://example.com/a.jpg", source_url: "https://example.com/bai" })).resolves.toBeDefined();
  });

  it("đường dẫn là duy nhất kể cả bài trong thùng rác", async () => {
    const id = await add("nt-dup");
    await user(NADMIN, "update news set status = 'trashed' where id = $1", [id]);
    await expect(add("nt-dup")).rejects.toMatchObject({ code: "23505" });
  });

  it("đăng bài cần nội dung đủ dài; nháp thì không", async () => {
    await expect(add("nt-short", "published", null, "ngắn")).rejects.toThrow(/body/);
    await expect(add("nt-short2", "draft", null, "ngắn")).resolves.toBeDefined();
  });

  it("lịch sử sửa: lưu bản cũ khi đổi tiêu đề, tóm tắt hoặc nội dung; giữ tối đa 20; chỉ admin đọc", async () => {
    const id = await add("nt-rev");
    const count = async () => Number((await db.query<{ n: string }>("select count(*) n from news_revisions where news_id = $1", [id])).rows[0].n);
    await user(NADMIN, "update news set status = 'published' where id = $1", [id]);
    expect(await count()).toBe(0);
    await user(NADMIN, "update news set body = $2 where id = $1", [id, "Nội dung sửa lần một, vẫn đủ dài để hợp lệ."]);
    expect(await count()).toBe(1);
    const old = (await db.query<{ body: string }>("select body from news_revisions where news_id = $1", [id])).rows[0].body;
    expect(old).toBe(BODY);
    for (let i = 0; i < 25; i++) await user(NADMIN, "update news set body = $2 where id = $1", [id, "Nội dung sửa lần " + i + ", vẫn đủ dài để hợp lệ."]);
    expect(await count()).toBe(20);
    expect(await user(NADMIN, "select id from news_revisions where news_id = $1", [id])).toHaveLength(20);
    expect(await user(NUSER, "select id from news_revisions where news_id = $1", [id])).toEqual([]);
    await expect(anon("select id from news_revisions")).rejects.toThrow(/permission denied/);
    await expect(user(NADMIN, "insert into news_revisions (news_id, title, excerpt, body) values ($1, 'x', 'x', 'x')", [id])).rejects.toThrow(/permission denied/);
    await db.query("delete from news where id = $1", [id]);
    expect(await count()).toBe(0);
  });

  it("view news_feed: chỉ bài công khai, tên người đăng có dự phòng, không lộ email hay id người dùng", async () => {
    await add("nt-feed", "published");
    const rows = (await anon("select * from news_feed where slug = 'nt-feed'")) as Record<string, unknown>[];
    expect(rows).toHaveLength(1);
    expect(rows[0].author_name).toBe("Ban biên tập");
    expect(JSON.stringify(rows)).not.toContain("bien.tap@example.com");
    expect(Object.keys(rows[0])).not.toContain("author_id");
    await name(NADMIN, "Người Biên Tập");
    expect(((await anon("select author_name from news_feed where slug = 'nt-feed'")) as { author_name: string }[])[0].author_name).toBe("Người Biên Tập");
    await add("nt-feed-draft");
    expect(await anon("select slug from news_feed where slug = 'nt-feed-draft'")).toEqual([]);
  });

  it("đếm theo trạng thái: chỉ admin gọi được", async () => {
    await add("nt-c1", "published");
    await add("nt-c2", "published", new Date(Date.now() + 86400_000).toISOString());
    await add("nt-c3");
    await add("nt-c4");
    const gone = await add("nt-c5", "published");
    await user(NADMIN, "update news set status = 'trashed' where id = $1", [gone]);
    const rows = (await user(NADMIN, "select * from admin_news_counts()")) as Record<string, string | number>[];
    const base = (await db.query<{ n: string }>("select count(*) n from news where slug not like 'nt-%'")).rows[0].n;
    void base;
    const [c] = rows;
    expect(Number(c.scheduled)).toBeGreaterThanOrEqual(1);
    expect(Number(c.draft)).toBeGreaterThanOrEqual(2);
    expect(Number(c.trashed)).toBeGreaterThanOrEqual(1);
    expect(Number(c.published)).toBeGreaterThanOrEqual(1);
    await expect(anon("select * from admin_news_counts()")).rejects.toThrow(/permission denied/);
    await expect(user(NUSER, "select * from admin_news_counts()")).rejects.toThrow(/admin_only/);
  });

  it("thao tác hàng loạt: đúng hành động, đúng số dòng, bỏ qua dòng không hợp lệ", async () => {
    const a = await add("nt-h1");
    const b = await add("nt-h2");
    const short = await add("nt-h3", "draft", null, "ngắn");
    const bulk = async (ids: string[], action: string) => Number(((await user(NADMIN, "select admin_news_bulk($1::uuid[], $2) as n", [ids, action])) as { n: string }[])[0].n);
    // Đăng: bài có nội dung ngắn bị bỏ qua thay vì làm hỏng cả lệnh.
    expect(await bulk([a, b, short], "publish")).toBe(2);
    expect(await slugs("anon")).toEqual(["nt-h1", "nt-h2"]);
    expect(await bulk([a], "feature")).toBe(1);
    expect(((await db.query<{ featured: boolean }>("select featured from news where id = $1", [a])).rows[0]).featured).toBe(true);
    expect(await bulk([a], "unfeature")).toBe(1);
    expect(await bulk([a, b], "draft")).toBe(2);
    expect(await slugs("anon")).toEqual([]);
    expect(await bulk([a, b], "trash")).toBe(2);
    // Đã ở thùng rác thì bỏ vào thùng rác lần nữa không đổi gì; đăng bài trong thùng rác không được.
    expect(await bulk([a, b], "trash")).toBe(0);
    expect(await bulk([a], "publish")).toBe(0);
    expect(await bulk([a], "restore")).toBe(1);
    // Chỉ xóa vĩnh viễn được bài đang ở thùng rác.
    expect(await bulk([a], "delete")).toBe(0);
    expect(await bulk([b], "delete")).toBe(1);
    expect((await db.query("select 1 from news where id = $1", [b])).rows).toEqual([]);
    await expect(user(NADMIN, "select admin_news_bulk($1::uuid[], 'xoa-het')", [[a]])).rejects.toThrow(/invalid_action/);
    await expect(user(NADMIN, "select admin_news_bulk($1::uuid[], 'trash')", [Array.from({ length: 201 }, () => a)])).rejects.toThrow(/too_many/);
    await expect(user(NUSER, "select admin_news_bulk($1::uuid[], 'trash')", [[a]])).rejects.toThrow(/admin_only/);
    await expect(anon("select admin_news_bulk(array[]::uuid[], 'trash')")).rejects.toThrow(/permission denied/);
  });

  it("dọn thùng rác: chỉ xóa bài trong thùng rác, trả số bài đã xóa", async () => {
    const keep = await add("nt-keep");
    const t1 = await add("nt-t1");
    const t2 = await add("nt-t2", "published");
    await user(NADMIN, "update news set status = 'trashed' where id in ($1, $2)", [t1, t2]);
    const n = Number(((await user(NADMIN, "select admin_news_empty_trash() as n")) as { n: string }[])[0].n);
    expect(n).toBeGreaterThanOrEqual(2);
    expect((await db.query("select 1 from news where id = $1", [keep])).rows).toHaveLength(1);
    expect((await db.query("select 1 from news where id in ($1, $2)", [t1, t2])).rows).toEqual([]);
    await expect(user(NUSER, "select admin_news_empty_trash()")).rejects.toThrow(/admin_only/);
  });

  it("xóa tài khoản người đăng thì bài còn, tác giả để trống", async () => {
    const tmp = "63000000-0000-4000-8000-000000000000";
    await db.query("insert into auth.users (id) values ($1)", [tmp]);
    await db.query("update profiles set role = 'admin' where id = $1", [tmp]);
    const id = ((await user(tmp, ins, ["nt-orphan", "Tiêu đề nt-orphan", BODY, "published", null])) as { id: string }[])[0].id;
    await db.query("delete from auth.users where id = $1", [tmp]);
    expect((await db.query<{ author_id: string | null }>("select author_id from news where id = $1", [id])).rows[0].author_id).toBeNull();
    expect(((await anon("select author_name from news_feed where slug = 'nt-orphan'")) as { author_name: string }[])[0].author_name).toBe("Ban biên tập");
  });
});

describe("cài đặt và thống kê quản trị (T45)", () => {
  const SADMIN = "71000000-0000-4000-8000-000000000000";
  const SUSER = "72000000-0000-4000-8000-000000000000";
  const read = "select * from admin_settings()";
  const save = "select admin_save_settings($1, $2, $3, $4)";

  beforeAll(async () => {
    await db.query("insert into auth.users (id) values ($1), ($2)", [SADMIN, SUSER]);
    await db.query("update profiles set role = 'admin' where id = $1", [SADMIN]);
  });
  afterAll(async () => {
    await db.query("update site_settings set ugc_enabled = true, premium_enabled = false, guest_free_reviews = 1, member_free_reviews = 1");
  });

  it("admin đọc và lưu được cài đặt", async () => {
    await user(SADMIN, save, [false, true, 2, 5]);
    expect(await user(SADMIN, read)).toEqual([{ ugc_enabled: false, premium_enabled: true, guest_free_reviews: 2, member_free_reviews: 5 }]);
  });

  it("người thường và khách bị từ chối; số âm hoặc quá lớn bị từ chối", async () => {
    await expect(user(SUSER, read)).rejects.toThrow(/admin_only/);
    await expect(user(SUSER, save, [true, false, 1, 1])).rejects.toThrow(/admin_only/);
    await expect(anon(read)).rejects.toThrow(/permission denied/);
    await expect(anon(save, [true, false, 1, 1])).rejects.toThrow(/permission denied/);
    await expect(user(SADMIN, save, [true, false, -1, 1])).rejects.toThrow(/invalid_settings/);
    await expect(user(SADMIN, save, [true, false, 1, 1001])).rejects.toThrow(/invalid_settings/);
    await expect(user(SADMIN, save, [null, false, 1, 1])).rejects.toThrow(/invalid_settings/);
  });

  it("số theo ngày đủ mọi ngày, đếm đúng lượt bấm; phim được bấm nhiều nhất", async () => {
    await db.query("delete from affiliate_clicks");
    await db.query("insert into affiliate_clicks (film_id, platform) values ($1, 'vieon'), ($1, 'cgv')", [film]);
    await db.query("insert into affiliate_clicks (film_id, platform, clicked_at) values ($1, 'cgv', now() - interval '40 days')", [film]);
    const days = (await user(SADMIN, "select * from admin_daily_stats(7)")) as { day: unknown; new_users: string; clicks: string }[];
    expect(days).toHaveLength(7);
    expect(Number(days[0].clicks)).toBe(2); // ngày mới nhất đứng đầu
    expect(days.reduce((n, d) => n + Number(d.clicks), 0)).toBe(2);
    expect(Number(days[0].new_users)).toBeGreaterThanOrEqual(2);
    const top = (await user(SADMIN, "select * from admin_top_clicked_films(30, 10)")) as { film_slug: string; clicks: string }[];
    expect(top.map((t) => [t.film_slug, Number(t.clicks)])).toEqual([["bo-gia-2021", 2]]);
  });

  it("thống kê chỉ dành cho admin", async () => {
    for (const q of ["select * from admin_daily_stats(7)", "select * from admin_top_clicked_films(7, 10)"]) {
      await expect(user(SUSER, q)).rejects.toThrow(/admin_only/);
      await expect(anon(q)).rejects.toThrow(/permission denied/);
    }
  });
});

describe("cộng đồng (T40)", () => {
  const CADMIN = "81000000-0000-4000-8000-000000000000";
  const CA = "82000000-0000-4000-8000-000000000000";
  const CB = "83000000-0000-4000-8000-000000000000";
  const CNONAME = "84000000-0000-4000-8000-000000000000";
  const post = (uid: string, body: string, film_id: string | null = null, spoiler = false) =>
    user(uid, "insert into posts (author_id, body, film_id, spoiler) values ($1, $2, $3, $4) returning id, hashtags, status, likes", [uid, body, film_id, spoiler]);

  beforeAll(async () => {
    await db.query("insert into auth.users (id) values ($1), ($2), ($3), ($4)", [CADMIN, CA, CB, CNONAME]);
    await db.query("update profiles set role = 'admin' where id = $1", [CADMIN]);
    await name(CADMIN, "Admin Cong Dong");
    await name(CA, "Nguoi Mot");
    await name(CB, "Nguoi Hai");
  });
  afterEach(async () => {
    await db.query("delete from posts where author_id in ($1, $2, $3, $4)", [CADMIN, CA, CB, CNONAME]);
    await db.query("update site_settings set ugc_enabled = true");
  });

  it("đăng được, hashtag do database tính và bỏ giá trị client gửi", async () => {
    const [row] = (await post(CA, "Hôm nay xem #BoGia và #bogia, #Phim_Hay #a #x_y_z rất #hay #hay2 #nhieu #qua")) as { hashtags: string[]; status: string; likes: number }[];
    expect(row.hashtags).toEqual(["bogia", "phim_hay", "x_y_z", "hay", "hay2"]);
    expect(row.status).toBe("published");
    await expect(user(CA, "insert into posts (author_id, body, hashtags) values ($1, 'abc xyz', '{gia}')", [CA])).rejects.toThrow(/permission denied/);
    await expect(user(CA, "insert into posts (author_id, body, likes) values ($1, 'abc xyz', 99)", [CA])).rejects.toThrow(/permission denied/);
    await expect(user(CA, "insert into posts (author_id, body, status) values ($1, 'abc xyz', 'hidden')", [CA])).rejects.toThrow(/permission denied/);
  });

  it("không hashtag khi dính chữ khác, độ dài ngoài 2 đến 30", async () => {
    const [row] = (await post(CA, `a#dinh #m ok#no #${"x".repeat(31)} #${"y".repeat(30)}`)) as { hashtags: string[] }[];
    expect(row.hashtags).toEqual(["y".repeat(30)]);
  });

  it("độ dài nội dung 3 đến 1000", async () => {
    await expect(post(CA, "ab")).rejects.toThrow(/check/);
    await expect(post(CA, "x".repeat(1001))).rejects.toThrow(/check/);
    await post(CA, "x".repeat(1000));
  });

  it("không đăng giúp người khác", async () => {
    await expect(user(CA, "insert into posts (author_id, body) values ($1, 'giả mạo')", [CB])).rejects.toThrow(/row-level security/);
    await expect(anon("insert into posts (author_id, body) values ($1, 'khách')", [CA])).rejects.toThrow(/permission denied/);
  });

  it("cần tên hiển thị", async () => {
    await expect(post(CNONAME, "Chưa có tên")).rejects.toThrow(/post_needs_display_name/);
  });

  it("cấm liên kết", async () => {
    for (const t of ["xem http://a.com đi", "xem HTTPS://a.com", "vào www.abc.vn nhé"]) await expect(post(CA, t)).rejects.toThrow(/post_no_links/);
    await post(CA, "nhắc tới www thôi thì được"); // không có dấu chấm sau www
  });

  it("tối đa 5 bài mỗi giờ mỗi người", async () => {
    for (let i = 0; i < 5; i++) await post(CB, `Bài số ${i} nội dung`);
    await expect(post(CB, "Bài thứ sáu")).rejects.toThrow(/post_rate_limit/);
    await post(CA, "Người khác vẫn đăng được");
    await db.query("update posts set created_at = now() - interval '2 hours' where author_id = $1", [CB]);
    await post(CB, "Qua giờ thì đăng lại được");
  });

  it("công tắc nội dung tắt thì không đăng, không thích, nhưng vẫn xóa và bỏ thích", async () => {
    const [mine] = (await post(CA, "Bài của A")) as { id: string }[];
    const [other] = (await post(CB, "Bài của B")) as { id: string }[];
    await user(CA, "insert into post_likes (user_id, post_id) values ($1, $2)", [CA, other.id]);
    await db.query("update site_settings set ugc_enabled = false");
    await expect(post(CA, "Bài mới")).rejects.toThrow(/row-level security/);
    await expect(user(CB, "insert into post_likes (user_id, post_id) values ($1, $2)", [CB, mine.id])).rejects.toThrow(/row-level security/);
    await user(CA, "delete from post_likes where post_id = $1", [other.id]);
    expect(await user(CA, "delete from posts where id = $1 returning id", [mine.id])).toHaveLength(1);
  });

  it("thích: mỗi người một lượt, đếm bằng trigger, bỏ thích giảm số, được tự thích", async () => {
    const [p] = (await post(CA, "Bài để thích")) as { id: string }[];
    const like = (uid: string) => user(uid, "insert into post_likes (user_id, post_id) values ($1, $2)", [uid, p.id]);
    await like(CB);
    await like(CA); // tự thích được (khác review)
    await expect(like(CB)).rejects.toThrow(/duplicate key/);
    expect(await anon("select likes from posts where id = $1", [p.id])).toEqual([{ likes: 2 }]);
    await user(CB, "delete from post_likes where post_id = $1 and user_id = $2", [p.id, CB]);
    expect(await anon("select likes from posts where id = $1", [p.id])).toEqual([{ likes: 1 }]);
    await expect(user(CA, "insert into post_likes (user_id, post_id) values ($1, $2)", [CB, p.id])).rejects.toThrow(/row-level security/);
  });

  it("chỉ thấy lượt thích của mình; khách không đọc được bảng thích", async () => {
    const [p] = (await post(CA, "Bài có lượt thích")) as { id: string }[];
    await user(CB, "insert into post_likes (user_id, post_id) values ($1, $2)", [CB, p.id]);
    expect(await user(CA, "select * from post_likes")).toHaveLength(0);
    expect(await user(CB, "select * from post_likes")).toHaveLength(1);
    await expect(anon("select * from post_likes")).rejects.toThrow(/permission denied/);
  });

  it("không thích bài bị ẩn hoặc không có", async () => {
    const [p] = (await post(CA, "Bài sẽ bị ẩn")) as { id: string }[];
    await user(CADMIN, "select set_post_status($1, 'hidden')", [p.id]);
    await expect(user(CB, "insert into post_likes (user_id, post_id) values ($1, $2)", [CB, p.id])).rejects.toThrow(/row-level security/);
  });

  it("bài bị ẩn chỉ chủ bài thấy; hiện lại thì ai cũng thấy", async () => {
    const [p] = (await post(CA, "Bài bị ẩn thử")) as { id: string }[];
    await user(CADMIN, "select set_post_status($1, 'hidden')", [p.id]);
    expect(await anon("select id from posts where id = $1", [p.id])).toHaveLength(0);
    expect(await user(CB, "select id from posts where id = $1", [p.id])).toHaveLength(0);
    expect(await anon("select id from post_feed where id = $1", [p.id])).toHaveLength(0);
    expect(await user(CA, "select status from post_feed where id = $1", [p.id])).toEqual([{ status: "hidden" }]);
    await user(CADMIN, "select set_post_status($1, 'published')", [p.id]);
    expect(await anon("select id from posts where id = $1", [p.id])).toHaveLength(1);
  });

  it("xóa: chỉ chủ bài; không sửa được bài", async () => {
    const [p] = (await post(CA, "Bài để xóa")) as { id: string }[];
    expect(await user(CB, "delete from posts where id = $1 returning id", [p.id])).toHaveLength(0);
    await expect(anon("delete from posts where id = $1", [p.id])).rejects.toThrow(/permission denied/);
    await expect(user(CA, "update posts set likes = 99 where id = $1", [p.id])).rejects.toThrow(/permission denied/);
    expect(await user(CA, "delete from posts where id = $1 returning id", [p.id])).toHaveLength(1);
  });

  it("view post_feed kèm tên tác giả, vai trò và phim gắn kèm", async () => {
    await post(CA, "Bài có phim #bogia", film, true);
    expect(await anon("select author_name, author_role, film_slug, film_title, spoiler, hashtags from post_feed")).toEqual([
      { author_name: "Nguoi Mot", author_role: "viewer", film_slug: "bo-gia-2021", film_title: "Bố Già: Đặc Biệt", spoiler: true, hashtags: ["bogia"] },
    ]);
  });

  it("xóa phim thì bài còn, mất phần gắn phim", async () => {
    const f = await db.query<{ id: string }>("insert into films (slug, title) values ('phim-tam-cd', 'Tạm') returning id");
    await post(CA, "Bài gắn phim tạm", f.rows[0].id);
    await db.query("delete from films where id = $1", [f.rows[0].id]);
    expect(await anon("select film_slug from post_feed")).toEqual([{ film_slug: null }]);
  });

  it("trending: đếm hashtag bài đang hiển thị trong khoảng ngày, không lộ bài ẩn", async () => {
    await post(CA, "#bogia #hay");
    await post(CB, "#bogia");
    const [hid] = (await post(CB, "#an_di #bogia")) as { id: string }[];
    await user(CADMIN, "select set_post_status($1, 'hidden')", [hid.id]);
    await db.query("insert into posts (author_id, body) values ($1, '#cu_roi'), ($1, '#bogia cu')", [CA]);
    await db.query("update posts set created_at = now() - interval '10 days' where body in ('#cu_roi', '#bogia cu')");
    expect(await anon("select * from trending_hashtags(7, 5)")).toEqual([
      { tag: "bogia", posts: 2 },
      { tag: "hay", posts: 1 },
    ]);
    const month = (await anon("select tag, posts from trending_hashtags(30, 10)")) as { tag: string; posts: string }[];
    expect(month.map((t) => [t.tag, Number(t.posts)])).toEqual([["bogia", 3], ["cu_roi", 1], ["hay", 1]]);
    expect(await anon("select * from trending_hashtags(7, 1)")).toHaveLength(1);
  });

  it("top reviewer tuần: đếm review có nội dung đang hiển thị, chỉ trả tên", async () => {
    await db.query("delete from reviews where author_id in ($1, $2)", [CA, CB]);
    const f2 = await db.query<{ id: string }>("insert into films (slug, title) values ('phim-top-1', 'Top 1'), ('phim-top-2', 'Top 2') returning id");
    const ins = (uid: string, fid: string, content: string | null, status = "published") =>
      db.query("insert into reviews (film_id, author_id, title, content, score, status) values ($1, $2, 'Tiêu đề review', $3, 8, $4)", [fid, uid, content, status]);
    await ins(CA, f2.rows[0].id, LONG);
    await ins(CA, f2.rows[1].id, LONG);
    await ins(CB, f2.rows[0].id, LONG);
    await ins(CB, f2.rows[1].id, LONG, "hidden");
    await ins(CNONAME, f2.rows[0].id, null);
    const top = await anon("select * from top_reviewers(7, 3)");
    expect(top).toEqual([
      { display_name: "Nguoi Mot", reviews: 2 },
      { display_name: "Nguoi Hai", reviews: 1 },
    ]);
    await db.query("delete from reviews where author_id in ($1, $2, $3)", [CA, CB, CNONAME]);
    expect(await anon("select * from top_reviewers(7, 3)")).toEqual([]);
  });

  it("quản trị: liệt kê, ẩn, hiện; người thường và khách bị từ chối", async () => {
    const [p] = (await post(CA, "Bài cho quản trị")) as { id: string }[];
    expect((await user(CADMIN, "select body, author_name from admin_posts('published')")) as { body: string }[]).toEqual([{ body: "Bài cho quản trị", author_name: "Nguoi Mot" }]);
    await user(CADMIN, "select set_post_status($1, 'hidden')", [p.id]);
    expect(await user(CADMIN, "select id from admin_posts('hidden')")).toHaveLength(1);
    await expect(user(CA, "select * from admin_posts('published')")).rejects.toThrow(/admin_only/);
    await expect(user(CA, "select set_post_status($1, 'hidden')", [p.id])).rejects.toThrow(/admin_only/);
    await expect(anon("select * from admin_posts('published')")).rejects.toThrow(/permission denied/);
    await expect(user(CADMIN, "select set_post_status($1, 'xoa')", [p.id])).rejects.toThrow(/check/);
    await expect(user(CADMIN, "select set_post_status('00000000-0000-4000-8000-000000000999', 'hidden')")).rejects.toThrow(/post_not_found/);
  });

  describe("sửa bài (T50)", () => {
    const edit = (uid: string, id: string, set: string, p: unknown[] = []) =>
      user(uid, `update posts set ${set} where id = $${p.length + 1} returning body, spoiler, hashtags, likes, status, edited_at, film_id`, [...p, id]);

    it("chủ bài sửa được nội dung và Spoiler: hashtag tính lại, ghi thời điểm sửa, giữ lượt thích, phim, trạng thái", async () => {
      const [p] = (await post(CA, "Bài gốc #cu", film)) as { id: string }[];
      await user(CB, "insert into post_likes (user_id, post_id) values ($1, $2)", [CB, p.id]);
      const [row] = (await edit(CA, p.id, "body = $1, spoiler = true", ["Bài đã sửa #moi #Cu"])) as { edited_at: unknown }[];
      expect(row).toMatchObject({ body: "Bài đã sửa #moi #Cu", spoiler: true, hashtags: ["moi", "cu"], likes: 1, status: "published", film_id: film });
      expect(row.edited_at).not.toBeNull();
      expect(await anon("select edited_at is not null as edited, hashtags from post_feed where id = $1", [p.id])).toEqual([{ edited: true, hashtags: ["moi", "cu"] }]);
    });

    it("không đổi gì thì không đánh dấu đã sửa; bài chưa sửa thì edited_at trống", async () => {
      const [p] = (await post(CA, "Bài giữ nguyên")) as { id: string }[];
      expect(await anon("select edited_at from post_feed where id = $1", [p.id])).toEqual([{ edited_at: null }]);
      const [row] = (await edit(CA, p.id, "body = $1, spoiler = false", ["Bài giữ nguyên"])) as { edited_at: unknown }[];
      expect(row.edited_at).toBeNull();
    });

    it("người khác và khách không sửa được", async () => {
      const [p] = (await post(CA, "Bài của A")) as { id: string }[];
      expect(await edit(CB, p.id, "body = $1", ["B sửa bài của A"])).toHaveLength(0);
      await expect(anon("update posts set body = 'khách sửa' where id = $1", [p.id])).rejects.toThrow(/permission denied/);
      expect(await anon("select body from posts where id = $1", [p.id])).toEqual([{ body: "Bài của A" }]);
    });

    it("chỉ hai cột body và spoiler ghi được", async () => {
      const [p] = (await post(CA, "Bài khóa cột")) as { id: string }[];
      for (const set of ["film_id = null", "likes = 5", "status = 'hidden'", "hashtags = '{x}'", "edited_at = now()", `author_id = '${CB}'`, "created_at = now()"]) {
        await expect(edit(CA, p.id, set), set).rejects.toThrow(/permission denied/);
      }
    });

    it("bài bị ẩn không sửa được; hiện lại thì sửa được", async () => {
      const [p] = (await post(CA, "Bài sẽ bị ẩn rồi sửa")) as { id: string }[];
      await user(CADMIN, "select set_post_status($1, 'hidden')", [p.id]);
      expect(await edit(CA, p.id, "body = $1", ["Sửa khi đang ẩn"])).toHaveLength(0);
      expect(await user(CA, "select edited_at from post_feed where id = $1", [p.id])).toEqual([{ edited_at: null }]);
      await user(CADMIN, "select set_post_status($1, 'published')", [p.id]);
      expect(await edit(CA, p.id, "body = $1", ["Sửa sau khi hiện lại"])).toHaveLength(1);
    });

    it("áp lại luật: cấm liên kết, độ dài 3 đến 1000", async () => {
      const [p] = (await post(CA, "Bài để thử luật")) as { id: string }[];
      for (const t of ["xem http://a.com", "vào www.abc.vn"]) await expect(edit(CA, p.id, "body = $1", [t])).rejects.toThrow(/post_no_links/);
      await expect(edit(CA, p.id, "body = $1", ["ab"])).rejects.toThrow(/check/);
      await expect(edit(CA, p.id, "body = $1", ["x".repeat(1001)])).rejects.toThrow(/check/);
      expect(await anon("select body from posts where id = $1", [p.id])).toEqual([{ body: "Bài để thử luật" }]);
    });

    it("công tắc nội dung tắt thì không sửa được", async () => {
      const [p] = (await post(CA, "Bài khi công tắc bật")) as { id: string }[];
      await db.query("update site_settings set ugc_enabled = false");
      await expect(edit(CA, p.id, "body = $1", ["Sửa khi tắt"])).rejects.toThrow(/row-level security/);
    });

    it("sửa không tính vào giới hạn 5 bài mỗi giờ", async () => {
      const ids: string[] = [];
      for (let i = 0; i < 5; i++) ids.push(((await post(CB, `Bài số ${i} để sửa`)) as { id: string }[])[0].id);
      await expect(post(CB, "Bài thứ sáu")).rejects.toThrow(/post_rate_limit/);
      expect(await edit(CB, ids[0], "body = $1", ["Sửa được dù đã đủ 5 bài"])).toHaveLength(1);
    });
  });

  describe("báo cáo bài (T51)", () => {
    const report = (uid: string, postId: string, reason = "spam", note: string | null = null, as_: string = uid) =>
      user(uid, "insert into post_reports (post_id, reporter_id, reason, note) values ($1, $2, $3, $4) returning status, reason", [postId, as_, reason, note]);
    const seed = async (uid: string, body: string) => ((await db.query<{ id: string }>("insert into posts (author_id, body) values ($1, $2) returning id", [uid, body])).rows[0].id);

    it("báo cáo được; người báo cáo chỉ thấy báo cáo của mình; khách không đọc được", async () => {
      const [p] = (await post(CA, "Bài bị báo cáo")) as { id: string }[];
      expect(await report(CB, p.id, "spam", "quảng cáo")).toEqual([{ status: "open", reason: "spam" }]);
      expect(await user(CB, "select reason from post_reports")).toEqual([{ reason: "spam" }]);
      expect(await user(CA, "select reason from post_reports")).toHaveLength(0);
      expect(await user(CADMIN, "select reason from post_reports")).toHaveLength(0);
      await expect(anon("select * from post_reports")).rejects.toThrow(/permission denied/);
      await expect(anon("insert into post_reports (post_id, reporter_id, reason) values ($1, $2, 'spam')", [p.id, CB])).rejects.toThrow(/permission denied/);
    });

    it("mỗi người một bài một lần; người khác báo cáo cùng bài được", async () => {
      const [p] = (await post(CA, "Bài cho nhiều người báo cáo")) as { id: string }[];
      await report(CB, p.id);
      await expect(report(CB, p.id, "harass")).rejects.toThrow(/duplicate key/);
      await report(CADMIN, p.id, "other");
    });

    it("không báo cáo bài của chính mình; không mạo danh người báo cáo", async () => {
      const [p] = (await post(CA, "Bài của A")) as { id: string }[];
      await expect(report(CA, p.id)).rejects.toThrow(/report_own_post/);
      await expect(report(CB, p.id, "spam", null, CADMIN)).rejects.toThrow(/row-level security/);
    });

    it("bài đang ẩn hoặc không có thì không báo cáo được", async () => {
      const [p] = (await post(CA, "Bài sẽ bị ẩn")) as { id: string }[];
      await user(CADMIN, "select set_post_status($1, 'hidden')", [p.id]);
      await expect(report(CB, p.id)).rejects.toThrow(/report_post_unavailable/);
      await expect(report(CB, "00000000-0000-4000-8000-000000000998")).rejects.toThrow(/report_post_unavailable|foreign key/);
    });

    it("lý do phải thuộc danh sách, ghi chú tối đa 300 ký tự, người dùng không tự đặt trạng thái", async () => {
      const [p] = (await post(CA, "Bài thử ràng buộc")) as { id: string }[];
      await expect(report(CB, p.id, "khac-la")).rejects.toThrow(/check/);
      await expect(report(CB, p.id, "spam", "x".repeat(301))).rejects.toThrow(/check/);
      await expect(user(CB, "insert into post_reports (post_id, reporter_id, reason, status) values ($1, $2, 'spam', 'resolved')", [p.id, CB])).rejects.toThrow(/permission denied/);
      await report(CB, p.id, "spam", "x".repeat(300));
    });

    it("tối đa 10 báo cáo mỗi giờ mỗi người", async () => {
      const ids: string[] = [];
      for (let i = 0; i < 11; i++) ids.push(await seed(CA, `Bài số ${i} để báo cáo`));
      for (let i = 0; i < 10; i++) await report(CB, ids[i]);
      await expect(report(CB, ids[10])).rejects.toThrow(/report_rate_limit/);
      await report(CADMIN, ids[10]); // người khác vẫn báo cáo được
    });

    it("công tắc nội dung tắt vẫn báo cáo được", async () => {
      const [p] = (await post(CA, "Bài khi công tắc tắt")) as { id: string }[];
      await db.query("update site_settings set ugc_enabled = false");
      await report(CB, p.id);
    });

    it("quản trị thấy số báo cáo, lý do, ghi chú; không thấy người báo cáo; người thường và khách bị từ chối", async () => {
      const [p] = (await post(CA, "Bài bị nhiều báo cáo")) as { id: string }[];
      await report(CB, p.id, "spam", "quảng cáo bán hàng");
      await report(CADMIN, p.id, "spam");
      const rows = (await user(CADMIN, "select * from admin_reported_posts()")) as Record<string, unknown>[];
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({ id: p.id, body: "Bài bị nhiều báo cáo", report_count: 2, reasons: { spam: 2 }, notes: ["quảng cáo bán hàng"] });
      expect(Object.keys(rows[0]).some((k) => /reporter|email/.test(k))).toBe(false);
      expect(await user(CADMIN, "select admin_pending_reports() as n")).toEqual([{ n: 1 }]);
      for (const q of ["select * from admin_reported_posts()", "select admin_pending_reports()", "select resolve_post_reports($1, 'hide')"]) {
        await expect(user(CB, q, q.includes("$1") ? [p.id] : [])).rejects.toThrow(/admin_only/);
        await expect(anon(q, q.includes("$1") ? [p.id] : [])).rejects.toThrow(/permission denied/);
      }
    });

    it("quản trị ẩn bài: bài ẩn, báo cáo đã xử lý, hết khỏi danh sách chờ", async () => {
      const [p] = (await post(CA, "Bài sẽ bị ẩn qua báo cáo")) as { id: string }[];
      await report(CB, p.id);
      await user(CADMIN, "select resolve_post_reports($1, 'hide')", [p.id]);
      expect(await anon("select id from posts where id = $1", [p.id])).toHaveLength(0);
      expect(await user(CADMIN, "select * from admin_reported_posts()")).toHaveLength(0);
      expect(await db.query("select status from post_reports where post_id = $1", [p.id]).then((r) => r.rows)).toEqual([{ status: "resolved" }]);
      expect(await user(CADMIN, "select admin_pending_reports() as n")).toEqual([{ n: 0 }]);
    });

    it("quản trị bỏ qua: bài vẫn hiện, báo cáo đã bỏ qua; báo cáo mới của người khác tính lại từ đầu", async () => {
      const [p] = (await post(CA, "Bài được bỏ qua báo cáo")) as { id: string }[];
      await report(CB, p.id);
      await user(CADMIN, "select resolve_post_reports($1, 'dismiss')", [p.id]);
      expect(await anon("select id from posts where id = $1", [p.id])).toHaveLength(1);
      expect(await db.query("select status from post_reports where post_id = $1", [p.id]).then((r) => r.rows)).toEqual([{ status: "dismissed" }]);
      expect(await user(CADMIN, "select * from admin_reported_posts()")).toHaveLength(0);
      await expect(report(CB, p.id)).rejects.toThrow(/duplicate key/);
      await report(CADMIN, p.id);
      const rows = (await user(CADMIN, "select report_count from admin_reported_posts()")) as { report_count: number }[];
      expect(rows).toEqual([{ report_count: 1 }]);
    });

    it("hàm xử lý: hành động lạ và bài không có bị từ chối", async () => {
      const [p] = (await post(CA, "Bài thử hành động")) as { id: string }[];
      await expect(user(CADMIN, "select resolve_post_reports($1, 'xoa')", [p.id])).rejects.toThrow(/invalid_action/);
      await expect(user(CADMIN, "select resolve_post_reports('00000000-0000-4000-8000-000000000997', 'hide')")).rejects.toThrow(/post_not_found/);
      await expect(user(CADMIN, "select resolve_post_reports('00000000-0000-4000-8000-000000000997', 'dismiss')")).rejects.toThrow(/post_not_found/);
    });

    it("nút Ẩn bài thường cũng đóng báo cáo; xóa bài thì xóa báo cáo theo", async () => {
      const [p] = (await post(CA, "Bài ẩn bằng nút thường")) as { id: string }[];
      await report(CB, p.id);
      await user(CADMIN, "select set_post_status($1, 'hidden')", [p.id]);
      expect(await db.query("select status from post_reports where post_id = $1", [p.id]).then((r) => r.rows)).toEqual([{ status: "resolved" }]);
      const [q] = (await post(CA, "Bài sẽ bị xóa")) as { id: string }[];
      await report(CB, q.id);
      await user(CA, "delete from posts where id = $1", [q.id]);
      expect(await db.query("select 1 from post_reports where post_id = $1", [q.id]).then((r) => r.rows)).toHaveLength(0);
    });
  });
  describe("ảnh trong bài (T54 đợt 2)", () => {
    const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
    const path = (uid: string, n: number) => `${uid}/${uuid(n)}.webp`;
    const upload = (uid: string, name: string) => user(uid, "insert into storage.objects (bucket_id, name) values ('post-images', $1) returning name", [name]);
    const withImages = (uid: string, images: string[]) =>
      user(uid, "insert into posts (author_id, body, images) values ($1, 'Bài có ảnh', $2) returning id, images", [uid, images]);
    afterEach(async () => {
      await db.query("delete from storage.objects");
    });

    it("bucket tồn tại, công khai, tối đa 2 MB, chỉ WebP", async () => {
      expect((await db.query("select public, file_size_limit, allowed_mime_types from storage.buckets where id = 'post-images'")).rows).toEqual([
        { public: true, file_size_limit: 2097152, allowed_mime_types: ["image/webp"] },
      ]);
    });

    it("chỉ tải vào thư mục của mình, đúng dạng tên, và chỉ khi công tắc bật", async () => {
      expect(await upload(CA, path(CA, 1))).toHaveLength(1);
      await expect(upload(CA, path(CB, 2))).rejects.toThrow(/row-level security/);
      await expect(upload(CA, `${CA}/anh.png`)).rejects.toThrow(/row-level security/);
      await expect(upload(CA, `${CA}/thu-muc/${uuid(3)}.webp`)).rejects.toThrow(/row-level security/);
      await expect(anon("insert into storage.objects (bucket_id, name) values ('post-images', 'x/y.webp')")).rejects.toThrow(/permission denied/);
      await expect(user(CA, "insert into storage.objects (bucket_id, name) values ('bucket-khac', $1)", [path(CA, 4)])).rejects.toThrow(/row-level security/);
      await db.query("update site_settings set ugc_enabled = false");
      await expect(upload(CA, path(CA, 5))).rejects.toThrow(/row-level security/);
    });

    it("tối đa 30 file mỗi ngày mỗi người", async () => {
      for (let i = 0; i < 30; i++) await db.query("insert into storage.objects (bucket_id, name) values ('post-images', $1)", [path(CA, 100 + i)]);
      await expect(upload(CA, path(CA, 200))).rejects.toThrow(/row-level security/);
      expect(await upload(CB, path(CB, 201))).toHaveLength(1);
    });

    it("người khác không đọc hay xóa được file của mình", async () => {
      await upload(CA, path(CA, 6));
      expect(await user(CB, "select name from storage.objects")).toHaveLength(0);
      expect(await user(CB, "delete from storage.objects where name = $1 returning name", [path(CA, 6)])).toHaveLength(0);
      expect(await user(CA, "delete from storage.objects where name = $1 returning name", [path(CA, 6)])).toHaveLength(1);
    });

    it("đăng bài kèm 1 đến 3 ảnh của mình, file có thật", async () => {
      const paths = [path(CA, 10), path(CA, 11), path(CA, 12)];
      for (const x of paths) await upload(CA, x);
      const [row] = (await withImages(CA, paths)) as { images: string[] }[];
      expect(row.images).toEqual(paths);
      expect(await anon("select images from post_feed where author_id = $1", [CA])).toEqual([{ images: paths }]);
    });

    it("từ chối: 4 ảnh, ảnh của người khác, file không có thật, sai dạng, trùng", async () => {
      const four = [13, 14, 15, 16].map((n) => path(CA, n));
      for (const x of four) await upload(CA, x);
      await expect(withImages(CA, four)).rejects.toThrow(/posts_images_max/);
      await upload(CB, path(CB, 17));
      await expect(withImages(CA, [path(CB, 17)])).rejects.toThrow(/post_image_invalid/);
      await expect(withImages(CA, [path(CA, 18)])).rejects.toThrow(/post_image_invalid/);
      await upload(CA, path(CA, 19));
      await expect(withImages(CA, [path(CA, 19), path(CA, 19)])).rejects.toThrow(/post_image_invalid/);
      await db.query("insert into storage.objects (bucket_id, name) values ('post-images', $1)", [`${CA}/anh.png`]);
      await expect(withImages(CA, [`${CA}/anh.png`])).rejects.toThrow(/post_image_invalid/);
    });

    it("không sửa ảnh sau khi đăng", async () => {
      await upload(CA, path(CA, 20));
      const [p] = (await withImages(CA, [path(CA, 20)])) as { id: string }[];
      await expect(user(CA, "update posts set images = '{}' where id = $1", [p.id])).rejects.toThrow(/permission denied/);
    });

    it("bài không ảnh đăng như cũ; quản trị thấy ảnh ở bài bị báo cáo", async () => {
      expect(await user(CA, "insert into posts (author_id, body) values ($1, 'Bài chỉ có chữ') returning images", [CA])).toEqual([{ images: [] }]);
      await upload(CA, path(CA, 21));
      const [p] = (await withImages(CA, [path(CA, 21)])) as { id: string }[];
      await user(CB, "insert into post_reports (post_id, reporter_id, reason) values ($1, $2, 'spam')", [p.id, CB]);
      const rows = (await user(CADMIN, "select images from admin_reported_posts()")) as { images: string[] }[];
      expect(rows).toEqual([{ images: [path(CA, 21)] }]);
    });

    it("ảnh mồ côi: file cũ không bài nào dùng; chỉ service_role gọi được", async () => {
      await db.query("insert into storage.objects (bucket_id, name, created_at) values ('post-images', $1, now() - interval '2 days'), ('post-images', $2, now() - interval '2 days'), ('post-images', $3, now())", [path(CA, 30), path(CA, 31), path(CA, 32)]);
      await db.query("insert into posts (author_id, body, images) values ($1, 'Dùng ảnh 31', $2)", [CA, [path(CA, 31)]]);
      expect(await as("service_role", null, "select name from orphan_post_images()")).toEqual([{ name: path(CA, 30) }]);
      await expect(user(CA, "select * from orphan_post_images()")).rejects.toThrow(/permission denied/);
      await expect(anon("select * from orphan_post_images()")).rejects.toThrow(/permission denied/);
    });
  });
});
