import { expect, test } from "@playwright/test";
import { addCast, removeCast, rows, testData } from "./data";

test("tìm theo diễn viên: tên diễn viên ra đúng phim, kể cả gõ thiếu hoa thường", async ({ page }) => {
  const { runId, filmSlug, filmId } = testData();
  await addCast(filmId, `Diễn Viên Thử ${runId}`);
  try {
    await page.goto(`/tim-kiem?q=${encodeURIComponent(`diễn viên thử ${runId}`)}`);
    await expect(page.locator(`a[href="/phim/${filmSlug}"]`).first()).toBeVisible();
  } finally {
    await removeCast(filmId);
  }
  // Từ khóa không có ai thì báo không thấy.
  await page.goto(`/tim-kiem?q=${encodeURIComponent(`không ai tên ${runId}`)}`);
  await expect(page.getByText("Không tìm thấy phim nào.")).toBeVisible();
});

test("trang chủ: nút + Watchlist ở ảnh lớn; khách bấm thì đi đăng nhập rồi quay lại trang chủ", async ({ page }) => {
  await page.goto("/");
  const hero = page.locator("section", { has: page.getByText("Phim nổi bật tuần này") });
  const button = hero.getByRole("link", { name: "+ Watchlist" });
  await expect(button).toBeVisible();
  expect((await button.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  await button.click();
  await expect(page).toHaveURL(/\/dang-nhap\?next=%2F$/);
});

test("trang chủ và tin tức: khối tin tức ở cột phụ và phim sắp ra mắt chỉ hiện khi có dữ liệu thật", async ({ page }) => {
  const news = await rows<{ id: string }>("news_feed?select=id&limit=1").catch(() => []);
  const soon = await rows<{ id: string }>("films?select=id&status=eq.coming_soon&limit=1");
  await page.goto("/");
  // Hộp thật không có data-demo-section; chưa có tin thì bản local chỉ hiện hộp mẫu (đã có nhãn).
  await expect(page.locator("aside:not([data-demo-section])").filter({ has: page.getByRole("heading", { name: "Tin tức nổi bật" }) })).toHaveCount(news.length ? 1 : 0);
  await page.goto("/tin-tuc");
  if (news.length) await expect(page.getByRole("region", { name: "Phim sắp ra mắt" })).toHaveCount(soon.length ? 1 : 0);
});

test("trang chủ và tin tức: không tràn ngang ở 360px", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  for (const path of ["/", "/tin-tuc"]) {
    await page.goto(path);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), path).toBeLessThanOrEqual(0);
  }
});
