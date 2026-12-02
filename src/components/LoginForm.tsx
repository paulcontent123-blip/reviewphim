"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { LEGAL_PAGES } from "@/lib/legal";
import { defaultRole, loginDestination, type LoginRole } from "@/lib/login-role";
import { RESET_PATH, RESET_SENT_MESSAGE } from "@/lib/password";
import { browserClient } from "@/lib/supabase/browser";
import { useHydrated } from "@/lib/use-hydrated";
import { AuthShell } from "./AuthShell";

const MESSAGES: Record<string, string> = {
  invalid_credentials: "Email hoặc mật khẩu không đúng.",
  email_not_confirmed: "Bạn cần xác nhận email trước khi đăng nhập.",
  weak_password: "Mật khẩu quá yếu.",
  over_email_send_rate_limit: "Gửi email quá nhiều lần, hãy thử lại sau.",
  over_request_rate_limit: "Gửi email quá nhiều lần, hãy thử lại sau.",
  not_admin: "Tài khoản này không có quyền quản trị. Hãy chọn User.",
};

const ROLES: { value: LoginRole; icon: string; name: string; desc: string }[] = [
  { value: "user", icon: "👤", name: "User", desc: "Xem phim, review, chấm điểm" },
  { value: "admin", icon: "🛡️", name: "Admin", desc: "Quản lý link xem phim, kiểm duyệt review. Cần tài khoản quản trị." },
];

type Db = NonNullable<ReturnType<typeof browserClient>>;

/** Liên kết nằm trong câu chữ, mở tab mới để không mất dữ liệu đang nhập. */
function LegalLink({ index }: { index: 0 | 1 }) {
  const { path, title } = LEGAL_PAGES[index];
  return (
    <Link href={path} target="_blank" rel="noopener" prefetch={false} className="underline">
      {title}
    </Link>
  );
}

