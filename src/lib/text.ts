/** Bỏ dấu tiếng Việt, khớp với hàm SQL vn_unaccent. */
export function unaccent(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase();
}

export function slugify(s: string): string {
  return unaccent(s)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Bỏ ký hiệu Markdown và cắt gọn cho đoạn trích, meta description. */
export function excerpt(markdown: string, max = 160): string {
  const plain = markdown
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[*_`>#~]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (plain.length <= max) return plain;
  const cut = plain.slice(0, max - 1);
  return cut.slice(0, Math.max(cut.lastIndexOf(" "), 1)) + "…";
}

/** Tên gốc của phim, chỉ trả về khi khác tên đang hiển thị (không tính hoa thường, khoảng trắng thừa). */
export function otherTitle(title: string, original: string | null): string | null {
  const key = (s: string) => s.normalize("NFC").replace(/\s+/g, " ").trim().toLowerCase();
  return original && key(original) && key(original) !== key(title) ? original : null;
}

/** Ảnh poster TMDB cỡ nhỏ cho chỗ hiển thị hẹp; ảnh nguồn khác giữ nguyên. */
export const smallPoster = (url: string | null) => url?.replace("/t/p/w500/", "/t/p/w185/") ?? null;

/** Ảnh nền cỡ vừa cho ảnh bìa thẻ review; ảnh gốc w1280 quá nặng cho thẻ nhỏ. */
export const smallBackdrop = (url: string | null) => url?.replace("/t/p/w1280/", "/t/p/w780/") ?? null;

/** Chữ cái đầu của hai từ đầu trong tên, cho ảnh đại diện tạm. */
export function initials(name: string): string {
  const letters = name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => [...word][0].toUpperCase());
  return letters.join("") || "?";
}

/** Phần trăm hàng 5 sao được tô theo điểm thang 10. */
export const starFill = (score: number) => Math.min(Math.max(score * 10, 0), 100);

/** Chỉ cho phép quay về đường dẫn nội bộ sau đăng nhập. */
export function safeNext(next: string | null | undefined): string {
  if (!next || !next.startsWith("/") || /^\/[/\\]/.test(next) || /[\u0000-\u001f\\]/.test(next)) return "/";
  return next;
}

/** Lấy id video YouTube; chuỗi lạ trả về null. */
export function youtubeId(url: string | null): string | null {
  const m = url?.match(/^https:\/\/(?:www\.)?(?:youtube\.com\/(?:watch\?v=|embed\/)|youtu\.be\/)([\w-]{11})/);
  return m ? m[1] : null;
}

export function formatDate(iso: string): string {
  return new Intl.DateTimeFormat("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" }).format(new Date(iso));
}

export const isUuid = (s: string) => /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(s);

/** Ngày giờ theo giờ Việt Nam, ví dụ "03/12/2026 14:05" (ghép từng phần để thứ tự không đổi theo phiên bản trình duyệt). */
export function formatDateTime(iso: string): string {
  const parts = new Intl.DateTimeFormat("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(new Date(iso));
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  const hour = get("hour") === "24" ? "00" : get("hour");
  return `${get("day")}/${get("month")}/${get("year")} ${hour}:${get("minute")}`;
}
