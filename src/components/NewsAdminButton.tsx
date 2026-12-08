"use client";

import Link from "next/link";
import { useAuth } from "@/store/auth";
import { useProfile } from "./useProfile";

/** Nút "+ Đăng bài" ở trang Tin tức, chỉ hiện với admin (demo v4). Quyền thật do database ép. */
export function NewsAdminButton() {
  const user = useAuth((s) => s.user);
  const profile = useProfile(user);
  if (!profile?.isAdmin) return null;
  return (
    <Link href="/admin/tin-tuc/moi" prefetch={false} className="btn-gold">
      + Đăng bài
    </Link>
  );
}
