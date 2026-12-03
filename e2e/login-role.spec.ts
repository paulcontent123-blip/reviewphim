import { expect, test, type Page } from "@playwright/test";
import { testData } from "./data";
import { loginReady } from "./session";

type Account = { email: string; password: string };

async function submit(page: Page, { email, password }: Account, role?: "User" | "Admin") {
  await loginReady(page);
  if (role) await page.locator("label", { hasText: role === "Admin" ? "Quản lý link xem phim" : "Xem phim, review" }).click();
  await page.getByLabel("Email").fill(email);
  await page.getByLabel(/^Mật khẩu/).fill(password);
  await page.locator("form").getByRole("button", { name: "Đăng nhập" }).click();
}

test("tài khoản thường chọn User: vào trang đã định", async ({ page }) => {
  await page.goto("/dang-nhap?next=%2F");
  await submit(page, testData(), "User");
  await expect(page).toHaveURL("/");
  await expect(page.getByRole("button", { name: "Tài khoản" })).toBeVisible();
});

test("tài khoản thường chọn Admin: bị từ chối và đăng xuất", async ({ page }) => {
  await page.goto("/dang-nhap");
  await submit(page, testData(), "Admin");
  await expect(page.locator("form").getByRole("alert")).toHaveText("Tài khoản này không có quyền quản trị. Hãy chọn User.");
  await expect(page).toHaveURL("/dang-nhap");
  // Đã đăng xuất: ở trang chủ vẫn thấy nút Đăng nhập, không có nút tài khoản.
  await page.goto("/");
  await expect(page.getByRole("link", { name: "Đăng nhập", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Tài khoản" })).toHaveCount(0);
  expect((await page.goto("/admin"))?.url()).toContain("/dang-nhap");
});

test("admin chọn Admin: vào trang quản trị", async ({ page }) => {
  await page.goto("/dang-nhap");
  await submit(page, testData().admin, "Admin");
  // /admin là Dashboard quản trị (T41), không còn chuyển tiếp tới danh sách phim.
  await expect(page).toHaveURL("/admin");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Dashboard");
});

test("bị chuyển từ trang quản trị tới đăng nhập thì mặc định chọn Admin", async ({ page }) => {
  await page.goto("/admin/phim");
  await expect(page).toHaveURL(/\/dang-nhap\?next=/);
  await expect(page.getByRole("radio", { name: /Admin/ })).toBeChecked();
  await submit(page, testData().admin);
  await expect(page).toHaveURL("/admin/phim");
});
