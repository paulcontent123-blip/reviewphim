import { expect, type Page } from "@playwright/test";
import { hidesSiteChrome } from "../src/lib/auth-pages";

/** Nút gửi form chỉ bật sau khi JavaScript chạy; bấm sớm hơn thì form gửi kiểu HTML thuần. */
export async function loginReady(page: Page) {
  await expect(page.locator("form button[type=submit]")).toBeEnabled();
}

/** Mở menu tài khoản trên thanh đầu (đã đăng nhập). */
export async function openAccountMenu(page: Page) {
  const button = page.getByRole("button", { name: "Tài khoản" });
  await button.click();
  await expect(button).toHaveAttribute("aria-expanded", "true");
}

export async function signIn(page: Page, { email, password }: { email: string; password: string }, next: string) {
  await page.goto(`/dang-nhap?next=${encodeURIComponent(next)}`);
  await loginReady(page);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel(/^Mật khẩu/).fill(password);
  await page.locator("form").getByRole("button", { name: "Đăng nhập" }).click();
  await expect(page).toHaveURL(next);
  // Trang đăng nhập, đặt lại mật khẩu và quản trị không có thanh đầu của site nên không có nút tài khoản.
  if (!hidesSiteChrome(new URL(next, "http://x").pathname)) await expect(page.getByRole("button", { name: "Tài khoản" })).toBeVisible();
}
