/** Trang đăng nhập và đặt lại mật khẩu hiện toàn màn hình như demo v4, không có thanh đầu và chân trang (T23). */
export const AUTH_PATHS = ["/dang-nhap", "/dat-lai-mat-khau"] as const;

/** Trang quản trị có thanh riêng (T41) nên không dùng thanh đầu và chân trang của site. */
export const isAdminPath = (path: string | null) => path !== null && (path === "/admin" || path.startsWith("/admin/"));

/** Trang cá nhân có thanh riêng theo demo v4 (T52) nên không dùng thanh đầu và chân trang của site. */
export const isProfilePath = (path: string | null) => path !== null && (path === "/ca-nhan" || path.startsWith("/ca-nhan/"));

/** Trang không hiện thanh đầu và chân trang của site: đăng nhập, đặt lại mật khẩu, quản trị, trang cá nhân. */
export const hidesSiteChrome = (path: string | null) => isAuthPath(path) || isAdminPath(path) || isProfilePath(path);

export const isAuthPath = (path: string | null) => path !== null && AUTH_PATHS.some((p) => path === p || path.startsWith(`${p}/`));
