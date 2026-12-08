"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ActionState } from "@/app/actions";
import { hasSupabase } from "@/lib/env";
import { isBulkAction, parseNewsForm, parseQuickEdit, safeBack } from "@/lib/news";
import { sessionClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/text";

// Mọi lệnh chạy theo phiên người đăng nhập: RLS và hàm database từ chối nếu không phải admin (migration 0012).
const NOT_READY: ActionState = { error: "Chưa nối Supabase nên chưa lưu được." };
const text = (form: FormData, key: string) => String(form.get(key) ?? "").trim();

/** Tin tức hiện ở danh sách, trang bài, trang chủ và sitemap. */
function refreshNews() {
  revalidatePath("/tin-tuc");
  revalidatePath("/tin-tuc/[slug]", "page");
  revalidatePath("/");
  revalidatePath("/sitemap.xml");
  revalidatePath("/admin", "layout");
}

function newsError(error: { code?: string; message: string }): ActionState {
  const message = error.message ?? "";
  if (error.code === "23505") return { error: "Đường dẫn này đã có bài khác dùng. Hãy đổi đường dẫn." };
  if (error.code === "42501" || message.includes("row-level security") || message.includes("admin_only")) {
    return { error: "Bạn không có quyền quản lý tin tức." };
  }
  if (message.includes("news_published_needs_body")) return { error: "Bài cần nội dung ít nhất 20 ký tự mới đăng được." };
  if (error.code === "23514") return { error: "Dữ liệu chưa hợp lệ, hãy kiểm tra lại các trường." };
  return { error: "Không lưu được, vui lòng thử lại." };
}

/** Thêm tham số vào địa chỉ quay lại, bỏ các thông báo cũ. */
function withNotice(back: string, params: Record<string, string>): string {
  const url = new URL(back, "http://local");
  for (const key of ["da-xu-ly", "hanh-dong", "loi", "luu"]) url.searchParams.delete(key);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  return `${url.pathname}${url.search}`;
}

/** Lưu bài (thêm mới khi không có id). Lưu xong chuyển tới trang sửa kèm thông báo. */
export async function saveNews(_prev: ActionState, form: FormData): Promise<ActionState> {
  if (!hasSupabase) return NOT_READY;
  const parsed = parseNewsForm(form);
  if ("error" in parsed) return { error: parsed.error };
  const id = text(form, "id");
  if (id && !isUuid(id)) return { error: "Không tìm thấy bài." };
  const db = await sessionClient();
  const values = { ...parsed.values };

  // "Đăng ngay" cho bài đang hẹn giờ ở tương lai: đưa ngày đăng về bây giờ (bài chưa từng đăng thì database tự ghi).
  if (id && values.status === "published" && !values.published_at) {
    const current = await db.from("news").select("published_at").eq("id", id).maybeSingle();
    const at = current.data?.published_at as string | null | undefined;
    if (at && Date.parse(at) > Date.now()) values.published_at = new Date().toISOString();
  }

  const res = id
    ? await db.from("news").update(values).eq("id", id).select("id").maybeSingle()
    : await db.from("news").insert(values).select("id").single();
  if (res.error) {
    console.error("saveNews", res.error.message);
    return newsError(res.error);
  }
  // Sửa mà không có quyền thì database trả 0 dòng thay vì báo lỗi.
  if (!res.data) return { error: "Không lưu được: bài không còn hoặc bạn không có quyền." };
  refreshNews();
  redirect(`/admin/tin-tuc/${res.data.id}?luu=${values.status}`);
}

/** "Sửa nhanh" ngay trong danh sách. */
export async function quickEditNews(_prev: ActionState, form: FormData): Promise<ActionState> {
  if (!hasSupabase) return NOT_READY;
  const id = text(form, "id");
  if (!isUuid(id)) return { error: "Không tìm thấy bài." };
  const parsed = parseQuickEdit(form);
  if ("error" in parsed) return { error: parsed.error };
  const db = await sessionClient();
  const values = { ...parsed.values };
  if (values.status === "published" && !values.published_at) {
    const current = await db.from("news").select("published_at").eq("id", id).maybeSingle();
    const at = current.data?.published_at as string | null | undefined;
    if (at && Date.parse(at) > Date.now()) values.published_at = new Date().toISOString();
  }
  const { data, error } = await db.from("news").update(values).eq("id", id).select("id");
  if (error) {
    console.error("quickEditNews", error.message);
    return newsError(error);
  }
  if (!data?.length) return { error: "Không lưu được: bài không còn hoặc bạn không có quyền." };
  refreshNews();
  return { ok: true };
}

/** Thao tác hàng loạt và thao tác dưới tiêu đề (row_action dạng "trash:<id>"); dùng được khi chưa chạy JavaScript. */
export async function bulkNews(form: FormData): Promise<void> {
  const back = safeBack(form.get("back"));
  if (!hasSupabase) redirect(withNotice(back, { loi: "that-bai" }));
  const row = text(form, "row_action");
  let action: string;
  let ids: string[];
  if (row) {
    const [a, id] = row.split(":");
    action = a;
    ids = [id];
  } else {
    action = text(form, "bulk_action");
    ids = form.getAll("ids").map(String);
  }
  if (!isBulkAction(action)) redirect(withNotice(back, { loi: "hanh-dong" }));
  ids = ids.filter(isUuid);
  if (ids.length === 0) redirect(withNotice(back, { loi: "chua-chon" }));
  const { data, error } = await (await sessionClient()).rpc("admin_news_bulk", { ids, action });
  if (error) {
    console.error("bulkNews", error.message);
    redirect(withNotice(back, { loi: "that-bai" }));
  }
  refreshNews();
  redirect(withNotice(back, { "da-xu-ly": String(data ?? 0), "hanh-dong": action }));
}

/** Dọn Thùng rác: xóa vĩnh viễn mọi bài trong thùng rác. */
export async function emptyNewsTrash(): Promise<void> {
  if (!hasSupabase) redirect(withNotice("/admin/tin-tuc?trang-thai=trashed", { loi: "that-bai" }));
  const { data, error } = await (await sessionClient()).rpc("admin_news_empty_trash");
  if (error) {
    console.error("emptyNewsTrash", error.message);
    redirect(withNotice("/admin/tin-tuc?trang-thai=trashed", { loi: "that-bai" }));
  }
  refreshNews();
  redirect(withNotice("/admin/tin-tuc?trang-thai=trashed", { "da-xu-ly": String(data ?? 0), "hanh-dong": "delete" }));
}

/** Nội dung của một bản trong lịch sử sửa, để nạp vào khung soạn (chưa lưu cho tới khi bấm Cập nhật). */
export async function loadRevision(revisionId: string): Promise<{ title: string; excerpt: string; body: string } | { error: string }> {
  if (!hasSupabase) return { error: NOT_READY.error as string };
  if (!isUuid(revisionId)) return { error: "Không tìm thấy bản sửa." };
  const { data, error } = await (await sessionClient()).from("news_revisions").select("title,excerpt,body").eq("id", revisionId).maybeSingle();
  if (error || !data) return { error: "Không tìm thấy bản sửa hoặc bạn không có quyền." };
  return { title: data.title as string, excerpt: data.excerpt as string, body: data.body as string };
}
