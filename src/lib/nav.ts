export interface NavItem {
  href: string;
  label: string;
  /** Chỉ đúng đường dẫn này mới tô nổi (Trang chủ). */
  exact?: boolean;
  /** Mục chưa có chức năng thật, chỉ hiện ở máy local và bản xem trước (T28). */
  demoOnly?: boolean;
  /** Mục demoOnly vẫn hiện ở bản thật khi điều kiện này đúng (tin tức: đã có bài đang công khai). */
  liveWhen?: "news" | "community";
}

/**
 * Mục menu theo thứ tự của demo, chỉ gồm mục có trang thật. Lịch chiếu, Watch Party, Hợp tác
 * chưa có chức năng (T35): khi có thì thêm vào đây.
 */
const ITEMS: NavItem[] = [
  { href: "/", label: "Trang chủ", exact: true },
  { href: "/tin-tuc", label: "Tin tức", demoOnly: true, liveWhen: "news" },
  { href: "/review", label: "Review" },
  { href: "/cong-dong", label: "Cộng đồng", demoOnly: true, liveWhen: "community" },
  { href: "/watchlist", label: "Watchlist" },
];

/** newsOn: công tắc tin tức (T54); tắt thì ẩn mục Tin tức cả ở bản xem trước. */
export const navItems = (showDemo: boolean, hasNews = false, hasCommunity = false, newsOn = true): NavItem[] =>
  ITEMS.filter((i) => (newsOn || i.liveWhen !== "news") && (showDemo || !i.demoOnly || (i.liveWhen === "news" && hasNews) || (i.liveWhen === "community" && hasCommunity)));

/** Chữ cái đầu viết hoa cho ảnh tròn của tài khoản: tên hiển thị, thiếu thì email, thiếu cả hai thì "?". */
export function avatarLetter(displayName: string | null | undefined, email: string | null | undefined): string {
  const source = displayName?.trim() || email?.trim();
  return source ? [...source][0].toUpperCase() : "?";
}
