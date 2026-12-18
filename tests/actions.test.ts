import { beforeEach, describe, expect, it, vi } from "vitest";
import { deleteMyReview, deleteMyReviewForm, submitReview, toggleLike } from "@/app/actions";

// Database giả: chỉ đủ cho đường đi của submitReview. Quyền thật do database.test.ts kiểm tra.
const fake = vi.hoisted(() => ({
  updated: [] as { slug: string; status: string }[],
  redirect: vi.fn(),
  nameError: null as { code: string; message: string } | null,
  insertError: null as { code: string; message: string } | null,
  names: [] as string[],
  reviewWrites: 0,
  user: { id: "a1111111-1111-4111-8111-111111111111" } as { id: string } | null,
  likeError: null as { code: string; message: string } | null,
  deleted: [] as { slug: string }[],
  deleteError: null as { code: string; message: string } | null,
  revalidate: vi.fn(),
  deleteFilters: [] as unknown[][],
}));

vi.mock("next/cache", () => ({ revalidatePath: fake.revalidate }));
vi.mock("next/navigation", () => ({ redirect: fake.redirect }));
vi.mock("@/lib/env", () => ({ hasSupabase: true }));
vi.mock("@/lib/post-images-server", () => ({ removeImageFiles: async () => {}, clearPostImages: async () => {} }));
vi.mock("@/lib/supabase/server", () => {
  const update = { eq: () => update, select: async () => ({ data: fake.updated, error: null }) };
  const del = { eq: (...args: unknown[]) => (fake.deleteFilters.push(args), del), select: async () => ({ data: fake.deleted, error: fake.deleteError }) };
  return {
    sessionClient: () => ({
      auth: { getUser: async () => ({ data: { user: fake.user } }) },
      rpc: async () => ({ data: true, error: null }),
      from: (table: string) =>
        table === "review_likes"
          ? {
              insert: async () => ({ error: fake.likeError }),
              delete: () => ({ match: async () => ({ error: null }) }),
            }
          : table === "profiles"
          ? {
              update: (values: { display_name: string }) => ({
                eq: async () => {
                  fake.names.push(values.display_name);
                  return { error: fake.nameError };
                },
              }),
            }
          : {
              update: () => (fake.reviewWrites++, update),
              delete: () => del,
              insert: () => ({
                select: () => ({
                  single: async () => ({ data: fake.insertError ? null : { slug: "bai-moi" }, error: fake.insertError }),
                }),
              }),
            },
    }),
  };
});

function form() {
  const data = new FormData();
  data.set("film_id", "b2222222-2222-4222-8222-222222222222");
  data.set("film_slug", "phim-a");
  data.set("score", "8");
  data.set("title", "Phim xem được");
  data.set("content", "Nội dung review đủ dài để vượt qua giới hạn tối thiểu năm mươi ký tự.");
  return data;
}

describe("submitReview", () => {
  beforeEach(() => {
    fake.redirect.mockClear();
    Object.assign(fake, { updated: [], nameError: null, insertError: null, names: [], reviewWrites: 0 });
  });

  const named = (value: string) => {
    const data = form();
    data.set("display_name", value);
    return data;
  };

  it("form có ô tên: lưu tên đã chuẩn hóa rồi mới lưu bài", async () => {
    await submitReview({}, named("  Minh   Anh "));
    expect(fake.names).toEqual(["Minh Anh"]);
    expect(fake.redirect).toHaveBeenCalledWith("/review/bai-moi");
  });

  it("form không có ô tên: không đụng hồ sơ", async () => {
    await submitReview({}, form());
    expect(fake.names).toEqual([]);
  });

  it("tên sai dạng: báo lỗi, không ghi gì", async () => {
    expect(await submitReview({}, named("minh_anh"))).toEqual({ error: expect.stringMatching(/chữ cái, số/) });
    expect([fake.names.length, fake.reviewWrites]).toEqual([0, 0]);
  });

  it("tên đã có người dùng: báo lỗi, bài chưa được lưu", async () => {
    fake.nameError = { code: "23505", message: 'duplicate key value violates unique constraint "profiles_display_name_key"' };
    expect(await submitReview({}, named("Minh Anh"))).toEqual({ error: "Tên này đã có người dùng." });
    expect(fake.reviewWrites).toBe(0);
    expect(fake.redirect).not.toHaveBeenCalled();
  });

  it("database đòi tên khi form không có ô tên: nhắc nhập tên", async () => {
    fake.insertError = { code: "23514", message: "review_needs_display_name" };
    expect(await submitReview({}, form())).toEqual({ error: expect.stringMatching(/tải lại trang/) });
  });

  it("bài đang ẩn: báo đã lưu và ở lại trang, vì trang bài viết sẽ 404", async () => {
    fake.updated = [{ slug: "bai-an", status: "hidden" }];
    expect(await submitReview({}, form())).toEqual({ ok: true, hidden: true });
    expect(fake.redirect).not.toHaveBeenCalled();
  });

  it("sửa bài đang hiển thị: chuyển đến trang bài", async () => {
    fake.updated = [{ slug: "bai-cu", status: "published" }];
    await submitReview({}, form());
    expect(fake.redirect).toHaveBeenCalledWith("/review/bai-cu");
  });

  it("đăng bài mới: chuyển đến trang bài", async () => {
    fake.updated = [];
    await submitReview({}, form());
    expect(fake.redirect).toHaveBeenCalledWith("/review/bai-moi");
  });
});

const REVIEW = "c3333333-3333-4333-8333-333333333333";
const FILM = "b2222222-2222-4222-8222-222222222222";

