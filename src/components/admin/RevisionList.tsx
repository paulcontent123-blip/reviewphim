"use client";

import { useState, useTransition } from "react";
import { loadRevision } from "@/app/admin/news-actions";
import type { NewsRevision } from "@/lib/news";
import { formatDateTime } from "@/lib/text";

/** Lịch sử sửa (tối đa 20 bản). Khôi phục chỉ nạp nội dung cũ vào khung soạn; chưa lưu cho tới khi bấm Cập nhật. */
export function RevisionList({ revisions, onRestore }: { revisions: NewsRevision[]; onRestore: (data: { title: string; excerpt: string; body: string }) => void }) {
  const [pending, start] = useTransition();
  const [message, setMessage] = useState<string>();
  if (revisions.length === 0) return null;

  const restore = (rev: NewsRevision) =>
    start(async () => {
      const res = await loadRevision(rev.id);
      if ("error" in res) {
        setMessage(res.error);
        return;
      }
      onRestore(res);
      setMessage(`Đã nạp bản lúc ${formatDateTime(rev.saved_at)} vào khung soạn. Bấm Cập nhật để lưu.`);
    });

  return (
    <section aria-label="Lịch sử sửa" className="card mt-5 p-4">
      <h2 className="mb-2 font-display text-base font-bold">Lịch sử sửa</h2>
      <ul className="divide-y divide-line text-sm">
        {revisions.map((r) => (
          <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-1">
            <span className="min-w-0">
              <span className="text-fg3">{formatDateTime(r.saved_at)}</span> · <span className="truncate">{r.title}</span>
            </span>
            <button type="button" className="btn-ghost" disabled={pending} onClick={() => restore(r)}>
              Khôi phục
            </button>
          </li>
        ))}
      </ul>
      {message && (
        <p role="status" className="mt-2 text-sm text-fg2">
          {message}
        </p>
      )}
    </section>
  );
}
