import { expect, test } from "@playwright/test";
import { RESET_PATH, RESET_SENT_MESSAGE } from "../src/lib/password";
import { testData } from "./data";
import { loginReady, openAccountMenu, signIn } from "./session";

test("quên mật khẩu: thông báo như nhau dù email không có tài khoản", async ({ page }) => {
  await page.goto("/dang-nhap");
  await loginReady(page);
  await page.getByRole("button", { name: "Quên mật khẩu?" }).click();
  await expect(page.getByRole("heading", { name: "Quên mật khẩu" })).toBeVisible();
  await expect(page.getByLabel(/^Mật khẩu/)).toHaveCount(0);
  await page.getByLabel("Email").fill(`khong-co-${testData().runId}@example.com`);
  await page.getByRole("button", { name: "Gửi link đặt lại" }).click();
  await expect(page.locator("form").getByRole("status")).toHaveText(RESET_SENT_MESSAGE);
  await page.getByRole("button", { name: "Quay lại đăng nhập" }).click();
  await expect(page.getByRole("heading", { name: "Đăng nhập" })).toBeVisible();
});

test("vào trang đặt lại mật khẩu khi chưa đăng nhập thì được chuyển tới đăng nhập", async ({ page }) => {
  await page.goto(RESET_PATH);
  await expect(page).toHaveURL(new RegExp(`/dang-nhap\\?next=${encodeURIComponent(RESET_PATH)}`));
});

test("đặt mật khẩu mới rồi đăng nhập lại bằng mật khẩu mới", async ({ page }) => {
  const { reset, runId } = testData();
  const fresh = `Mat-khau-moi-${runId}`;
  await signIn(page, reset, RESET_PATH);
  await expect(page.getByRole("heading", { name: "Đặt lại mật khẩu" })).toBeVisible();
  // Nút chỉ bấm được khi script đã chạy; mật khẩu không bao giờ nằm trên địa chỉ.
  const submit = page.getByRole("button", { name: "Đổi mật khẩu" });
  await expect(submit).toBeEnabled();
  await page.getByLabel(/^Mật khẩu mới/).fill(fresh);
  await page.getByLabel(/^Nhập lại/).fill(`${fresh}-khac`);
  await submit.click();
  await expect(page.locator("form").getByRole("alert")).toHaveText("Hai mật khẩu chưa giống nhau.");
  await page.getByLabel(/^Nhập lại/).fill(fresh);
  await submit.click();
  await expect(page.locator("form").getByRole("status")).toContainText("Đã đổi mật khẩu");
  await expect(page).toHaveURL("/");
  await expect(page).not.toHaveURL(new RegExp(fresh));

  await openAccountMenu(page);
  await page.getByRole("menuitem", { name: "Đăng xuất" }).click();
  await expect(page.getByRole("link", { name: "Đăng nhập", exact: true })).toBeVisible();
  // Đăng nhập lại bằng mật khẩu mới.
  await signIn(page, { email: reset.email, password: fresh }, "/");
});
