"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { newPasswordError, PASSWORD_ERRORS, PASSWORD_MIN } from "@/lib/password";
import { browserClient } from "@/lib/supabase/browser";
import { useHydrated } from "@/lib/use-hydrated";
import { AuthShell } from "./AuthShell";

export function ResetPasswordForm() {
  const ready = useHydrated();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string>();

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const password = String(form.get("password") ?? "");
    const invalid = newPasswordError(password, String(form.get("confirm") ?? ""));
    if (invalid) {
      setError(invalid);
      return;
    }
    const db = browserClient();
    if (!db) {
      setError("Chưa nối Supabase nên chưa đổi được mật khẩu.");
      return;
    }
    setError(undefined);
    setBusy(true);
    try {
      const { error: failed } = await db.auth.updateUser({ password });
      if (failed) throw failed;
      // Đổi mật khẩu xong thì các thiết bị khác phải đăng nhập lại. Lỗi ở bước này không làm hỏng việc đã đổi.
      await db.auth.signOut({ scope: "others" });
      setDone(true);
      setTimeout(() => {
        router.push("/");
        router.refresh();
      }, 1500);
    } catch (err) {
      setError(PASSWORD_ERRORS[(err as { code?: string }).code ?? ""] ?? "Không đổi được mật khẩu, vui lòng thử lại.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell title="Đặt lại mật khẩu">
      <p className="mb-3 text-sm text-fg2">Nhập mật khẩu mới cho tài khoản của bạn.</p>
      {/* method="post" phòng khi form vẫn bị gửi: mật khẩu không nằm trên địa chỉ. */}
      <form method="post" className="space-y-3" onSubmit={submit}>
        <label className="block text-sm font-semibold">
          Mật khẩu mới (từ {PASSWORD_MIN} ký tự)
          <input name="password" type="password" required minLength={PASSWORD_MIN} autoComplete="new-password" placeholder="Tối thiểu 8 ký tự" className="field mt-1" />
        </label>
        <label className="block text-sm font-semibold">
          Nhập lại mật khẩu mới
          <input name="confirm" type="password" required minLength={PASSWORD_MIN} autoComplete="new-password" className="field mt-1" />
        </label>
        {error && (
          <p role="alert" className="text-sm text-crimson">
            {error}
          </p>
        )}
        {done && (
          <p role="status" className="text-sm text-[#1f6e36]">
            Đã đổi mật khẩu. Đang chuyển về trang chủ...
          </p>
        )}
        <button type="submit" disabled={busy || done || !ready} className="btn-gold w-full">
          Đổi mật khẩu
        </button>
      </form>
    </AuthShell>
  );
}
