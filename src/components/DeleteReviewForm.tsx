"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { deleteMyReviewForm } from "@/app/actions";

function Confirm() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="btn bg-crimson text-white" disabled={pending}>
      {pending ? "Đang xóa..." : "Xóa hẳn bài và điểm"}
    </button>
  );
}

/** Xóa hai bước: không khôi phục được nên cần xác nhận. Chỉ có trường ẩn, không có ô nhập để mất. */
export function DeleteReviewForm({ filmId, filmSlug }: { filmId: string; filmSlug: string }) {
  const [state, action] = useActionState(deleteMyReviewForm, {});
  const [asking, setAsking] = useState(false);
  return (
    <form action={action} className="mt-8 space-y-3 border-t border-line pt-4">
      <input type="hidden" name="film_id" value={filmId} />
      <input type="hidden" name="film_slug" value={filmSlug} />
      {asking ? (
        <>
          <p className="text-sm text-fg2">Bài viết và điểm của bạn cho phim này sẽ bị xóa, không khôi phục được.</p>
          <div className="flex flex-wrap items-center gap-3">
            <Confirm />
            <button type="button" className="btn-ghost" onClick={() => setAsking(false)}>
              Giữ lại
            </button>
          </div>
        </>
      ) : (
        <button type="button" className="btn-ghost text-crimson" onClick={() => setAsking(true)}>
          Xóa bài và điểm của tôi
        </button>
      )}
      {state.error && (
        <p role="alert" className="text-sm text-crimson">
          {state.error}
        </p>
      )}
    </form>
  );
}
