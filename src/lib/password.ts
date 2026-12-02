/** Đặt lại mật khẩu (Q9, quyết định tạm của người phát triển). */
export const PASSWORD_MIN = 8;
export const RESET_PATH = "/dat-lai-mat-khau";

/** Luôn cùng một câu, dù email có tài khoản hay không, để không lộ email nào đã đăng ký. */
export const RESET_SENT_MESSAGE = "Nếu email này đã đăng ký, link đặt lại mật khẩu đã được gửi. Hãy kiểm tra cả thư rác.";
export const RESET_LINK_EXPIRED = "Link đặt lại mật khẩu đã hết hạn hoặc đã dùng. Hãy yêu cầu link mới.";

/** Lỗi trả về khi đặt mật khẩu mới, theo mã của Supabase Auth. */
export const PASSWORD_ERRORS: Record<string, string> = {
  same_password: "Mật khẩu mới phải khác mật khẩu cũ.",
  weak_password: "Mật khẩu quá yếu.",
  session_not_found: RESET_LINK_EXPIRED,
  over_request_rate_limit: "Thao tác quá nhiều lần, hãy thử lại sau.",
};

/** Đếm ký tự chứ không đếm byte, như ô mật khẩu khi đăng ký. */
export function newPasswordError(password: string, confirm: string): string | null {
  if ([...password].length < PASSWORD_MIN) return `Mật khẩu phải từ ${PASSWORD_MIN} ký tự.`;
  if (password !== confirm) return "Hai mật khẩu chưa giống nhau.";
  return null;
}

/** Địa chỉ quay lại sau đăng nhập có phải trang đặt lại mật khẩu (kèm hoặc không kèm tham số). */
export const isResetPath = (next: string) => next.split("?")[0] === RESET_PATH;
