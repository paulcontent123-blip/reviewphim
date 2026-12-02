/**
 * Chọn "đăng nhập với tư cách" User hoặc Admin (T24). Chỉ quyết định đăng nhập xong đi đâu;
 * quyền vào trang quản trị vẫn do server (requireAdmin) và database quyết định.
 */
export type LoginRole = "user" | "admin";

const isAdminPath = (path: string) => {
  const clean = path.split(/[?#]/)[0];
  return clean === "/admin" || clean.startsWith("/admin/");
};

/** Bị chuyển từ trang quản trị tới đăng nhập thì mặc định chọn Admin. */
export const defaultRole = (next: string): LoginRole => (isAdminPath(next) ? "admin" : "user");

export const loginDestination = (role: LoginRole, next: string): string =>
  role === "admin" ? (isAdminPath(next) ? next : "/admin") : next;
