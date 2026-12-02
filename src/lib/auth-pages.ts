/** Trang đăng nhập và đặt lại mật khẩu hiện toàn màn hình như demo v4, không có thanh đầu và chân trang (T23). */
export const AUTH_PATHS = ["/dang-nhap", "/dat-lai-mat-khau"] as const;

export const isAuthPath = (path: string | null) => path !== null && AUTH_PATHS.some((p) => path === p || path.startsWith(`${p}/`));