export function LoginForm({ next, initialError, initialNotice }: { next: string; initialError?: string; initialNotice?: string }) {
  const [signUp, setSignUp] = useState(false);
  const [forgot, setForgot] = useState(false);
  const [role, setRole] = useState<LoginRole>(() => defaultRole(next));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | undefined>(initialError);
  const [notice, setNotice] = useState<string | undefined>(initialNotice);
  // false tới khi JavaScript chạy: chưa chạy thì trình duyệt sẽ tự gửi form, lộ mật khẩu.
  const ready = useHydrated();

  const run = async (task: (db: Db, callback: string) => Promise<void>) => {
    setError(undefined);
    setNotice(undefined);
    const db = browserClient();
    if (!db) {
      setError("Chưa nối Supabase nên chưa đăng nhập được.");
      return;
    }
    setBusy(true);
    try {
      await task(db, `${location.origin}/auth/callback?next=${encodeURIComponent(next)}`);
    } catch (e) {
      setError(MESSAGES[(e as { code?: string }).code ?? ""] ?? "Không thực hiện được, vui lòng thử lại.");
    } finally {
      setBusy(false);
    }
  };

  const choose = (toSignUp: boolean) => {
    setSignUp(toSignUp);
    setError(undefined);
    setNotice(undefined);
  };

  const showForgot = (on: boolean) => {
    setForgot(on);
    setError(undefined);
    setNotice(undefined);
  };

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const email = String(form.get("email"));
    if (forgot) {
      // Thông báo luôn như nhau dù email có tài khoản hay không (Q9).
      void run(async (db) => {
        const redirectTo = `${location.origin}/auth/callback?next=${encodeURIComponent(RESET_PATH)}`;
        const { error } = await db.auth.resetPasswordForEmail(email, { redirectTo });
        if (error) throw error;
        setNotice(RESET_SENT_MESSAGE);
      });
      return;
    }
    const password = String(form.get("password"));
    // Link xác nhận email đưa người dùng về trang đăng nhập (T25), không đăng nhập sẵn.
    const emailRedirectTo = `${location.origin}/auth/callback?type=signup`;
    void run(async (db) => {
      if (!signUp) {
        const { data, error } = await db.auth.signInWithPassword({ email, password });
        if (error) throw error;
        if (role === "admin") {
          // Chỉ để chọn nơi đến và báo lỗi; quyền thật do requireAdmin và database quyết định.
          const { data: profile } = await db.from("profiles").select("role").eq("id", data.user.id).maybeSingle();
          if (profile?.role !== "admin") {
            await db.auth.signOut();
            throw Object.assign(new Error("not_admin"), { code: "not_admin" });
          }
        }
        location.assign(loginDestination(role, next));
        return;
      }
      // Ô đồng ý điều khoản đã bắt buộc tick; ghi lại thời điểm đồng ý vào dữ liệu tài khoản.
      const { data, error } = await db.auth.signUp({
        email,
        password,
        options: { emailRedirectTo, data: { terms_accepted_at: new Date().toISOString() } },
      });
      if (error) throw error;
      if (data.session) location.assign(next);
      else setNotice("Hãy mở email để xác nhận tài khoản.");
    });
  };

  return (
    <AuthShell title={forgot ? "Quên mật khẩu" : signUp ? "Tạo tài khoản" : "Đăng nhập"}>
      {forgot ? (
        <p className="mb-3 text-sm text-fg2">Nhập email đã đăng ký, chúng tôi sẽ gửi link đặt lại mật khẩu.</p>
      ) : (
        <div role="group" aria-label="Chọn đăng nhập hoặc đăng ký" className="mb-4 grid grid-cols-2 gap-1 rounded-lg bg-bg3 p-1">
          {[false, true].map((option) => (
            <button
              key={String(option)}
              type="button"
              aria-pressed={signUp === option}
              onClick={() => choose(option)}
              className={`min-h-[44px] rounded-md text-sm font-semibold ${signUp === option ? "bg-bg2 text-goldtext shadow-sm" : "text-fg2"}`}
            >
              {option ? "Đăng ký" : "Đăng nhập"}
            </button>
          ))}
        </div>
      )}
      {/* method="post" phòng khi form vẫn bị gửi: dữ liệu không nằm trên địa chỉ. */}
      <form method="post" className="space-y-3" onSubmit={submit}>
        <label className="block text-sm font-semibold">
          Email
          <input name="email" type="email" required autoComplete="email" placeholder="email@example.com" className="field mt-1" />
        </label>
        {!forgot && (
          <label className="block text-sm font-semibold">
            Mật khẩu
            <input
              name="password"
              type="password"
              required
              minLength={8}
              autoComplete={signUp ? "new-password" : "current-password"}
              placeholder={signUp ? "Tối thiểu 8 ký tự" : "••••••••"}
              className="field mt-1"
            />
          </label>
        )}
        {!forgot && !signUp && (
          <button type="button" className="-mt-1 flex min-h-[44px] items-center text-xs font-semibold text-blue underline" onClick={() => showForgot(true)}>
            Quên mật khẩu?
          </button>
        )}
        {!forgot && signUp && (
          <label className="flex min-h-[44px] items-start gap-2 text-[13px] leading-5">
            <input type="checkbox" name="terms" required className="mt-0.5 h-5 w-5 shrink-0" />
            <span>
              Tôi đã đọc và đồng ý với <LegalLink index={0} /> và <LegalLink index={1} />
            </span>
          </label>
        )}
        {error && (
          <p role="alert" className="text-sm text-crimson">
            {error}
          </p>
        )}
        {notice && (
          <p role="status" className="text-sm text-[#1f6e36]">
            {notice}
          </p>
        )}
        <button type="submit" disabled={busy || !ready} className="btn-gold w-full">
          {forgot ? "Gửi link đặt lại" : signUp ? "Đăng ký" : "Đăng nhập"}
        </button>
        {forgot && (
          <button type="button" className="btn-ghost w-full" onClick={() => showForgot(false)}>
            Quay lại đăng nhập
          </button>
        )}
      </form>
      {!forgot && !signUp && (
        <div role="radiogroup" aria-labelledby="login-role-label">
          <div className="my-4 flex items-center gap-3 text-[11.5px] text-fg3">
            <span className="h-px flex-1 bg-line" />
            <span id="login-role-label">Đăng nhập với tư cách</span>
            <span className="h-px flex-1 bg-line" />
          </div>
          <div className="flex flex-col gap-[7px]">
            {ROLES.map((r) => (
              <label
                key={r.value}
                className={`flex min-h-[56px] cursor-pointer items-center gap-3 rounded-[9px] border-[1.5px] px-3 py-2.5 focus-within:outline focus-within:outline-2 focus-within:outline-goldtext ${
                  role === r.value ? "border-goldtext bg-[rgba(196,125,16,0.06)]" : "border-line"
                }`}
              >
                <input type="radio" name="login-role" value={r.value} checked={role === r.value} onChange={() => setRole(r.value)} className="sr-only" />
                <span aria-hidden className="text-xl">
                  {r.icon}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-bold">{r.name}</span>
                  <span className="block text-xs text-fg3">{r.desc}</span>
                </span>
                <span aria-hidden className="text-sm font-bold text-goldtext">
                  {role === r.value ? "✓" : ""}
                </span>
              </label>
            ))}
          </div>
        </div>
      )}
    </AuthShell>
  );
}
