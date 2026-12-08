"use client";

import Link from "next/link";
import { startTransition, useActionState, useEffect, useState, type FormEvent } from "react";
import { bulkNews, quickEditNews } from "@/app/admin/news-actions";
import { type AdminNewsRow, categoryByKey, isoToVnLocal, NEWS_CATEGORIES, newsState } from "@/lib/news";
import { formatDateTime } from "@/lib/text";

const TH = "whitespace-nowrap px-2 py-2 text-left text-[11px] font-semibold uppercase tracking-wide text-fg3";
const TD = "px-2 py-2.5 align-top text-sm";
const ROW_BTN = "inline-flex min-h-[44px] items-center text-xs font-medium underline";

const BULK_NORMAL = [
  ["publish", "Đăng"],
  ["draft", "Chuyển về nháp"],
  ["feature", "Ghim"],
  ["unfeature", "Bỏ ghim"],
  ["trash", "Bỏ vào thùng rác"],
] as const;
const BULK_TRASH = [
  ["restore", "Khôi phục"],
  ["delete", "Xóa vĩnh viễn"],
] as const;

/** "Sửa nhanh" mở ngay trong dòng: tiêu đề, đường dẫn, thể loại, thẻ, trạng thái, ngày, ghim. */
function QuickEdit({ row, onClose }: { row: AdminNewsRow; onClose: () => void }) {
  const [state, action, pending] = useActionState(quickEditNews, {});
  useEffect(() => {
    if (state.ok) onClose();
  }, [state.ok, onClose]);
  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    startTransition(() => action(data));
  };
  return (
    <form onSubmit={onSubmit} aria-label={`Sửa nhanh: ${row.title}`} className="grid gap-3 rounded-lg border border-gold/40 bg-bg3 p-3 sm:grid-cols-2">
      <input type="hidden" name="id" value={row.id} />
      <label className="block text-xs font-semibold">
        Tiêu đề
        <input name="title" defaultValue={row.title} required maxLength={150} className="field mt-1 text-sm" />
      </label>
      <label className="block text-xs font-semibold">
        Đường dẫn
        <input name="slug" defaultValue={row.slug} required maxLength={100} className="field mt-1 text-sm" />
      </label>
      <label className="block text-xs font-semibold">
        Thể loại
        <select name="category" defaultValue={row.category} className="field mt-1 text-sm">
          {NEWS_CATEGORIES.map((c) => (
            <option key={c.key} value={c.key}>
              {c.label}
            </option>
          ))}
        </select>
      </label>
      <label className="block text-xs font-semibold">
        Thẻ
        <input name="tags" defaultValue={row.tags.join(", ")} className="field mt-1 text-sm" />
      </label>
      <label className="block text-xs font-semibold">
        Trạng thái
        <select name="status" defaultValue={row.status === "published" ? "published" : "draft"} className="field mt-1 text-sm">
          <option value="draft">Nháp</option>
          <option value="published">Đã đăng</option>
        </select>
      </label>
      <label className="block text-xs font-semibold">
        Ngày giờ đăng (giờ Việt Nam, để trống thì giữ nguyên)
        <input type="datetime-local" name="publish_at" defaultValue={isoToVnLocal(row.published_at)} className="field mt-1 text-sm" />
      </label>
      <label className="flex min-h-[44px] items-center gap-2 text-sm">
        <input type="checkbox" name="featured" defaultChecked={row.featured} className="h-5 w-5" />
        Ghim làm bài nổi bật
      </label>
      <div className="flex flex-wrap items-center gap-2 sm:col-span-2">
        <button type="submit" className="btn-gold" disabled={pending}>
          {pending ? "Đang lưu..." : "Cập nhật"}
        </button>
        <button type="button" className="btn-ghost" onClick={onClose}>
          Hủy
        </button>
        {state.error && (
          <p role="alert" className="text-sm text-crimson">
            {state.error}
          </p>
        )}
      </div>
    </form>
  );
}

/**
 * Bảng bài viết kiểu WordPress: ô chọn, thao tác dưới tiêu đề, sửa nhanh, thao tác hàng loạt.
 * Mọi nút thao tác thuộc form rỗng #bulk-form (thuộc tính form=) để sửa nhanh được lồng trong bảng mà không lồng form;
 * vì vậy hàng loạt và thao tác dưới tiêu đề chạy được cả khi chưa có JavaScript.
 */
