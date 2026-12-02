import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ResetPasswordForm } from "@/components/ResetPasswordForm";
import { RESET_PATH } from "@/lib/password";
import { currentUser } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Đặt lại mật khẩu", robots: { index: false } };

/** Link trong email đi qua /auth/callback, đăng nhập tạm rồi tới đây. Vào thẳng khi chưa đăng nhập thì đi đăng nhập. */
export default async function ResetPasswordPage() {
  if (!(await currentUser())) redirect(`/dang-nhap?next=${encodeURIComponent(RESET_PATH)}`);
  return <ResetPasswordForm />;
}
