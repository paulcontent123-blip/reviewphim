import { expect, test } from "@playwright/test";
import { extraUser, rows, seedReview, testData } from "./data";
import { signIn } from "./session";

const admin = (page: import("@playwright/test").Page) => page.getByRole("navigation", { name: "Quản trị", exact: true });

test("dashboard: người thường nhận 404 ở /admin và /admin/nguoi-dung", async ({ page }) => {
  await signIn(page, testData(), "/");
  for (const path of ["/admin", "/admin/nguoi-dung"]) {
    expect((await page.goto(path))?.status(), path).toBe(404);
  }
});

test("dashboard: khách bị chuyển tới đăng nhập", async ({ page }) => {
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/dang-nhap\?next=%2Fadmin$/);
  // Mỗi trang quản trị tự chuyển khách tới đăng nhập kèm đúng địa chỉ quay lại.
  for (const path of ["/admin/nguoi-dung", "/admin/phim", "/admin/review"]) {
    await page.goto(path);
    expect(new URL(page.url()).pathname + new URL(page.url()).search, path).toBe(`/dang-nhap?next=${encodeURIComponent(path)}`);
  }
});

test("dashboard: thanh quản trị riêng, thẻ số thật, không còn thanh của site", async ({ page }) => {
  await signIn(page, testData().admin, "/admin");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Dashboard");
  // Thanh của site bị ẩn, thay bằng thanh quản trị.
  await expect(page.getByRole("navigation", { name: "Chính", exact: true })).toHaveCount(0);
  await expect(admin(page).getByText("ADMIN", { exact: true })).toBeVisible();
  await expect(admin(page).getByRole("link", { name: "Dashboard" })).toHaveAttribute("aria-current", "page");
  for (const name of ["Nội dung", "Người dùng", "Thư viện phim"]) await expect(admin(page).getByRole("link", { name })).not.toHaveAttribute("aria-current", "page");
  await expect(admin(page).getByRole("link", { name: "← Về site" })).toHaveAttribute("href", "/");
  await expect(admin(page).getByRole("button", { name: "Đăng xuất" })).toBeVisible();

  // Năm thẻ như demo; thẻ có số thật là liên kết, thẻ chưa có dữ liệu hiện "—".
  const cards: [string, string][] = [
    ["Người dùng", "/admin/nguoi-dung"],
    ["Review mới", "/admin/review"],
    ["Đang bị ẩn", "/admin/review?trang-thai=an"],
  ];
  for (const [label, href] of cards) await expect(page.locator(`[data-kpi="${label}"]`)).toHaveAttribute("href", href);
  for (const label of ["Lượt xem", "Doanh thu affiliate"]) await expect(page.locator(`[data-kpi="${label}"]`)).toContainText("—");

  // Phần chưa có chức năng chỉ để hiển thị: không bấm được, không có số tiền.
  await expect(admin(page).getByRole("link", { name: /Upload video|Hợp tác/ })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Upload|banner|hợp tác/i })).toHaveCount(3);
  for (const button of await page.getByRole("button", { name: /Upload|banner|hợp tác|Chọn file/i }).all()) await expect(button).toBeDisabled();
  await expect(page.getByText(/\d\s?M?\s?₫/)).toHaveCount(0);
  await expect(page.getByText("chưa phải doanh thu")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Người dùng mới đăng ký" })).toBeVisible();
});

test("dashboard: số người dùng khớp database, email chỉ hiện dạng che bớt", async ({ page }) => {
  const { runId } = testData();
  const user = await extraUser(runId, "pf5");
  await signIn(page, testData().admin, "/admin");
  const profiles = await rows<{ id: string }>("profiles?select=id");
  const card = page.locator('[data-kpi="Người dùng"]');
  const text = (await card.innerText()).replace(/\./g, "");
  expect(Number(/\d+/.exec(text)?.[0])).toBe(profiles.length);

  const table = page.getByRole("heading", { name: "Người dùng mới đăng ký" }).locator("..");
  await expect(table.getByText(/e2\*\*\*@example\.com/).first()).toBeVisible();
  // Không bao giờ có email đầy đủ trong trang.
  expect(await page.content()).not.toContain(user.email);
  expect(await page.content()).not.toContain(testData().email);
});

test("dashboard: ẩn rồi hiện lại review ngay từ bảng Review mới nhất", async ({ page }) => {
  const { runId, filmId } = testData();
  const author = await extraUser(runId, "pf6");
  const title = `Bài dashboard ${runId}`;
  const slug = await seedReview(author.id, filmId, title);
  await signIn(page, testData().admin, "/admin");

  const row = page.getByRole("row").filter({ hasText: "[E2E] Phim thử" }).filter({ has: page.getByRole("button", { name: /Ẩn bài|Hiện lại/ }) }).first();
  await expect(row).toContainText("Đang hiện");
  await row.getByRole("button", { name: "Ẩn bài" }).click();
  await expect.poll(() => rows<{ status: string }>(`reviews?select=status&slug=eq.${slug}`)).toEqual([{ status: "hidden" }]);
  await page.reload();
  const hiddenRow = page.getByRole("row").filter({ hasText: "Đang ẩn" }).first();
  await expect(hiddenRow).toBeVisible();
  await expect(page.locator('[data-kpi="Đang bị ẩn"]')).toBeVisible();

  await hiddenRow.getByRole("button", { name: "Hiện lại" }).click();
  await expect.poll(() => rows<{ status: string }>(`reviews?select=status&slug=eq.${slug}`)).toEqual([{ status: "published" }]);
});

test("người dùng: danh sách chỉ đọc, tìm theo tên, không có email đầy đủ", async ({ page }) => {
  const { runId, admin: adminUser } = testData();
  await signIn(page, adminUser, "/admin/nguoi-dung");
  await expect(admin(page).getByRole("link", { name: "Người dùng" })).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("heading", { level: 1, name: "Người dùng" })).toBeVisible();
  // Chỉ xem: không có nút đổi vai trò hay khóa.
  await expect(page.getByRole("button", { name: /vai trò|khóa|xóa/i })).toHaveCount(0);

  await page.getByRole("searchbox", { name: "Tên hiển thị" }).fill(`E2E Admin ${runId}`);
  await page.getByRole("button", { name: "Tìm" }).click();
  await expect(page).toHaveURL(/q=E2E\+Admin/);
  await expect(page.getByRole("row").filter({ hasText: `E2E Admin ${runId}` })).toHaveCount(1);
  await expect(page.getByRole("row").filter({ hasText: "Quản trị" })).toBeVisible();
  expect(await page.content()).not.toContain(adminUser.email);

  await page.getByRole("searchbox", { name: "Tên hiển thị" }).fill("zzzz không có ai tên này");
  await page.getByRole("button", { name: "Tìm" }).click();
  await expect(page.getByText("Không có người dùng nào.")).toBeVisible();
});

test("dashboard và người dùng: 360px không tràn ngang", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await signIn(page, testData().admin, "/admin");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  const link = admin(page).getByRole("link", { name: "Người dùng" });
  expect((await link.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  await page.goto("/admin/nguoi-dung");
  await expect(page.getByRole("heading", { level: 1, name: "Người dùng" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});
