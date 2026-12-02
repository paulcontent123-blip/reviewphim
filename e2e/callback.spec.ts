import { expect, test } from "@playwright/test";
import { CONFIRM_FAILED_MESSAGE, CONFIRMED_MESSAGE } from "../src/lib/auth-callback";
import { RESET_LINK_EXPIRED } from "../src/lib/password";
import { loginReady } from "./session";

// Đường đi qua email thật không tự động kiểm tra được; ở đây giả lập các lần gọi /auth/callback.
const form = (page: import("@playwright/test").Page) => page.locator("form", { has: page.locator("input[name=password]") });

test("link xác nhận email hỏng: báo riêng ở trang đăng nhập", async ({ page }) => {
  for (const path of ["/auth/callback?type=signup", "/auth/callback?type=signup&code=ma-sai", "/auth/callback?type=signup&code=x&error_code=otp_expired"]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/dang-nhap\?loi=3$/);
    await expect(form(page).getByRole("alert")).toHaveText(CONFIRM_FAILED_MESSAGE);
  }
});

test("link đặt lại mật khẩu và link thường hỏng giữ nguyên thông báo cũ", async ({ page }) => {
  await page.goto("/auth/callback?next=%2Fdat-lai-mat-khau");
  await expect(page).toHaveURL(/\/dang-nhap\?loi=2$/);
  await expect(form(page).getByRole("alert")).toHaveText(RESET_LINK_EXPIRED);
  await page.goto("/auth/callback");
  await expect(page).toHaveURL(/\/dang-nhap\?loi=1$/);
  await expect(form(page).getByRole("alert")).toHaveText("Đăng nhập không thành công, vui lòng thử lại.");
});

test("sau khi xác nhận email: trang đăng nhập hiện thông báo, tự mất khi đổi tab", async ({ page }) => {
  await page.goto("/dang-nhap?xacnhan=1");
  await loginReady(page);
  await expect(form(page).getByRole("status")).toHaveText(CONFIRMED_MESSAGE);
  await expect(form(page).getByRole("alert")).toHaveCount(0);
  await page.getByRole("group", { name: "Chọn đăng nhập hoặc đăng ký" }).getByRole("button", { name: "Đăng ký" }).click();
  await expect(page.getByRole("status")).toHaveCount(0);
});
