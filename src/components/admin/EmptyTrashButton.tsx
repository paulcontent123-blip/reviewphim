"use client";

import { emptyNewsTrash } from "@/app/admin/news-actions";

/** Dọn Thùng rác: xóa vĩnh viễn mọi bài trong thùng rác, có xác nhận. */
export function EmptyTrashButton() {
  return (
    <form action={emptyNewsTrash}>
      <button
        type="submit"
        className="btn bg-crimson text-white"
        onClick={(e) => {
          if (!window.confirm("Xóa vĩnh viễn TẤT CẢ bài trong Thùng rác? Không khôi phục được.")) e.preventDefault();
        }}
      >
        Dọn thùng rác
      </button>
    </form>
  );
}
