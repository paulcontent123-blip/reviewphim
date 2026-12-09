"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { resolvePostReports } from "@/app/admin/actions";

function Submit({ label, className }: { label: string; className: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={className} disabled={pending}>
      {pending ? "Đang lưu..." : label}
    </button>
  );
}

/** Hai cách xử lý báo cáo của một bài: ẩn bài hoặc bỏ qua báo cáo (bài vẫn hiện). */
export function ReportedPostActions({ postId }: { postId: string }) {
  const [state, action] = useActionState(resolvePostReports, {});
  return (
    <div className="flex flex-wrap items-center gap-3">
      <form action={action}>
        <input type="hidden" name="post_id" value={postId} />
        <input type="hidden" name="action" value="hide" />
        <Submit label="Ẩn bài" className="btn bg-crimson text-white" />
      </form>
      <form action={action}>
        <input type="hidden" name="post_id" value={postId} />
        <input type="hidden" name="action" value="dismiss" />
        <Submit label="Bỏ qua báo cáo" className="btn-ghost" />
      </form>
      {state.error && (
        <p role="alert" className="text-sm text-crimson">
          {state.error}
        </p>
      )}
    </div>
  );
}
