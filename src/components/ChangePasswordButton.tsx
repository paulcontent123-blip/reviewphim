"use client";

import { useState } from "react";
import { RESET_PATH, RESET_SENT_MESSAGE } from "@/lib/password";
import { browserClient } from "@/lib/supabase/browser";

/** Gửi link đặt lại mật khẩu tới email của tài khoản đang đăng nhập (dùng lại luồng "Quên mật khẩu"). */
export function ChangePasswordButton({ email }: { email: string }) {
  const [state, setState] = useState<{ pending?: boolean; notice?: string; error?: string }>({});
  const send = async () => {
    setState({ pending: true });
    const redirectTo = `${location.origin}/auth/callback?next=${encodeURIComponent(RESET_PATH)}`;
    const { error } = await browserClient()!.auth.resetPasswordForEmail(email, { redirectTo });
    setState(error ? { error: "Không gửi được email, vui lòng thử lại sau." } : { notice: RESET_SENT_MESSAGE });
  };
  return (
    <div>
      <button type="button" className="btn-ghost" disabled={state.pending} onClick={send}>
        {state.pending ? "Đang gửi..." : "Đổi mật khẩu"}
      </button>
      {state.notice && (
        <p role="status" className="mt-2 text-sm text-fg2">
          {state.notice}
        </p>
      )}
      {state.error && (
        <p role="alert" className="mt-2 text-sm text-crimson">
          {state.error}
        </p>
      )}
    </div>
  );
}
