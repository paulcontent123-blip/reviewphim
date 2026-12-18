"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isReportReason, POST_MAX, POST_MIN, POST_OFF_MESSAGE, postErrorMessage, REPORT_NOTE_MAX, reportErrorMessage } from "@/lib/community";
import { canPostContent, CONTENT_OFF_MESSAGE, SELF_LIKE_MESSAGE } from "@/lib/content";
import { nameFormatError, nameSaveError, normalizeName } from "@/lib/display-name";
import { hasSupabase } from "@/lib/env";
import { imagesEnabled } from "@/lib/features";
import { cleanImagePaths, isOwnImagePath, POST_IMAGE_ERRORS, POST_IMAGE_MAX } from "@/lib/post-images";
import { removeImageFiles } from "@/lib/post-images-server";
import { sessionClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/text";
import type { WatchlistState } from "@/lib/types";
import { isWatchlistState } from "@/lib/watchlist";

export interface ActionState {
  error?: string;
  ok?: boolean;
  /** Đã lưu nhưng bài đang bị ẩn. */
  hidden?: boolean;
}

const NOT_READY: ActionState = { error: "Chưa nối Supabase nên chưa lưu được." };
const SIGN_IN: ActionState = { error: "Bạn cần đăng nhập." };
const FAILED: ActionState = { error: "Không lưu được, vui lòng thử lại." };
const CONTENT_OFF: ActionState = { error: CONTENT_OFF_MESSAGE };
const NEEDS_NAME: ActionState = { error: "Bạn cần đặt tên hiển thị trước. Hãy tải lại trang." };
const NOT_DELETED: ActionState = { error: "Không xóa được: bài đang bị ẩn hoặc không còn. Hãy liên hệ quản trị." };
const SCORE_NOT_DELETED: ActionState = {
  error: "Không xóa được điểm: lượt chấm này đã kèm bài viết hoặc không còn. Hãy tải lại trang.",
};

const validScore = (n: number) => Number.isInteger(n) && n >= 1 && n <= 10;
const validSlug = (s: string) => /^[a-z0-9-]+$/.test(s);

type ReviewValues = { score: number; title?: string; content?: string; spoiler?: boolean; tags?: string[] };

const saveError = (message: string) => (message.includes("review_needs_display_name") ? NEEDS_NAME : FAILED);

/** Đặt tên hiển thị lần đầu. Trùng, tên cấm, đổi tên đều do database từ chối. */
async function saveDisplayName(raw: string): Promise<ActionState> {
  const name = normalizeName(raw);
  const invalid = nameFormatError(name);
  if (invalid) return { error: invalid };
  const db = await sessionClient();
  const { data } = await db.auth.getUser();
  if (!data.user) return SIGN_IN;
  const { error } = await db.from("profiles").update({ display_name: name }).eq("id", data.user.id);
  if (error) {
    console.error("saveDisplayName", error.message);
    return { error: nameSaveError(error) };
  }
  // Bài cũ của người này đổi tên tác giả, làm mới các trang có hiện tên.
  revalidatePath("/");
  revalidatePath("/review");
  for (const route of ["/review/[slug]", "/phim/[slug]", "/phim/[slug]/review"]) revalidatePath(route, "page");
  return { ok: true };
}

/** Mỗi người một dòng mỗi phim: có rồi thì sửa, chưa có thì thêm. RLS kiểm tra quyền. */
async function saveReview(
  filmId: string,
  values: ReviewValues,
): Promise<{ state: ActionState; slug: string | null; hidden?: boolean }> {
  const db = await sessionClient();
  const { data } = await db.auth.getUser();
  if (!data.user) return { state: SIGN_IN, slug: null };
  if (!(await canPostContent(db))) return { state: CONTENT_OFF, slug: null };

  const updated = await db.from("reviews").update(values).eq("film_id", filmId).eq("author_id", data.user.id).select("slug,status");
  if (updated.error) {
    console.error("saveReview update", updated.error.message);
    return { state: saveError(updated.error.message), slug: null };
  }
  if (updated.data.length) {
    const [row] = updated.data;
    return { state: { ok: true }, slug: row.slug, hidden: row.status === "hidden" };
  }

  const inserted = await db
    .from("reviews")
    .insert({ film_id: filmId, author_id: data.user.id, ...values })
    .select("slug")
    .single();
  if (inserted.error) {
    console.error("saveReview insert", inserted.error.message);
    return { state: saveError(inserted.error.message), slug: null };
  }
  return { state: { ok: true }, slug: inserted.data.slug };
}

function refresh(filmSlug: string) {
  if (!validSlug(filmSlug)) return;
  revalidatePath("/");
  revalidatePath(`/phim/${filmSlug}`);
  revalidatePath(`/phim/${filmSlug}/review`);
}

export async function rateFilm(filmId: string, filmSlug: string, score: number): Promise<ActionState> {
  if (!hasSupabase) return NOT_READY;
  if (!isUuid(filmId) || !validScore(score)) return { error: "Điểm không hợp lệ." };
  const { state, slug } = await saveReview(filmId, { score });
  if (state.ok) {
    refresh(filmSlug);
    if (slug) revalidatePath(`/review/${slug}`);
  }
  return state;
}

export async function submitReview(_prev: ActionState, form: FormData): Promise<ActionState> {
  if (!hasSupabase) return NOT_READY;
  const text = (k: string) => String(form.get(k) ?? "").trim();
  const filmId = text("film_id");
  const score = Number(text("score"));
  const title = text("title");
  const content = text("content");
  const tags = text("tags")
    .split(",")
    .map((t) => t.trim().replace(/^#/, ""))
    .filter(Boolean);

  if (!isUuid(filmId)) return { error: "Không tìm thấy phim." };
  if (!validScore(score)) return { error: "Hãy chọn điểm từ 1 đến 10." };
  if (title.length < 5 || title.length > 150) return { error: "Tiêu đề dài từ 5 đến 150 ký tự." };
  if (content.length < 50 || content.length > 20000) return { error: "Nội dung dài từ 50 đến 20.000 ký tự." };
  if (tags.length > 5 || tags.some((t) => t.length > 30)) return { error: "Tối đa 5 tag, mỗi tag không quá 30 ký tự." };

  // Ô tên chỉ có khi tài khoản chưa đặt tên. Lưu tên trước, vì database đòi có tên mới nhận bài.
  if (form.has("display_name")) {
    const named = await saveDisplayName(text("display_name"));
    if (!named.ok) return named;
  }

  const { state, slug, hidden } = await saveReview(filmId, { score, title, content, spoiler: form.get("spoiler") === "on", tags });
  if (!state.ok) return state;
  if (!slug) return FAILED;
  refresh(text("film_slug"));
  revalidatePath(`/review/${slug}`);
  // Trang bài viết chỉ lấy bài công khai, chuyển đến đó khi bài đang ẩn sẽ gặp 404.
  if (hidden) return { ok: true, hidden: true };
  redirect(`/review/${slug}`);
}

/**
 * Tác giả tự xóa bài và điểm của mình (Q10). Điểm và bài là cùng một dòng nên xóa dòng là xóa cả hai.
 * Database chỉ cho xóa bài đang hiển thị (T02): bài bị ẩn trả 0 dòng. Không kiểm tra công tắc nội dung:
 * xóa dữ liệu của chính mình vẫn được khi tắt, giống việc bỏ "Hữu ích".
 * scoreOnly: nút "Xóa điểm" ở khung chấm điểm chỉ được xóa dòng chưa có bài. Trình duyệt có thể đang giữ dữ liệu cũ
 * (bài vừa viết ở tab khác), nên server tự kiểm tra thay vì tin vào nút.
 */
export async function deleteMyReview(filmId: string, filmSlug: string, scoreOnly = false): Promise<ActionState> {
  if (!hasSupabase) return NOT_READY;
  if (!isUuid(filmId)) return { error: "Không tìm thấy phim." };
  const db = await sessionClient();
  const { data: auth } = await db.auth.getUser();
  if (!auth.user) return SIGN_IN;
  const mine = db.from("reviews").delete().eq("film_id", filmId).eq("author_id", auth.user.id);
  const { data, error } = await (scoreOnly ? mine.eq("has_content", false) : mine).select("slug");
  if (error) {
    console.error("deleteMyReview", error.message);
    return FAILED;
  }
  if (!data?.length) return scoreOnly ? SCORE_NOT_DELETED : NOT_DELETED;
  // Điểm và số đánh giá của phim do trigger tính lại; làm mới mọi trang đang hiện chúng.
  refresh(filmSlug);
  revalidatePath("/review");
  for (const row of data) if (row.slug) revalidatePath(`/review/${row.slug}`);
  return { ok: true };
}

/** Bản cho form xóa bài: xóa xong thì về trang phim. */
export async function deleteMyReviewForm(_prev: ActionState, form: FormData): Promise<ActionState> {
  const filmSlug = String(form.get("film_slug") ?? "");
  const state = await deleteMyReview(String(form.get("film_id") ?? ""), filmSlug);
  if (!state.ok) return state;
  redirect(validSlug(filmSlug) ? `/phim/${filmSlug}` : "/");
}

export async function toggleLike(reviewId: string, reviewSlug: string, like: boolean): Promise<ActionState> {
  if (!hasSupabase) return NOT_READY;
  if (!isUuid(reviewId)) return FAILED;
  const db = await sessionClient();
  const { data } = await db.auth.getUser();
  if (!data.user) return SIGN_IN;
  // Bỏ "Hữu ích" vẫn được khi công tắc tắt.
  if (like && !(await canPostContent(db))) return CONTENT_OFF;
  const row = { user_id: data.user.id, review_id: reviewId };
  const { error } = like ? await db.from("review_likes").insert(row) : await db.from("review_likes").delete().match(row);
  // 23505: đã like từ trước, coi như xong.
  if (error && error.code !== "23505") {
    // Tác giả không tự bấm cho bài của mình (T14); database báo self_like.
    if (error.message.includes("self_like")) return { error: SELF_LIKE_MESSAGE };
    console.error("toggleLike", error.message);
    return FAILED;
  }
  if (validSlug(reviewSlug)) revalidatePath(`/review/${reviewSlug}`);
  return { ok: true };
}

/** Đặt trạng thái Watchlist của người đăng nhập cho một phim; state null là bỏ khỏi Watchlist. */
export async function setWatchlist(filmId: string, state: WatchlistState | null): Promise<ActionState> {
  if (!hasSupabase) return NOT_READY;
  if (!isUuid(filmId) || (state !== null && !isWatchlistState(state))) return FAILED;
  const db = await sessionClient();
  const { data } = await db.auth.getUser();
  if (!data.user) return SIGN_IN;
  const uid = data.user.id;
  if (state === null) {
    const { error } = await db.from("watchlist").delete().match({ user_id: uid, film_id: filmId });
    if (error) {
      console.error("setWatchlist.delete", error.message);
      return FAILED;
    }
  } else {
    // Sửa trước (chỉ cột state được phép sửa), chưa có dòng thì thêm.
    const upd = await db.from("watchlist").update({ state }).match({ user_id: uid, film_id: filmId }).select("film_id");
    if (upd.error) {
      console.error("setWatchlist.update", upd.error.message);
      return FAILED;
    }
    if (!upd.data?.length) {
      const { error } = await db.from("watchlist").insert({ user_id: uid, film_id: filmId, state });
      // 23505: hai lần bấm gần nhau, dòng đã được thêm.
      if (error && error.code !== "23505") {
        console.error("setWatchlist.insert", error.message);
        return FAILED;
      }
    }
  }
  revalidatePath("/watchlist");
  return { ok: true };
}

/** Đặt tên hiển thị từ trang cá nhân; dùng đúng luật của saveDisplayName (định dạng, trùng, tên cấm, chỉ một lần). */
export async function setDisplayNameForm(_prev: ActionState, form: FormData): Promise<ActionState> {
  if (!hasSupabase) return NOT_READY;
  const res = await saveDisplayName(String(form.get("display_name") ?? ""));
  if (res.ok) revalidatePath("/ca-nhan");
  return res;
}

const POST_NOT_SAVED: ActionState = { error: "Không sửa được: bài đang bị ẩn hoặc không còn. Hãy tải lại trang." };
const POST_NOT_DELETED: ActionState = { error: "Không xóa được bài này. Hãy tải lại trang." };

/** Đăng bài ở trang Cộng đồng. Hashtag, giới hạn đăng và cấm liên kết do database ép; ở đây chỉ báo lỗi dễ hiểu. */
export async function createPost(_prev: ActionState, form: FormData): Promise<ActionState> {
  if (!hasSupabase) return NOT_READY;
  const body = String(form.get("body") ?? "").trim();
  const filmId = String(form.get("film_id") ?? "");
  if (body.length < POST_MIN || body.length > POST_MAX) return { error: `Bài đăng dài từ ${POST_MIN} đến ${POST_MAX} ký tự.` };
  if (filmId && !isUuid(filmId)) return { error: "Không tìm thấy phim." };
  const db = await sessionClient();
  const { data } = await db.auth.getUser();
  if (!data.user) return SIGN_IN;
  if (!(await canPostContent(db))) return { error: POST_OFF_MESSAGE };
  // Ảnh (T54 đợt 2): đã tải lên Storage từ trình duyệt; database kiểm tra lại chủ ảnh, dạng tên và file có thật.
  const images = cleanImagePaths(form.getAll("images"));
  if (images.length && !imagesEnabled()) return { error: "Tính năng đăng ảnh chưa bật." };
  if (images.length > POST_IMAGE_MAX) return { error: POST_IMAGE_ERRORS.count };
  if (images.some((p) => !isOwnImagePath(p, data.user.id))) return { error: postErrorMessage("post_image_invalid") };
  const { error } = await db.from("posts").insert({ author_id: data.user.id, body, film_id: filmId || null, spoiler: form.get("spoiler") === "on", ...(images.length ? { images } : {}) });
  if (error) {
    console.error("createPost", error.message);
    return { error: postErrorMessage(error.message) };
  }
  revalidatePath("/cong-dong");
  revalidatePath("/ca-nhan");
  return { ok: true };
}

/** Sửa nội dung và Spoiler của bài mình. Database chỉ cho sửa bài đang hiển thị và áp lại luật đăng bài (cấm liên kết, độ dài, công tắc). */
export async function updateMyPost(postId: string, body: string, spoiler: boolean): Promise<ActionState> {
  if (!hasSupabase) return NOT_READY;
  if (!isUuid(postId)) return POST_NOT_SAVED;
  const text = String(body ?? "").trim();
  if (text.length < POST_MIN || text.length > POST_MAX) return { error: `Bài đăng dài từ ${POST_MIN} đến ${POST_MAX} ký tự.` };
  const db = await sessionClient();
  const { data: auth } = await db.auth.getUser();
  if (!auth.user) return SIGN_IN;
  if (!(await canPostContent(db))) return { error: POST_OFF_MESSAGE };
  const { data, error } = await db.from("posts").update({ body: text, spoiler: Boolean(spoiler) }).eq("id", postId).eq("author_id", auth.user.id).select("id");
  if (error) {
    console.error("updateMyPost", error.message);
    return { error: postErrorMessage(error.message) };
  }
  // 0 dòng: bài đang bị ẩn hoặc không còn.
  if (!data?.length) return POST_NOT_SAVED;
  revalidatePath("/cong-dong");
  revalidatePath("/ca-nhan");
  return { ok: true };
}

/** Báo cáo bài của người khác (không phụ thuộc công tắc nội dung). Một người một bài một lần, tối đa 10 báo cáo mỗi giờ: do database ép. */
export async function reportPost(postId: string, reason: string, note: string): Promise<ActionState> {
  if (!hasSupabase) return NOT_READY;
  if (!isUuid(postId)) return { error: "Không tìm thấy bài." };
  if (!isReportReason(reason)) return { error: "Hãy chọn lý do báo cáo." };
  const text = String(note ?? "").trim();
  if (text.length > REPORT_NOTE_MAX) return { error: `Ghi chú tối đa ${REPORT_NOTE_MAX} ký tự.` };
  const db = await sessionClient();
  const { data } = await db.auth.getUser();
  if (!data.user) return SIGN_IN;
  const { error } = await db.from("post_reports").insert({ post_id: postId, reporter_id: data.user.id, reason, note: text || null });
  if (error) {
    // Đã báo cáo từ trước: coi như xong.
    if (error.code === "23505") return { ok: true };
    console.error("reportPost", error.code, error.message);
    return { error: reportErrorMessage(error) };
  }
  return { ok: true };
}

/** Xóa bài của mình, kể cả khi công tắc nội dung tắt. */
export async function deleteMyPost(postId: string): Promise<ActionState> {
  if (!hasSupabase) return NOT_READY;
  if (!isUuid(postId)) return POST_NOT_DELETED;
  const db = await sessionClient();
  const { data: auth } = await db.auth.getUser();
  if (!auth.user) return SIGN_IN;
  // Lấy đường dẫn ảnh trước khi xóa bài, để xóa luôn file trong Storage (T54 đợt 2).
  const withImages = imagesEnabled() ? (await db.from("posts").select("images").eq("id", postId).eq("author_id", auth.user.id).maybeSingle()).data : null;
  const { data, error } = await db.from("posts").delete().eq("id", postId).eq("author_id", auth.user.id).select("id");
  if (error) {
    console.error("deleteMyPost", error.message);
    return FAILED;
  }
  if (!data?.length) return POST_NOT_DELETED;
  await removeImageFiles((withImages?.images as string[] | undefined) ?? []);
  revalidatePath("/cong-dong");
  revalidatePath("/ca-nhan");
  return { ok: true };
}

/** Thích hoặc bỏ thích bài. Bỏ thích vẫn được khi công tắc tắt. */
export async function togglePostLike(postId: string, like: boolean): Promise<ActionState> {
  if (!hasSupabase) return NOT_READY;
  if (!isUuid(postId)) return FAILED;
  const db = await sessionClient();
  const { data } = await db.auth.getUser();
  if (!data.user) return SIGN_IN;
  if (like && !(await canPostContent(db))) return { error: POST_OFF_MESSAGE };
  const row = { user_id: data.user.id, post_id: postId };
  const { error } = like ? await db.from("post_likes").insert(row) : await db.from("post_likes").delete().match(row);
  if (error && error.code !== "23505") {
    console.error("togglePostLike", error.message);
    return FAILED;
  }
  revalidatePath("/cong-dong");
  revalidatePath("/ca-nhan");
  return { ok: true };
}
