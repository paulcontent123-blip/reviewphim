"use client";

import Image from "next/image";
import Link from "next/link";
import { startTransition, useActionState, useEffect, useRef, useState, type FormEvent } from "react";
import { bulkNews, saveNews } from "@/app/admin/news-actions";
import {
  type AdminNewsFull,
  BODY_MAX,
  EXCERPT_MAX,
  isoToVnLocal,
  type NewsCategory,
  NEWS_CATEGORIES,
  type NewsRevision,
  newsSlug,
  newsState,
  readMinutes,
  TITLE_MAX,
} from "@/lib/news";
import { applyMarkdown, type MdKind, wordCount } from "@/lib/news-editor";
import { formatDateTime } from "@/lib/text";
import { Markdown } from "../Markdown";
import { MarkdownToolbar } from "./MarkdownToolbar";
import { RevisionList } from "./RevisionList";

const BOX = "card p-4";
const BOX_TITLE = "mb-2 font-display text-sm font-bold";

const validHttps = (value: string) => URL.canParse(value) && new URL(value).protocol === "https:";

/** Màn hình soạn bài kiểu WordPress (T42): khu soạn bên trái, các hộp Đăng, Thể loại, Thẻ, Ảnh đại diện, Tóm tắt, Nguồn bên phải. */
export function NewsEditor({ news, revisions = [], notice, nowIso }: { news?: AdminNewsFull; revisions?: NewsRevision[]; notice?: string; nowIso: string }) {
  const [state, action, pending] = useActionState(saveNews, {});
  const [title, setTitle] = useState(news?.title ?? "");
  const [slug, setSlug] = useState(news?.slug ?? "");
  const [slugEdited, setSlugEdited] = useState(false);
  const [editingSlug, setEditingSlug] = useState(false);
  const [body, setBody] = useState(news?.body ?? "");
  const [excerpt, setExcerpt] = useState(news?.excerpt ?? "");
  const [tags, setTags] = useState(news?.tags.join(", ") ?? "");
  const [cover, setCover] = useState(news?.cover_url ?? "");
  const [sourceName, setSourceName] = useState(news?.source_name ?? "");
  const [sourceUrl, setSourceUrl] = useState(news?.source_url ?? "");
  const [category, setCategory] = useState<NewsCategory>(news?.category ?? "phim-rap");
  const [featured, setFeatured] = useState(news?.featured ?? false);
  const state0 = news ? newsState(news, Date.parse(nowIso)) : "draft";
  const [mode, setMode] = useState<"now" | "schedule">(state0 === "scheduled" ? "schedule" : "now");
  const [publishAt, setPublishAt] = useState(state0 === "scheduled" ? isoToVnLocal(news?.published_at) : "");
  const [tab, setTab] = useState<"edit" | "preview">("edit");
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const dirty = useRef(false);

  // Cảnh báo khi rời trang mà chưa lưu. Gửi form thì tắt cảnh báo (nếu bị từ chối thì bật lại bên dưới).
  useEffect(() => {
    const guard = (e: BeforeUnloadEvent) => {
      if (dirty.current) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", guard);
    return () => window.removeEventListener("beforeunload", guard);
  }, []);
  useEffect(() => {
    if (state.error) dirty.current = true;
  }, [state.error]);

  const touch = () => {
    dirty.current = true;
  };
  const slugValue = slugEdited ? slug : news ? news.slug : title.trim() ? newsSlug(title) : "";

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    // Nút có formAction riêng (Bỏ vào thùng rác) để React tự chạy hành động của nút đó.
    if (submitter?.dataset.native === "true") {
      dirty.current = false;
      return;
    }
    e.preventDefault();
    dirty.current = false;
    const data = new FormData(e.currentTarget, submitter);
    startTransition(() => action(data));
  };

  const apply = (kind: MdKind) => {
    const el = bodyRef.current;
    if (!el) return;
    const next = applyMarkdown(body, el.selectionStart, el.selectionEnd, kind);
    setBody(next.value);
    touch();
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(next.start, next.end);
    });
  };

  const restore = (data: { title: string; excerpt: string; body: string }) => {
    setTitle(data.title);
    setExcerpt(data.excerpt);
    setBody(data.body);
    touch();
  };

  const mainLabel = mode === "schedule" ? "Lên lịch" : state0 === "published" || state0 === "scheduled" ? "Cập nhật" : "Đăng";
  const stateLabel = !news ? "Bài mới" : state0 === "published" ? "Đã đăng" : state0 === "scheduled" ? "Đã lên lịch" : "Nháp";
  const coverOk = cover !== "" && validHttps(cover);

  return (
    <>
      <form id="news-form" onSubmit={onSubmit} className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
        <input type="hidden" name="id" value={news?.id ?? ""} />
        <input type="hidden" name="slug" value={slugValue} />
        <input type="hidden" name="back" value="/admin/tin-tuc" />

        <div className="min-w-0 space-y-4">
          {notice && (
            <p role="status" className="rounded-lg border border-[#2A8A45]/30 bg-[#2A8A45]/10 px-3 py-2 text-sm font-medium text-[#2A8A45]">
              {notice}
            </p>
          )}
          {state.error && (
            <p role="alert" className="rounded-lg border border-crimson/30 bg-crimson/10 px-3 py-2 text-sm font-medium text-crimson">
              {state.error}
            </p>
          )}

          <div>
            <label htmlFor="news-title" className="mb-1 block text-sm font-semibold">
              Tiêu đề
            </label>
            <input
              id="news-title"
              name="title"
              required
              maxLength={TITLE_MAX}
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                touch();
              }}
              placeholder="Nhập tiêu đề bài viết"
              className="field text-lg font-semibold"
            />
            <div className="mt-2 flex flex-wrap items-center gap-x-2 text-xs text-fg3">
              <span>Đường dẫn cố định:</span>
              {editingSlug ? (
                <span className="flex flex-wrap items-center gap-2">
                  /tin-tuc/
                  <input
                    aria-label="Đường dẫn"
                    value={slug}
                    onChange={(e) => {
                      setSlug(e.target.value.toLowerCase());
                      touch();
                    }}
                    maxLength={100}
                    className="field min-h-[44px] w-56 py-1 text-sm"
                  />
                  <button type="button" className="btn-ghost" onClick={() => setEditingSlug(false)}>
                    Xong
                  </button>
                </span>
              ) : (
                <span className="flex flex-wrap items-center gap-2">
                  <code className="break-all text-fg2">/tin-tuc/{slugValue || "…"}</code>
                  <button
                    type="button"
                    className="inline-flex min-h-[44px] items-center font-medium text-goldtext underline"
                    onClick={() => {
                      setSlug(slugValue);
                      setSlugEdited(true);
                      setEditingSlug(true);
                    }}
                  >
                    Sửa
                  </button>
                </span>
              )}
            </div>
          </div>

          <div className="card overflow-hidden">
            <div role="tablist" aria-label="Chế độ soạn" className="flex border-b border-line">
              {(
                [
                  ["edit", "Soạn thảo"],
                  ["preview", "Xem trước"],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={tab === key}
                  onClick={() => setTab(key)}
                  className={`min-h-[44px] px-4 text-sm font-semibold ${tab === key ? "border-b-2 border-goldtext text-goldtext" : "text-fg2 hover:text-fg"}`}
                >
                  {label}
                </button>
              ))}
            </div>
            <MarkdownToolbar onApply={apply} disabled={tab === "preview"} />
            <textarea
              ref={bodyRef}
              name="body"
              aria-label="Nội dung"
              hidden={tab === "preview"}
              value={body}
              maxLength={BODY_MAX}
              onChange={(e) => {
                setBody(e.target.value);
                touch();
              }}
              placeholder="Viết nội dung bằng Markdown..."
              className="block min-h-[360px] w-full resize-y bg-bg2 p-3 font-mono text-sm leading-relaxed outline-none"
            />
            {tab === "preview" && (
              <div className="min-h-[360px] p-4" aria-label="Xem trước nội dung">
                {body.trim() ? <Markdown text={body} /> : <p className="text-sm text-fg3">(Chưa có nội dung)</p>}
              </div>
            )}
            <p className="border-t border-line bg-bg3 px-3 py-1.5 text-xs text-fg3">
              {wordCount(body)} từ · khoảng {readMinutes(body)} phút đọc · {body.length.toLocaleString("vi-VN")}/{BODY_MAX.toLocaleString("vi-VN")} ký tự
            </p>
          </div>
        </div>

        <aside className="space-y-4">
          <section className={BOX} aria-label="Đăng">
            <h2 className={BOX_TITLE}>Đăng</h2>
            <p className="text-sm">
              Trạng thái: <strong>{stateLabel}</strong>
            </p>
            {news && <p className="mt-1 text-xs text-fg3">Lần sửa cuối: {formatDateTime(news.updated_at)}</p>}
            {news?.published_at && state0 !== "draft" && <p className="mt-1 text-xs text-fg3">{state0 === "scheduled" ? "Sẽ đăng lúc" : "Đã đăng lúc"}: {formatDateTime(news.published_at)}</p>}
            <fieldset className="mt-3 space-y-1 text-sm">
              <legend className="sr-only">Thời điểm đăng</legend>
              <label className="flex min-h-[44px] items-center gap-2">
                <input type="radio" name="publish_mode" value="now" checked={mode === "now"} onChange={() => { setMode("now"); touch(); }} />
                {state0 === "published" ? "Giữ ngày đăng" : "Đăng ngay"}
              </label>
              <label className="flex min-h-[44px] items-center gap-2">
                <input type="radio" name="publish_mode" value="schedule" checked={mode === "schedule"} onChange={() => { setMode("schedule"); touch(); }} />
                Lên lịch
              </label>
              {mode === "schedule" && (
                <div>
                  <label htmlFor="publish-at" className="block text-xs text-fg3">
                    Ngày giờ đăng (giờ Việt Nam)
                  </label>
                  <input id="publish-at" type="datetime-local" name="publish_at" required value={publishAt} onChange={(e) => { setPublishAt(e.target.value); touch(); }} className="field mt-1" />
                </div>
              )}
            </fieldset>
            <label className="mt-2 flex min-h-[44px] items-center gap-2 text-sm">
              <input type="checkbox" name="featured" checked={featured} onChange={(e) => { setFeatured(e.target.checked); touch(); }} className="h-5 w-5" />
              Ghim làm bài nổi bật
            </label>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button type="submit" name="status" value="draft" formNoValidate className="btn-ghost" disabled={pending}>
                Lưu nháp
              </button>
              {news && (
                <Link href={`/admin/tin-tuc/${news.id}/xem-truoc`} target="_blank" prefetch={false} className="btn-ghost">
                  Xem trước
                </Link>
              )}
              <button type="submit" name="status" value="published" className="btn-gold ml-auto" disabled={pending}>
                {pending ? "Đang lưu..." : mainLabel}
              </button>
            </div>
            {news && (
              <button
                type="submit"
                formAction={bulkNews}
                formNoValidate
                data-native="true"
                name="row_action"
                value={`trash:${news.id}`}
                className="mt-3 inline-flex min-h-[44px] items-center text-sm font-medium text-crimson underline"
              >
                Bỏ vào thùng rác
              </button>
            )}
          </section>

          <section className={BOX} aria-label="Thể loại">
            <h2 className={BOX_TITLE}>Thể loại</h2>
            <fieldset className="space-y-0.5 text-sm">
              <legend className="sr-only">Chọn một thể loại</legend>
              {NEWS_CATEGORIES.map((c) => (
                <label key={c.key} className="flex min-h-[44px] items-center gap-2">
                  <input type="radio" name="category" value={c.key} required checked={category === c.key} onChange={() => { setCategory(c.key); touch(); }} />
                  <span aria-hidden>{c.icon}</span>
                  {c.label}
                </label>
              ))}
            </fieldset>
          </section>

          <section className={BOX} aria-label="Thẻ">
            <h2 className={BOX_TITLE}>Thẻ</h2>
            <input name="tags" aria-label="Thẻ" value={tags} onChange={(e) => { setTags(e.target.value); touch(); }} placeholder="oscar, 2027" className="field" />
            <p className="mt-1 text-xs text-fg3">Cách nhau dấu phẩy, tối đa 10 thẻ.</p>
          </section>

          <section className={BOX} aria-label="Ảnh đại diện">
            <h2 className={BOX_TITLE}>Ảnh đại diện</h2>
            <input name="cover_url" type="url" inputMode="url" aria-label="Địa chỉ ảnh" value={cover} onChange={(e) => { setCover(e.target.value); touch(); }} placeholder="https://..." className="field" />
            {coverOk && (
              <div className="mt-2">
                <Image src={cover} alt="Ảnh đại diện xem trước" width={300} height={169} unoptimized className="h-auto w-full rounded-lg object-cover" />
                <button type="button" className="mt-1 inline-flex min-h-[44px] items-center text-sm font-medium text-crimson underline" onClick={() => { setCover(""); touch(); }}>
                  Xóa ảnh
                </button>
              </div>
            )}
            <p className="mt-1 text-xs text-fg3">Dán địa chỉ ảnh https. Bạn chịu trách nhiệm về bản quyền ảnh.</p>
          </section>

          <section className={BOX} aria-label="Tóm tắt">
            <h2 className={BOX_TITLE}>Tóm tắt</h2>
            <textarea name="excerpt" aria-label="Tóm tắt" rows={4} maxLength={EXCERPT_MAX} value={excerpt} onChange={(e) => { setExcerpt(e.target.value); touch(); }} className="field" />
            <p className="mt-1 text-xs text-fg3">{excerpt.length}/{EXCERPT_MAX} ký tự. Để trống thì lấy từ đầu nội dung.</p>
          </section>

          <section className={BOX} aria-label="Nguồn">
            <h2 className={BOX_TITLE}>Nguồn</h2>
            <input name="source_name" aria-label="Tên nguồn" maxLength={100} value={sourceName} onChange={(e) => { setSourceName(e.target.value); touch(); }} placeholder="Tên nguồn" className="field" />
            <input name="source_url" type="url" inputMode="url" aria-label="Liên kết nguồn" value={sourceUrl} onChange={(e) => { setSourceUrl(e.target.value); touch(); }} placeholder="https://..." className="field mt-2" />
          </section>
        </aside>
      </form>
      <RevisionList revisions={revisions} onRestore={restore} />
    </>
  );
}
