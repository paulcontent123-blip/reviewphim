import { isResetPath } from "@/lib/password";

export const CONFIRMED_MESSAGE = "Đã xác nhận email. Hãy đăng nhập.";
export const CONFIRM_FAILED_MESSAGE =
  "Link xác nhận không dùng được ở đây (hết hạn, đã dùng hoặc mở ở thiết bị khác). Nếu bạn đã bấm link trong email, tài khoản có thể đã được xác nhận: hãy thử đăng nhập.";

/**
 * Bấm link trong email xong đi đâu (T25). Chỉ báo "đã xác nhận" khi đổi mã thành công; xác nhận email xong thì
 * đăng xuất để người dùng tự đăng nhập, vì trang đăng nhập tự chuyển đi nơi khác nếu đang có phiên.
 * loi=1 đăng nhập không thành công, loi=2 link đặt lại mật khẩu hỏng, loi=3 link xác nhận email không dùng được.
 */
export function callbackDestination({ type, next, exchanged }: { type: string | null; next: string; exchanged: boolean }): {
  to: string;
  signOut: boolean;
} {
  if (type === "signup") return exchanged ? { to: "/dang-nhap?xacnhan=1", signOut: true } : { to: "/dang-nhap?loi=3", signOut: false };
  if (exchanged) return { to: next, signOut: false };
  return { to: `/dang-nhap?loi=${isResetPath(next) ? 2 : 1}`, signOut: false };
}
