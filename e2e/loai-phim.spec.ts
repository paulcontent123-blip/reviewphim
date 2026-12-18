import { expect, test } from "@playwright/test";

// T54: catalog theo loại phim. E2E build với công tắc xem phim và tin tức bật (playwright.config.ts);
// phần "công tắc tắt" được kiểm tra bằng build mặc định ở tests/data.test.ts và tests/lib.test.ts.
test("trang từng loại phim mở được, có nút chọn loại và không tràn ngang ở 360px", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  const response = await page.goto("/review/loai/rap");
  expect(response?.status()).toBe(200);
  await expect(page.getByRole("heading", { level: 1, name: "Review Phim chiếu rạp" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Loại phim" }).getByRole("link", { name: "Phim bộ" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});

test("loại phim không có thì 404", async ({ page }) => {
  expect((await page.goto("/review/loai/khong-co"))?.status()).toBe(404);
});