function resetShared() {
  Object.assign(fake, { user: { id: "a1111111-1111-4111-8111-111111111111" }, likeError: null, deleted: [], deleteError: null });
  fake.revalidate.mockClear();
  fake.redirect.mockClear();
  fake.deleteFilters = [];
}

describe("toggleLike", () => {
  beforeEach(resetShared);

  it("bấm Hữu ích: xong và làm mới trang bài", async () => {
    expect(await toggleLike(REVIEW, "bai-a", true)).toEqual({ ok: true });
    expect(fake.revalidate).toHaveBeenCalledWith("/review/bai-a");
  });

  it("tác giả bấm cho bài của mình: database từ chối, báo rõ", async () => {
    fake.likeError = { code: "23514", message: "self_like" };
    expect(await toggleLike(REVIEW, "bai-a", true)).toEqual({ error: "Bạn không thể bấm Hữu ích cho bài của mình." });
    expect(fake.revalidate).not.toHaveBeenCalled();
  });

  it("đã bấm từ trước (trùng): coi như xong", async () => {
    fake.likeError = { code: "23505", message: "duplicate key" };
    expect(await toggleLike(REVIEW, "bai-a", true)).toEqual({ ok: true });
  });

  it("lỗi khác: báo lỗi chung", async () => {
    fake.likeError = { code: "XX000", message: "boom" };
    expect(await toggleLike(REVIEW, "bai-a", true)).toEqual({ error: "Không lưu được, vui lòng thử lại." });
  });

  it("chưa đăng nhập: nhắc đăng nhập", async () => {
    fake.user = null;
    expect(await toggleLike(REVIEW, "bai-a", true)).toEqual({ error: "Bạn cần đăng nhập." });
  });
});

describe("deleteMyReview", () => {
  beforeEach(resetShared);

  it("chưa đăng nhập: nhắc đăng nhập", async () => {
    fake.user = null;
    expect(await deleteMyReview(FILM, "phim-a")).toEqual({ error: "Bạn cần đăng nhập." });
  });

  it("mã phim sai: báo không tìm thấy, không gọi database", async () => {
    expect(await deleteMyReview("khong-phai-uuid", "phim-a")).toEqual({ error: "Không tìm thấy phim." });
    expect(fake.revalidate).not.toHaveBeenCalled();
  });

  it("không xóa được dòng nào (bài đang ẩn hoặc không còn): báo rõ", async () => {
    fake.deleted = [];
    expect(await deleteMyReview(FILM, "phim-a")).toEqual({
      error: "Không xóa được: bài đang bị ẩn hoặc không còn. Hãy liên hệ quản trị.",
    });
    expect(fake.revalidate).not.toHaveBeenCalled();
  });

  it("xóa được: làm mới mọi trang có điểm và bài", async () => {
    fake.deleted = [{ slug: "bai-da-xoa" }];
    expect(await deleteMyReview(FILM, "phim-a")).toEqual({ ok: true });
    const paths = fake.revalidate.mock.calls.map(([p]) => p);
    expect(paths).toEqual(expect.arrayContaining(["/", "/review", "/phim/phim-a", "/phim/phim-a/review", "/review/bai-da-xoa"]));
  });

  it("điểm đơn lẻ chưa có đường dẫn bài: vẫn làm mới trang phim", async () => {
    fake.deleted = [{ slug: null as unknown as string }];
    expect(await deleteMyReview(FILM, "phim-a")).toEqual({ ok: true });
    expect(fake.revalidate.mock.calls.map(([p]) => p)).not.toContain("/review/null");
  });

  it("lỗi database: báo lỗi chung", async () => {
    fake.deleteError = { code: "XX000", message: "boom" };
    expect(await deleteMyReview(FILM, "phim-a")).toEqual({ error: "Không lưu được, vui lòng thử lại." });
  });

  it("xóa cả bài: không lọc theo nội dung", async () => {
    fake.deleted = [{ slug: "bai-da-xoa" }];
    await deleteMyReview(FILM, "phim-a");
    expect(fake.deleteFilters.map(([column]) => column)).not.toContain("has_content");
  });

  it("chỉ xóa điểm: chỉ xóa dòng chưa có bài, tránh xóa nhầm bài vừa viết", async () => {
    fake.deleted = [{ slug: null as unknown as string }];
    expect(await deleteMyReview(FILM, "phim-a", true)).toEqual({ ok: true });
    expect(fake.deleteFilters).toContainEqual(["has_content", false]);
  });

  it("chỉ xóa điểm nhưng lượt chấm đã kèm bài: không xóa, báo rõ", async () => {
    fake.deleted = [];
    expect(await deleteMyReview(FILM, "phim-a", true)).toEqual({
      error: "Không xóa được điểm: lượt chấm này đã kèm bài viết hoặc không còn. Hãy tải lại trang.",
    });
    expect(fake.revalidate).not.toHaveBeenCalled();
  });
});

describe("deleteMyReviewForm", () => {
  beforeEach(resetShared);
  const data = (filmId = FILM) => {
    const f = new FormData();
    f.set("film_id", filmId);
    f.set("film_slug", "phim-a");
    return f;
  };

  it("xóa xong thì chuyển về trang phim", async () => {
    fake.deleted = [{ slug: "bai-da-xoa" }];
    await deleteMyReviewForm({}, data());
    expect(fake.redirect).toHaveBeenCalledWith("/phim/phim-a");
  });

  it("lỗi thì ở lại và trả lỗi", async () => {
    fake.deleted = [];
    expect(await deleteMyReviewForm({}, data())).toEqual({ error: expect.stringMatching(/Không xóa được/) });
    expect(fake.redirect).not.toHaveBeenCalled();
  });
});
