"use client";

import { startTransition, useActionState, type FormEvent } from "react";
import { setDisplayNameForm } from "@/app/actions";
import { NAME_MAX, NAME_MIN } from "@/lib/display-name";

/** Đặt tên hiển thị lần đầu từ trang cá nhân. Gửi bằng startTransition để React không xóa ô nhập khi bị từ chối. */
export function DisplayNameForm() {
  const [state, action, pending] = useActionState(setDisplayNameForm, {});
  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    startTransition(() => action(data));
  };
  return (
    <form onSubmit={onSubmit} className="space-y-2">
      <label htmlFor="display_name" className="block text-sm font-semibold">
        Tên hiển thị
      </label>
      <div className="flex flex-wrap gap-2">
        <input
          id="display_name"
          name="display_name"
          required
          minLength={NAME_MIN}
          maxLength={NAME_MAX}
          autoComplete="nickname"
          aria-describedby="display_name_hint"
          className="field min-w-0 flex-1"
        />
        <button type="submit" className="btn-gold" disabled={pending}>
          Lưu
        </button>
      </div>
      <p id="display_name_hint" className="text-xs text-fg3">
        Hiện cùng bài review của bạn. Chỉ đặt được một lần.
      </p>
      {state.error && (
        <p role="alert" className="text-sm text-crimson">
          {state.error}
        </p>
      )}
    </form>
  );
}
