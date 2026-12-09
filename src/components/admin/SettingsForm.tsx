"use client";

import { startTransition, useActionState } from "react";
import { saveSettings } from "@/app/admin/actions";
import { FREE_MAX, type SiteSettings } from "@/lib/admin-report";

export function SettingsForm({ initial }: { initial: SiteSettings }) {
  const [state, action, pending] = useActionState(saveSettings, {});

  // Gửi qua onSubmit để React 19 không xóa giá trị đã chọn khi lỗi; hỏi lại vì có hiệu lực ngay.
  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    if (!window.confirm("Thay đổi có hiệu lực ngay với mọi người dùng. Lưu cài đặt?")) return;
    startTransition(() => action(data));
  };

  const toggle = (name: "ugc" | "premium", label: string, note: string) => (
    <label className="flex min-h-[44px] items-start gap-3">
      <input type="checkbox" name={name} defaultChecked={initial[name]} className="mt-1 h-5 w-5 shrink-0" />
      <span>
        <span className="block text-sm font-semibold">{label}</span>
        <span className="block text-xs text-fg3">{note}</span>
      </span>
    </label>
  );
  const count = (name: "guest" | "member", label: string) => (
    <label className="flex flex-col items-start gap-1 text-sm font-semibold">
      {label}
      <input type="number" name={name} min={0} max={FREE_MAX} required defaultValue={initial[name]} className="field !w-32" />
    </label>
  );

  return (
    <form onSubmit={submit} className="card max-w-xl space-y-4 p-4">
      {toggle("ugc", "Cho người dùng đăng nội dung", "Tắt thì không đăng, sửa review hay bấm Hữu ích được. Đọc vẫn bình thường; admin vẫn đăng được.")}
      {toggle("premium", "Giới hạn đọc theo gói Premium", "Bật thì người chưa có Premium chỉ đọc đủ một số bài đầu của mỗi phim.")}
      <div className="flex flex-wrap gap-4">
        {count("guest", "Số bài đọc đủ cho khách")}
        {count("member", "Cho thành viên miễn phí")}
      </div>
      <button type="submit" className="btn-gold" disabled={pending}>
        {pending ? "Đang lưu..." : "Lưu cài đặt"}
      </button>
      {state.error && (
        <p role="alert" className="text-sm text-crimson">
          {state.error}
        </p>
      )}
      {state.ok && !pending && (
        <p role="status" className="text-sm text-[#1f6e36]">
          Đã lưu.
        </p>
      )}
    </form>
  );
}
