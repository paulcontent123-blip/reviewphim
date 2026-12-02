/**
 * Trang pháp lý (T10). Văn bản là bản nháp cho tới khi bạn đổi LEGAL_APPROVED thành true.
 * Chưa duyệt: trang có dải "Bản nháp", noindex và không có trong sitemap.
 */
export const LEGAL_APPROVED = false;
export const LEGAL_UPDATED = "02/12/2026";

/** Chỗ còn trống, hiện nguyên văn trong trang để không ai bỏ sót. */
export const LEGAL_OPERATOR = "[CẦN ĐIỀN: tên đơn vị hoặc cá nhân vận hành]";
export const LEGAL_EMAIL = "[CẦN ĐIỀN: email liên hệ]";

export const LEGAL_PAGES = [
  { path: "/dieu-khoan", title: "Điều khoản sử dụng" },
  { path: "/chinh-sach-bao-mat", title: "Chính sách bảo mật" },
] as const;

export const legalRobots = (approved: boolean = LEGAL_APPROVED) => (approved ? undefined : { index: false, follow: false });

export const legalSitemapPaths = (approved: boolean = LEGAL_APPROVED): string[] => (approved ? LEGAL_PAGES.map((p) => p.path) : []);
