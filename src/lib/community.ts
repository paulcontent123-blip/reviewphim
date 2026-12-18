/** Trang Cộng đồng (T40): các hàm thuần, dùng chung cho server, giao diện và test. */

export const POST_MIN = 3;
export const POST_MAX = 1000;
export const POSTS_PER_PAGE = 20;
export const POSTS_PER_HOUR = 5;

export const POST_OFF_MESSAGE = "Đăng bài và bấm thích đang tạm tắt.";

export const COMMUNITY_MENU = [
  { muc: "tat-ca", label: "Tất cả", icon: "🏠" },
  { muc: "review", label: "Review", icon: "✍️" },
  { muc: "trending", label: "Trending", icon: "🔥" },
  { muc: "thao-luan", label: "Thảo luận", icon: "💬" },
  { muc: "spoiler", label: "Spoiler zone", icon: "🚨" },
] as const;

export type CommunityMuc = (typeof COMMUNITY_MENU)[number]["muc"];

/** `?muc=` lạ hoặc thiếu thì về "Tất cả". */
export function parseMuc(value: string | string[] | undefined): CommunityMuc {
  const v = Array.isArray(value) ? value[0] : value;
  return COMMUNITY_MENU.find((m) => m.muc === v)?.muc ?? "tat-ca";
}

/** `?tag=` hợp lệ: 2 đến 30 ký tự a-z, 0-9, gạch dưới (bỏ dấu # đầu, không phân biệt hoa thường); không hợp lệ thì null. */
export function parseTag(value: string | string[] | undefined): string | null {
  const v = (Array.isArray(value) ? value[0] : value)?.trim().replace(/^#/, "").toLowerCase();
  return v && /^[a-z0-9_]{2,30}$/.test(v) ? v : null;
}

/** `?before=` là mốc thời gian của bài cuối trang trước; sai định dạng thì bỏ qua. */
export function parseBefore(value: string | string[] | undefined): string | null {
  const v = Array.isArray(value) ? value[0] : value;
  if (!v || !/^\d{4}-\d{2}-\d{2}T[\d:.]+(?:Z|[+-]\d{2}:?\d{2})$/.test(v)) return null;
  const t = Date.parse(v);
  return Number.isNaN(t) ? null : new Date(t).toISOString();
}

export interface PostPart {
  text: string;
  /** Có thì đoạn này là hashtag (đã viết thường, không có dấu #). */
  tag?: string;
}

// Giống luật tính hashtag trong database (0014): đứng sau đầu dòng hoặc ký tự không phải chữ, số, _, #.
const HASHTAG = /(^|[^A-Za-z0-9_#])#([A-Za-z0-9_]{2,30})(?![A-Za-z0-9_])/g;

/** Tách nội dung bài thành đoạn chữ và hashtag để vẽ hashtag thành liên kết. */
export function splitHashtags(body: string): PostPart[] {
  const parts: PostPart[] = [];
  let last = 0;
  for (const m of body.matchAll(HASHTAG)) {
    const start = m.index + m[1].length;
    if (start > last) parts.push({ text: body.slice(last, start) });
    parts.push({ text: `#${m[2]}`, tag: m[2].toLowerCase() });
    last = start + m[2].length + 1;
  }
  if (last < body.length) parts.push({ text: body.slice(last) });
  return parts;
}

/** Địa chỉ trang Cộng đồng giữ các bộ lọc; giá trị mặc định thì bỏ khỏi địa chỉ. */
export function communityHref({ muc, tag, phim, before }: { muc?: CommunityMuc; tag?: string | null; phim?: string | null; before?: string | null } = {}): string {
  const p = new URLSearchParams();
  if (muc && muc !== "tat-ca") p.set("muc", muc);
  if (tag) p.set("tag", tag);
  if (phim) p.set("phim", phim);
  if (before) p.set("before", before);
  return p.size ? `/cong-dong?${p}` : "/cong-dong";
}

export const REPORT_NOTE_MAX = 300;
export const REPORTS_PER_HOUR = 10;

/** Lý do báo cáo bài (mã khớp ràng buộc của bảng post_reports, migration 0016). */
export const REPORT_REASONS = [
  { code: "spam", label: "Spam hoặc quảng cáo" },
  { code: "harass", label: "Xúc phạm hoặc quấy rối" },
  { code: "spoiler", label: "Tiết lộ nội dung phim mà không đánh dấu Spoiler" },
  { code: "inappropriate", label: "Nội dung không phù hợp" },
  { code: "other", label: "Lý do khác" },
] as const;

export type ReportReason = (typeof REPORT_REASONS)[number]["code"];

export const isReportReason = (v: unknown): v is ReportReason => REPORT_REASONS.some((r) => r.code === v);
export const reportReasonLabel = (code: string) => REPORT_REASONS.find((r) => r.code === code)?.label ?? code;

/** Thông báo cho người dùng từ lỗi database khi báo cáo bài. */
export function reportErrorMessage(error: { code?: string; message: string }): string {
  if (error.code === "23505") return "Bạn đã báo cáo bài này rồi.";
  if (error.message.includes("report_own_post")) return "Bạn không thể báo cáo bài của chính mình.";
  if (error.message.includes("report_post_unavailable")) return "Bài này không còn hiển thị nên không báo cáo được.";
  if (error.message.includes("report_rate_limit")) return `Bạn đã báo cáo ${REPORTS_PER_HOUR} bài trong một giờ qua. Hãy quay lại sau.`;
  return "Không gửi được báo cáo, vui lòng thử lại.";
}

/** Thông báo cho người dùng từ lỗi database khi đăng bài. */
export function postErrorMessage(message: string): string {
  if (message.includes("post_needs_display_name")) return "Bạn cần đặt tên hiển thị trước khi đăng bài. Hãy đặt tên ở trang cá nhân.";
  if (message.includes("post_no_links")) return "Bài đăng chưa cho phép chèn liên kết.";
  if (message.includes("post_rate_limit")) return `Bạn đã đăng ${POSTS_PER_HOUR} bài trong một giờ qua. Hãy quay lại sau.`;
  if (message.includes("post_image_invalid")) return "Ảnh không hợp lệ hoặc chưa tải lên xong. Hãy thêm lại ảnh.";
  if (message.includes("posts_images_max")) return "Mỗi bài tối đa 3 ảnh.";
  if (message.includes("row-level security")) return POST_OFF_MESSAGE;
  return "Không đăng được, vui lòng thử lại.";
}
