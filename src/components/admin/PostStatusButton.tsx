"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { setPostStatus } from "@/app/admin/actions";

function Submit({ hidden }: { hidden: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={hidden ? "btn-gold" : "btn bg-crimson text-white"} disabled={pending}>
      {pending ? "Đang lưu..." : hidden ? "Hiện lại" : "Ẩn bài"}
    </button>
  );
}

export function PostStatusButton({ postId, hidden }: { postId: string; hidden: boolean }) {
  const [state, action] = useActionState(setPostStatus, {});
  return (
    <form action={action} className="flex flex-wrap items-center gap-3">
      <input type="hidden" name="post_id" value={postId} />
      <input type="hidden" name="status" value={hidden ? "published" : "hidden"} />
      <Submit hidden={hidden} />
      {state.error && (
        <p role="alert" className="text-sm text-crimson">
          {state.error}
        </p>
      )}
    </form>
  );
}
