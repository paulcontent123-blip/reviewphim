/** Khối "Đối tác & Hợp tác" ở trang chủ và trang /hop-tac (T53). Không có số liệu, bảng giá hay logo bên thứ ba. */

/** Loại đối tác, hiện thành các ô chữ ở khối trang chủ. */
export const PARTNER_TYPES = ["Rạp chiếu", "Nền tảng streaming", "Nhà phát hành", "Brand", "Creator", "Trường ĐH"] as const;

/** Hình thức hợp tác ở trang /hop-tac. */
export const PARTNER_FORMS = [
  { icon: "🎬", title: "Nhà sản xuất và phát hành", text: "Giới thiệu phim sắp ra mắt, bài review, tin tức và liên kết đặt vé tới từng phim." },
  { icon: "📺", title: "Nền tảng streaming", text: "Liên kết xem phim hợp pháp tới từng phim, hiển thị nền tảng của bạn ở trang phim." },
  { icon: "🎟️", title: "Rạp chiếu", text: "Liên kết đặt vé theo từng phim và thông tin các phim đang chiếu." },
  { icon: "📣", title: "Brand và quảng cáo", text: "Nội dung tài trợ gắn với phim và các chủ đề điện ảnh." },
  { icon: "✍️", title: "Creator và reviewer", text: "Viết review, chia sẻ cảm nhận và trao đổi cùng cộng đồng người xem phim." },
  { icon: "🎓", title: "Trường đại học và tổ chức", text: "Hoạt động chiếu phim, thảo luận và nghiên cứu về điện ảnh." },
] as const;

const EMAIL = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/;

/**
 * Email liên hệ hợp tác, đặt ở biến NEXT_PUBLIC_PARTNER_EMAIL (một chỗ duy nhất). Thiếu hoặc sai định dạng thì null:
 * bản thật không hiện khối và trang /hop-tac.
 */
export function partnerEmail(raw: string | undefined = process.env.NEXT_PUBLIC_PARTNER_EMAIL): string | null {
  const v = raw?.trim();
  return v && v.length <= 254 && EMAIL.test(v) ? v : null;
}

export const partnerMailto = (email: string, subject = "Đề xuất hợp tác ReviewPhim.vn") => `mailto:${email}?subject=${encodeURIComponent(subject)}`;

/** Khối chỉ hiện ở bản thật khi đã có email; bản local và bản xem trước luôn hiện để xem giao diện. */
export const showPartner = (email: string | null, demo: boolean) => Boolean(email) || demo;
