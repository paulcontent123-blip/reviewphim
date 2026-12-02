import { expect, type Page } from "@playwright/test";
import { isAuthPath } from "../src/lib/auth-pages";

/** Nút gửi form chỉ bật sau khi JavaScript chạy; bấm sớm hơn thì form gửi kiểu HTML thuần. */
export async function loginReady(page: Page) {
  await expect(page.locator("form button[type=submit]")).toBeEnabled();
}

export async function signIn(page: Page, { email, password }: { email: string; password: string }, next: string) {
  await page.goto(`/dang-nhap?next=${encodeURIComponent(next)}`);
  await loginReady(page);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel(/^Mật khẩu/).fill(password);
  await page.locator("form").getByRole("button", { name: "Đăng nhập" }).click();
  await expect(page).toHaveURL(next);
  // Trang đăng nhập và đặt lại mật khẩu không có thanh đầu nên không có nút Đăng xuất.
  if (!isAuthPath(new URL(next, "http://x").pathname)) await expect(page.getByRole("button", { name: "Đăng xuất" })).toBeVisible();
}