export function NewsTable({ rows, trashed, back, nowIso }: { rows: AdminNewsRow[]; trashed: boolean; back: string; nowIso: string }) {
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [editing, setEditing] = useState<string | null>(null);
  const now = Date.parse(nowIso);
  const all = rows.length > 0 && selected.size === rows.length;
  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  const options = trashed ? BULK_TRASH : BULK_NORMAL;

  const confirmDelete = (e: React.MouseEvent<HTMLButtonElement>, message: string) => {
    if (!window.confirm(message)) e.preventDefault();
  };

  return (
    <>
      <form id="bulk-form" action={bulkNews}>
        <input type="hidden" name="back" value={back} />
      </form>

      <div className="mb-2 flex flex-wrap items-center gap-2">
        <label className="sr-only" htmlFor="bulk-action">
          Thao tác hàng loạt
        </label>
        <select id="bulk-action" name="bulk_action" form="bulk-form" className="field w-auto text-sm" defaultValue="">
          <option value="">Thao tác hàng loạt</option>
          {options.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        <button
          type="submit"
          form="bulk-form"
          className="btn-ghost"
          onClick={(e) => {
            const picked = (document.getElementById("bulk-action") as HTMLSelectElement | null)?.value;
            if (picked === "delete") confirmDelete(e, "Xóa vĩnh viễn các bài đã chọn? Không khôi phục được.");
          }}
        >
          Áp dụng
        </button>
        {selected.size > 0 && <span className="text-xs text-fg3">Đã chọn {selected.size} bài</span>}
      </div>

      <div className="card overflow-x-auto p-2">
        <table className="w-full min-w-[760px]">
          <thead>
            <tr>
              <th className={`${TH} w-10`}>
                <input
                  type="checkbox"
                  aria-label="Chọn tất cả"
                  checked={all}
                  onChange={() => setSelected(all ? new Set() : new Set(rows.map((r) => r.id)))}
                  className="h-5 w-5"
                />
              </th>
              <th className={TH}>Tiêu đề</th>
              <th className={TH}>Tác giả</th>
              <th className={TH}>Thể loại</th>
              <th className={TH}>Thẻ</th>
              <th className={TH}>Ngày</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={6} className="px-2 py-8 text-center text-sm text-fg2">
                  Không có bài viết nào.
                </td>
              </tr>
            )}
            {rows.map((r) => {
              const st = newsState(r, now);
              const cat = categoryByKey(r.category);
              const live = st === "published";
              return editing === r.id ? (
                <tr key={r.id} className="border-t border-line">
                  <td colSpan={6} className="p-2">
                    <QuickEdit row={r} onClose={() => setEditing(null)} />
                  </td>
                </tr>
              ) : (
                <tr key={r.id} className="group border-t border-line">
                  <td className={TD}>
                    <input type="checkbox" name="ids" value={r.id} form="bulk-form" checked={selected.has(r.id)} onChange={() => toggle(r.id)} aria-label={`Chọn ${r.title}`} className="h-5 w-5" />
                  </td>
                  <td className={`${TD} max-w-[320px]`}>
                    <strong className="font-semibold">
                      {trashed ? (
                        r.title
                      ) : (
                        <Link href={`/admin/tin-tuc/${r.id}`} prefetch={false} className="hover:underline">
                          {r.title}
                        </Link>
                      )}
                    </strong>
                    {st === "draft" && <span className="font-semibold text-fg3"> — Nháp</span>}
                    {st === "scheduled" && <span className="font-semibold text-fg3"> — Đã lên lịch</span>}
                    {r.featured && <span className="font-semibold text-goldtext"> — Ghim</span>}
                    <div className="flex flex-wrap gap-x-3 lg:opacity-0 lg:transition-opacity lg:group-focus-within:opacity-100 lg:group-hover:opacity-100">
                      {trashed ? (
                        <>
                          <button type="submit" form="bulk-form" name="row_action" value={`restore:${r.id}`} className={`${ROW_BTN} text-goldtext`}>
                            Khôi phục
                          </button>
                          <button
                            type="submit"
                            form="bulk-form"
                            name="row_action"
                            value={`delete:${r.id}`}
                            onClick={(e) => confirmDelete(e, "Xóa vĩnh viễn bài này? Không khôi phục được.")}
                            className={`${ROW_BTN} text-crimson`}
                          >
                            Xóa vĩnh viễn
                          </button>
                        </>
                      ) : (
                        <>
                          <Link href={`/admin/tin-tuc/${r.id}`} prefetch={false} className={`${ROW_BTN} text-goldtext`}>
                            Sửa
                          </Link>
                          <button type="button" className={`${ROW_BTN} text-goldtext`} onClick={() => setEditing(r.id)}>
                            Sửa nhanh
                          </button>
                          <button type="submit" form="bulk-form" name="row_action" value={`trash:${r.id}`} className={`${ROW_BTN} text-crimson`}>
                            Bỏ vào thùng rác
                          </button>
                          {live ? (
                            <Link href={`/tin-tuc/${r.slug}`} target="_blank" prefetch={false} className={`${ROW_BTN} text-goldtext`}>
                              Xem
                            </Link>
                          ) : (
                            <Link href={`/admin/tin-tuc/${r.id}/xem-truoc`} target="_blank" prefetch={false} className={`${ROW_BTN} text-goldtext`}>
                              Xem trước
                            </Link>
                          )}
                        </>
                      )}
                    </div>
                  </td>
                  <td className={TD}>{r.author_name}</td>
                  <td className={TD}>{cat ? `${cat.icon} ${cat.label}` : r.category}</td>
                  <td className={`${TD} text-fg2`}>{r.tags.length ? r.tags.map((t) => `#${t}`).join(" ") : "—"}</td>
                  <td className={`${TD} whitespace-nowrap text-xs text-fg2`}>
                    {st === "trashed" ? "Đã bỏ vào thùng rác" : st === "published" ? "Đã đăng" : st === "scheduled" ? "Đã lên lịch" : "Lần sửa cuối"}
                    <br />
                    {formatDateTime(st === "published" || st === "scheduled" ? (r.published_at as string) : r.updated_at)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}

