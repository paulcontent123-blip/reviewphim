import { expect, test } from "@playwright/test";
import { rows } from "./data";

const nav = (page: import("@playwright/test").Page) => page.getByRole("navigation", { name: "Chính", exact: true });

test("trang chủ: ảnh lớn kiểu demo và mục Trang chủ được tô nổi", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByText("Phim nổi bật tuần này")).toBeVisible();
  await expect(nav(page).getByRole("link", { name: "Trang chủ", exact: true })).toHaveAttribute("aria-current", "page");
  await expect(nav(page).getByRole("link", { name: "Review", exact: true })).not.toHaveAttribute("aria-current", "page");
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});

test("trang review: mục Review được tô nổi", async ({ page }) => {
  await page.goto("/review");
  await expect(nav(page).getByRole("link", { name: "Review", exact: true })).toHaveAttribute("aria-current", "page");
  await expect(nav(page).getByRole("link", { name: "Trang chủ", exact: true })).not.toHaveAttribute("aria-current", "page");
});

test("trang chủ: khối Nơi xem phim và khối mẫu có nhãn, không có số liệu không có thật", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Nơi xem phim" })).toBeVisible();
  await expect(page.getByText("ReviewPhim.vn không phát phim.")).toBeVisible();
  // Bản chạy bằng next start không đặt VERCEL_ENV nên hiện khối mẫu; mỗi khối phải có nhãn.
  await expect(page.getByRole("heading", { name: /Tin tức điện ảnh/ })).toBeVisible();
  const demos = page.locator("[data-demo-section]");
  expect(await demos.count()).toBeGreaterThan(0);
  for (const demo of await demos.all()) await expect(demo).toContainText("Nội dung mẫu");
  await expect(page.getByText(/500K/)).toHaveCount(0);
});

test("trang chủ: Đang hot và Review nổi bật khi database có dữ liệu", async ({ page }) => {
  // Cần phim đủ 5 đánh giá và bài review; không có thì các khối này ẩn (đúng thiết kế), nên chỉ kiểm tra khi có.
  const ranked = await rows<{ id: string }>("films?select=id&vote_count=gte.5&limit=1");
  const articles = await rows<{ id: string }>("review_feed?select=id&limit=1");
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /Đang hot/ })).toHaveCount(ranked.length ? 1 : 0);
  await expect(page.getByRole("heading", { name: "Review nổi bật" })).toHaveCount(articles.length ? 1 : 0);
  if (ranked.length) await expect(page.getByText("TOP 1", { exact: true })).toBeVisible();
});

test("ảnh lớn kiểu demo: cột 3 ô phim khác và nút Xem Phim", async ({ page }) => {
  await page.goto("/");
  const others = page.getByRole("list", { name: "Phim khác" });
  await expect(others.getByRole("link")).toHaveCount(3);
  // Nút chính là Xem Phim (phim có link xem) hoặc Chi tiết (chưa có link).
  await expect(page.getByRole("link", { name: /Xem Phim|Chi tiết/ }).first()).toBeVisible();
});

for (const [heading, path, title, status] of [
  ["Phim chiếu rạp", "/review/loai/rap", "Review Phim chiếu rạp", "now_showing"],
  ["Phim sắp chiếu", "/review/loai/sap-chieu", "Review Phim sắp chiếu", "coming_soon"],
  ["Xem trực tuyến", "/xem-truc-tuyen", "Phim xem trực tuyến", "streaming"],
] as const) {
  test(`nút Xem tất cả của khối ${heading} dẫn tới ${path}`, async ({ page }) => {
    // Khối không có phim thì ẩn khỏi trang chủ (đúng thiết kế), nên chỉ bấm từ trang chủ khi database có phim loại này.
    const exists = (await rows<{ id: string }>(`films?select=id&status=eq.${status}&limit=1`)).length > 0;
    await page.goto("/");
    if (exists) {
      await page.locator("section", { has: page.getByRole("heading", { name: heading }) }).getByRole("link", { name: "Xem tất cả →" }).click();
      await expect(page).toHaveURL(path);
    } else {
      await page.goto(path);
    }
    await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  });
}

test("Đang hot và Tin tức: nút Xem tất cả dẫn tới trang mở được", async ({ page }) => {
  const ranked = await rows<{ id: string }>("films?select=id&vote_count=gte.5&limit=1");
  await page.goto("/");
  if (ranked.length) {
    await page.locator("section", { has: page.getByRole("heading", { name: /Đang hot/ }) }).getByRole("link", { name: "Xem tất cả →" }).click();
    await expect(page).toHaveURL("/dang-hot");
    await expect(page.getByRole("heading", { level: 1, name: /Đang hot/ })).toBeVisible();
    await page.goto("/");
  }
  // Bản chạy bằng next start không đặt VERCEL_ENV nên khối Tin tức mẫu có mặt.
  await page.locator("section", { has: page.getByRole("heading", { name: /Tin tức điện ảnh/ }) }).getByRole("link", { name: "Xem tất cả →" }).click();
  await expect(page).toHaveURL("/tin-tuc");
  await expect(page.getByRole("heading", { level: 1, name: /Tin tức điện ảnh/ })).toBeVisible();
  await expect(page.getByText("Nội dung mẫu").first()).toBeVisible();
});

test("ảnh lớn: rê chuột hoặc dùng Tab vào ô phim khác thì hiện thông tin cơ bản", async ({ page }) => {
  await page.goto("/");
  const tile = page.getByRole("list", { name: "Phim khác" }).getByRole("link").first();
  const info = tile.locator("[data-thumb-info]");
  await expect(info).toHaveCSS("opacity", "0");

  await tile.hover();
  await expect(info).toHaveCSS("opacity", "1");
  await expect(info.locator("span").first()).not.toBeEmpty();
  await expect(info).toContainText(/đánh giá/);

  // Rời chuột thì ẩn; dùng bàn phím tới ô đó thì hiện lại.
  await page.mouse.move(2, 2);
  await expect(info).toHaveCSS("opacity", "0");
  for (let i = 0; i < 40 && !(await tile.evaluate((el) => el === document.activeElement)); i++) await page.keyboard.press("Tab");
  await expect(tile).toBeFocused();
  await expect(info).toHaveCSS("opacity", "1");
});
