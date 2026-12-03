"use client";

import { usePathname } from "next/navigation";
import { hidesSiteChrome } from "@/lib/auth-pages";

/**
 * Ẩn thanh đầu và chân trang ở trang đăng nhập và trang quản trị (trang quản trị có thanh riêng, T41). Layout là server component nên không biết đường dẫn;
 * usePathname có sẵn cả lúc dựng trên máy chủ nên không nhấp nháy khi tải trang.
 */
export function HideOnAuthPages({ children }: { children: React.ReactNode }) {
  return hidesSiteChrome(usePathname()) ? null : children;
}
