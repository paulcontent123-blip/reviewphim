import { expect, test } from "@playwright/test";
import { loginReady } from "./session";

test("chuyển giữa đăng nhập và đăng ký, lỗi cũ được xóa", async ({ page }) => {
  await page.goto("/dang-nhap");
  await loginReady(page);
  const choose = page.getByRole("group", { name: "Chọn đăng nhập hoặc đăng ký" });
  const form = page.locator("form", { has: page.locator("input[name=password]") });
  await expect(choose.getByRole("button", { name: "Đăng nhập" })).toHaveAttribute("aria-pressed", "true");

  // Sai mật khẩu chỉ đọc, không tạo dữ liệu.
  await page.getByLabel("Email").fill("khong-ton-tai@example.com");
  await page.getByLabel(/^Mật khẩu/).fill("mat-khau-sai-123");
  await form.getByRole("button", { name: "Đăng nhập" }).click();
  await expect(form.getByRole("alert")).toHaveText("Email hoặc mật khẩu không đúng.");

  await choose.getByRole("button", { name: "Đăng ký" }).click();
  await expect(choose.getByRole("button", { name: "Đăng ký" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("heading", { level: 1, name: "Tạo tài khoản" })).toBeVisible();
  await expect(form.getByRole("button", { name: "Đăng ký" })).toBeVisible();
  await expect(form.getByRole("alert")).toHaveCount(0);

  await choose.getByRole("button", { name: "Đăng nhập" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Đăng nhập" })).toBeVisible();
});

test("đăng ký phải tick đồng ý điều khoản; thời điểm đồng ý được gửi kèm", async ({ page }) => {
  // Không tạo tài khoản thật: chặn yêu cầu đăng ký, đọc nội dung gửi đi rồi trả lỗi giả.
  const sent: { email?: string; data?: { terms_accepted_at?: string } }[] = [];
  await page.route("**/auth/v1/signup**", async (route) => {
    sent.push(route.request().postDataJSON());
    await route.fulfill({ status: 422, contentType: "application/json", body: JSON.stringify({ code: 422, error_code: "weak_password", msg: "giả" }) });
  });
  await page.goto("/dang-nhap");
  await loginReady(page);
  const form = page.locator("form", { has: page.locator("input[name=password]") });
  const terms = page.getByLabel(/^Tôi đã đọc và đồng ý/);
  // Tab đăng nhập không có ô tick.
  await expect(terms).toHaveCount(0);

  await page.getByRole("group", { name: "Chọn đăng nhập hoặc đăng ký" }).getByRole("button", { name: "Đăng ký" }).click();
  await expect(terms).toBeVisible();
  await expect(page.getByRole("link", { name: "Điều khoản sử dụng" }).first()).toHaveAttribute("href", "/dieu-khoan");
  await expect(page.getByRole("link", { name: "Chính sách bảo mật" }).first()).toHaveAttribute("href", "/chinh-sach-bao-mat");
  await page.getByLabel("Email").fill("dang-ky-thu@example.com");
  await page.getByLabel(/^Mật khẩu/).fill("mat-khau-thu-123");

  // Chưa tick: trình duyệt chặn, không có yêu cầu nào gửi đi.
  await form.getByRole("button", { name: "Đăng ký" }).click();
  expect(await terms.evaluate((el: HTMLInputElement) => el.validity.valid)).toBe(false);
  expect(sent).toHaveLength(0);

  await terms.check();
  await form.getByRole("button", { name: "Đăng ký" }).click();
  await expect(form.getByRole("alert")).toHaveText("Mật khẩu quá yếu.");
  expect(sent).toHaveLength(1);
  expect(Date.parse(sent[0].data?.terms_accepted_at ?? "")).toBeGreaterThan(Date.now() - 60_000);
});

test("không còn đăng nhập Google; nhóm chọn vai trò chỉ có ở tab đăng nhập", async ({ page }) => {
  await page.goto("/dang-nhap");
  await loginReady(page);
  await expect(page.getByText("Google")).toHaveCount(0);
  const roles = page.getByRole("radiogroup", { name: "Đăng nhập với tư cách" });
  await expect(roles).toBeVisible();
  await expect(roles.getByRole("radio", { name: /User/ })).toBeChecked();
  await expect(roles.getByRole("radio", { name: /Admin/ })).not.toBeChecked();

  await page.getByRole("group", { name: "Chọn đăng nhập hoặc đăng ký" }).getByRole("button", { name: "Đăng ký" }).click();
  await expect(roles).toHaveCount(0);
  await page.getByRole("group", { name: "Chọn đăng nhập hoặc đăng ký" }).getByRole("button", { name: "Đăng nhập" }).click();
  await page.getByRole("button", { name: "Quên mật khẩu?" }).click();
  await expect(roles).toHaveCount(0);
});
