"use client";

import { useRouter } from "next/navigation";
import { browserClient } from "@/lib/supabase/browser";

/** Nút Đăng xuất ở trang cá nhân; trang cần đăng nhập nên sau đó tự chuyển tới trang đăng nhập. */
export function SignOutButton({ className = "btn-ghost" }: { className?: string }) {
  const router = useRouter();
  return (
    <button
      type="button"
      className={className}
      onClick={async () => {
        await browserClient()?.auth.signOut();
        router.refresh();
      }}
    >
      Đăng xuất
    </button>
  );
}
