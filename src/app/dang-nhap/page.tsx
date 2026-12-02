import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/LoginForm";
import { CONFIRM_FAILED_MESSAGE, CONFIRMED_MESSAGE } from "@/lib/auth-callback";
import { RESET_LINK_EXPIRED } from "@/lib/password";
import { currentUser } from "@/lib/supabase/server";
import { safeNext } from "@/lib/text";

export const metadata: Metadata = { title: "Đăng nhập", robots: { index: false } };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string | string[]; loi?: string; xacnhan?: string }> }) {
  const { next: back, loi, xacnhan } = await searchParams;
  const next = safeNext(Array.isArray(back) ? back[0] : back);
  if (await currentUser()) redirect(next);
  const failures: Record<string, string> = { "2": RESET_LINK_EXPIRED, "3": CONFIRM_FAILED_MESSAGE };
  const initialError = loi ? (failures[loi] ?? "Đăng nhập không thành công, vui lòng thử lại.") : undefined;
  return <LoginForm next={next} initialError={initialError} initialNotice={xacnhan === "1" ? CONFIRMED_MESSAGE : undefined} />;
}
