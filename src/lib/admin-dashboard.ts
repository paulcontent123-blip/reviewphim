import { formatDate } from "./text";

/** Mục thanh quản trị theo thứ tự của demo (T46). `soon`: chưa có chức năng, hiện mờ và không bấm được. */
export const ADMIN_NAV: ({ label: string; href: string; soon?: never } | { label: string; soon: true; href?: never })[] = [
  { href: "/admin", label: "Dashboard" },
  { href: "/admin/review", label: "Nội dung" },
  { href: "/admin/tin-tuc", label: "Tin tức" },
  { href: "/admin/bai-viet", label: "Bài cộng đồng" },
  { href: "/admin/nguoi-dung", label: "Người dùng" },
  { href: "/admin/phim", label: "Thư viện phim" },
  { label: "Upload video", soon: true },
  { label: "Hợp tác", soon: true },
  { href: "/admin/analytics", label: "Analytics" },
  { href: "/admin/cai-dat", label: "Cài đặt" },
];

/** Dashboard chỉ đúng /admin; mục khác gồm cả trang con. */
export function adminNavActive(path: string, href: string): boolean {
  return href === "/admin" ? path === href : path === href || path.startsWith(`${href}/`);
}

/** Số có dấu chấm ngăn nghìn; giá trị lạ về 0. Database trả bigint dạng chuỗi nên nhận cả chuỗi. */
export function formatCount(value: number | string | null | undefined): string {
  const n = Number(value);
  return Number.isFinite(n) ? n.toLocaleString("vi-VN") : "0";
}

/** "Vừa xong", "5 phút trước", "3 giờ trước", "2 ngày trước", quá 7 ngày thì hiện ngày. */
export function relativeTime(iso: string, now = Date.now()): string {
  const seconds = Math.floor((now - Date.parse(iso)) / 1000);
  if (seconds < 60) return "Vừa xong";
  if (seconds < 3600) return `${Math.floor(seconds / 60)} phút trước`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)} giờ trước`;
  if (seconds < 7 * 86400) return `${Math.floor(seconds / 86400)} ngày trước`;
  return formatDate(iso);
}
