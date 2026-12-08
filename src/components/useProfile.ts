"use client";

import useSWR from "swr";
import { browserClient } from "@/lib/supabase/browser";
import type { SessionUser } from "@/store/auth";

/**
 * Tên hiển thị và quyền admin của người đang đăng nhập, chỉ để vẽ giao diện (menu tài khoản, nút "Đăng bài").
 * Quyền thật do server và database kiểm tra. Cùng khóa SWR nên các nơi dùng chung một lần tải.
 */
export function useProfile(user: SessionUser | null | undefined) {
  const { data } = useSWR(user ? ["profile", user.id] : null, async ([, id]) => {
    const { data } = await browserClient()!.from("profiles").select("display_name, role").eq("id", id).maybeSingle();
    return { name: (data?.display_name as string | null) ?? null, isAdmin: data?.role === "admin" };
  });
  return data;
}
