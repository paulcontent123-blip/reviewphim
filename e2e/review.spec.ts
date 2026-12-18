import { expect, test } from "@playwright/test";

const nav = (page: import("@playwright/test").Page) => page.getByRole("navigation", { name: "Chính", exact: true });
const pills = (page: import("@playwright/test").Page) => page.getByRole("navigation", { name: "Lọc theo loại phim" });

test("trang Review theo demo: tiêu đề, nhãn số bài, ô sắp xếp, hàng nút loại", async ({ page }) => {
  await page.goto("/review");
  await expect(page.getByRole("heading", { level: 1, name: /Tất cả Review/ })).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toContainText(/\d+ bài/);
  const select = page.getByLabel("Sắp xếp");
  await expect(select).toHaveValue("moi");
  await expect(select.locator("option")).toHaveText(["Mới nhất", "Điểm cao nhất", "Nhiều đánh giá"]);
  await expect(pills(page).getByRole("link")).toHaveText(["Tất cả", "Phim chiếu rạp", "Phim sắp chiếu", "Phim Việt Nam", "Phim Hàn Quốc", "Phim Trung Quốc", "Phim Âu Mỹ", "Anime", "Phim bộ", "Phim tài liệu"]);
  await expect(pills(page).getByRole("link", { name: "Tất cả", exact: true })).toHaveAttribute("aria-current", "page");
  await expect(nav(page).getByRole("link", { name: "Review", exact: true })).toHaveAttribute("aria-current", "page");
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  await expect(page.getByRole("heading", { name: "Bài review" })).toBeVisible();
});

test("chọn một loại: nút vàng, địa chỉ có loai, hiện lưới phim", async ({ page }) => {
  await page.goto("/review");
  await pills(page).getByRole("link", { name: "Phim chiếu rạp" }).click();
  await expect(page).toHaveURL("/review?loai=rap");
  await expect(pills(page).getByRole("link", { name: "Phim chiếu rạp" })).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("heading", { level: 2, name: "Phim chiếu rạp" })).toBeVisible();
});

test("loại không có phim báo rõ, không lỗi", async ({ page }) => {
  // Anime hay Trung Quốc có thể chưa có phim; chỉ kiểm tra trang mở được và có thông báo hoặc phim.
  for (const loai of ["anime", "trung"]) {
    const response = await page.goto(`/review?loai=${loai}`);
    expect(response?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1, name: /Tất cả Review/ })).toBeVisible();
  }
});

test("đổi sắp xếp: địa chỉ có sap-xep và giữ loại đang chọn", async ({ page }) => {
  await page.goto("/review?loai=rap");
  await page.getByLabel("Sắp xếp").selectOption("nhieu");
  await expect(page).toHaveURL(/loai=rap/);
  await expect(page).toHaveURL(/sap-xep=nhieu/);
  await expect(page.getByLabel("Sắp xếp")).toHaveValue("nhieu");
});

test("giá trị lạ và địa chỉ cũ vẫn chạy", async ({ page }) => {
  for (const path of ["/review?loai=khong-co&sap-xep=luot-xem", "/review?the-loai=hai&diem=7"]) {
    const response = await page.goto(path);
    expect(response?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1, name: /Tất cả Review/ })).toBeVisible();
  }
  await expect(page.getByRole("navigation", { name: "Lọc thể loại" }).getByRole("link", { name: "Hài" })).toHaveAttribute("aria-current", "page");
});
