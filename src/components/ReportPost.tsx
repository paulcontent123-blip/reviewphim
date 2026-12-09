"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import useSWR from "swr";
import { reportPost } from "@/app/actions";
import { REPORT_NOTE_MAX, REPORT_REASONS, type ReportReason } from "@/lib/community";
import { browserClient } from "@/lib/supabase/browser";
import { useAuth } from "@/store/auth";

// Cùng kiểu chữ nhỏ không viền với các hành động khác của bài; vùng bấm cao 44px.
const ACT = "inline-flex min-h-[44px] items-center gap-1 px-2 text-[11.5px] text-fg3 transition-colors hover:text-crimson disabled:opacity-60";

/** Nút "Báo cáo" của một bài (không hiện cho chủ bài). Khách bấm thì đi đăng nhập; báo cáo xong đổi thành "Đã báo cáo". */
export function ReportPost({ postId, authorId }: { postId: string; authorId: string }) {
  const user = useAuth((s) => s.user);
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<ReportReason | "">("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string>();
  const [justSent, setJustSent] = useState(false);
  const [pending, start] = useTransition();
  const { data: reported = false } = useSWR(user ? ["post-report", postId, user.id] : null, async ([, id, uid]) => {
    const { data } = await browserClient()!.from("post_reports").select("post_id").eq("post_id", id).eq("reporter_id", uid).maybeSingle();
    return Boolean(data);
  });

  if (user === undefined || user?.id === authorId) return null;
  if (user === null) {
    return (
      <Link href="/dang-nhap?next=%2Fcong-dong" className={ACT} prefetch={false}>
        <span aria-hidden>⚑</span> Báo cáo
      </Link>
    );
  }
  if (reported || justSent) {
    return (
      <span className="inline-flex min-h-[44px] items-center px-2 text-[11.5px] text-fg3" role="status">
        <span aria-hidden>⚑ </span>Đã báo cáo
      </span>
    );
  }

  const submit = () =>
    start(async () => {
      const res = await reportPost(postId, reason, note);
      if (res.ok) {
        setJustSent(true);
        setOpen(false);
      } else {
        setError(res.error);
      }
    });

  return (
    <>
      <button type="button" className={ACT} aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        <span aria-hidden>⚑</span> Báo cáo
      </button>
      {open && (
        <form
          aria-label="Báo cáo bài"
          className="mt-1 w-full basis-full rounded-lg border border-line bg-bg3 p-3"
          onKeyDown={(e) => {
            if (e.key === "Escape") setOpen(false);
          }}
          onSubmit={(e) => {
            e.preventDefault();
            if (!reason) {
              setError("Hãy chọn lý do báo cáo.");
              return;
            }
            submit();
          }}
        >
          <fieldset>
            <legend className="mb-1 text-xs font-semibold text-fg2">Lý do báo cáo</legend>
            {REPORT_REASONS.map((r) => (
              <label key={r.code} className="flex min-h-[44px] cursor-pointer items-center gap-2 text-sm text-fg2">
                <input type="radio" name={`reason-${postId}`} value={r.code} checked={reason === r.code} onChange={() => setReason(r.code)} className="h-4 w-4" />
                {r.label}
              </label>
            ))}
          </fieldset>
          <label htmlFor={`note-${postId}`} className="mt-2 block text-xs font-semibold text-fg2">
            Ghi chú (không bắt buộc)
          </label>
          <textarea id={`note-${postId}`} value={note} onChange={(e) => setNote(e.target.value)} maxLength={REPORT_NOTE_MAX} rows={2} className="field mt-1" />
          <div className="mt-2 flex flex-wrap items-center justify-end gap-2">
            <span className="mr-auto text-xs text-fg3">
              {note.length}/{REPORT_NOTE_MAX}
            </span>
            <button type="button" className="btn-ghost !min-h-[44px]" onClick={() => setOpen(false)}>
              Hủy
            </button>
            <button type="submit" className="btn bg-crimson text-white" disabled={pending}>
              {pending ? "Đang gửi..." : "Gửi báo cáo"}
            </button>
          </div>
          {error && (
            <p role="alert" className="mt-2 text-sm text-crimson">
              {error}
            </p>
          )}
        </form>
      )}
    </>
  );
}
