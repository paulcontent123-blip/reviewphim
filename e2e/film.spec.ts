import { expect, test } from "@playwright/test";
import { testData } from "./data";

test("trang phim: đầu trang tràn rộng, có Xem Phim khi có link, ẩn Trailer khi không có", async ({ page }) => {
  const { filmSlug, optionId } = testData();
  await page.goto(`/phim/${filmSlug}`);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("[E2E] Phim thử");
  await expect(page.locator("section").first().getByText(/Chưa có đánh giá|\d+ đánh giá/)).toBeVisible();
  await expect(page.getByRole("link", { name: "▷ Trailer" })).toHaveCount(0);
  const xem = page.getByRole("link", { name: "▶ Xem Phim" });
  await expect(xem).toHaveAttribute("href", "#xem-o-dau");
  await expect(page.locator("#xem-o-dau a").first()).toHaveAttribute("href", `/go/${optionId}`);
  await expect(page.locator("#xem-o-dau a").first()).toHaveAttribute("rel", "sponsored nofollow noopener");
  // Đầu trang tràn hết chiều rộng cửa sổ.
  const hero = await page.locator("section").first().boundingBox();
  expect(hero?.width).toBe(page.viewportSize()?.width);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  // Phim thiếu dữ liệu: các thẻ không có dữ liệu thì ẩn.
  await expect(page.getByRole("heading", { name: "Diễn viên" })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Trailer" })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Đánh giá cộng đồng" })).toBeVisible();
});

test("trang phim: nút Chia sẻ sao chép đúng địa chỉ trang", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto(`/phim/${testData().filmSlug}`);
  await page.getByRole("button", { name: "Chia sẻ" }).first().click();
  await expect(page.getByRole("status").filter({ hasText: "Đã sao chép link" })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(page.url());
});

test("trang phim: nút Chia sẻ báo lỗi gọn khi không có quyền clipboard", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", { value: { writeText: () => Promise.reject(new Error("denied")) } });
  });
  await page.goto(`/phim/${testData().filmSlug}`);
  await page.getByRole("button", { name: "Chia sẻ" }).first().click();
  await expect(page.getByRole("status").filter({ hasText: "Không sao chép được" })).toBeVisible();
});

test("trang phim: màn hẹp 360px không tràn ngang", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto(`/phim/${testData().filmSlug}`);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});

test("trang phim: có thẻ Tags thật sự dẫn tới trang năm khi phim có năm", async ({ page }) => {
  await page.goto("/phim/an-mang-karaoke-2026");
  const tag = page.getByRole("link", { name: "#2026" });
  if ((await tag.count()) === 0) test.skip(true, "phim mẫu không có trong database này");
  await tag.click();
  await expect(page).toHaveURL(/\/nam\/2026$/);
});
