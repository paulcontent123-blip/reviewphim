import { expect, test } from "@playwright/test";
import { testData } from "./data";
import { openAccountMenu, signIn } from "./session";

const main = (page: import("@playwright/test").Page) => page.getByRole("navigation", { name: "Chính", exact: true });

test("thanh menu: khách thấy các mục có trang thật, ô tìm kiếm có kính lúp, nút Đăng nhập", async ({ page }) => {
  await page.goto("/");
  for (const name of ["Trang chủ", "Review", "Watchlist"]) await expect(main(page).getByRole("link", { name, exact: true })).toBeVisible();
  // Mục chưa có chức năng không hiện, để không dẫn tới trang 404.
  for (const name of ["Lịch chiếu", "Cộng đồng", "Hợp tác"]) await expect(main(page).getByRole("link", { name })).toHaveCount(0);
  await expect(main(page).getByRole("search").locator("svg")).toBeVisible();
  await expect(main(page).getByRole("link", { name: "Đăng nhập", exact: true })).toBeVisible();
  await expect(main(page).getByRole("button", { name: "Tài khoản" })).toHaveCount(0);
});

test("thanh menu: khách bấm Watchlist thì được chuyển tới đăng nhập", async ({ page }) => {
  await page.goto("/");
  await main(page).getByRole("link", { name: "Watchlist", exact: true }).click();
  await expect(page).toHaveURL(/\/dang-nhap\?next=%2Fwatchlist$/);
});

test("thanh menu: mục của trang đang xem được tô nổi", async ({ page }) => {
  await page.goto("/review");
  await expect(main(page).getByRole("link", { name: "Review", exact: true })).toHaveAttribute("aria-current", "page");
  await expect(main(page).getByRole("link", { name: "Watchlist", exact: true })).not.toHaveAttribute("aria-current", "page");
});

test("menu tài khoản: mở bằng nút, đóng bằng Esc rồi bấm ra ngoài, không có Quản trị với người thường", async ({ page }) => {
  await signIn(page, testData(), "/");
  const button = page.getByRole("button", { name: "Tài khoản" });
  await expect(button).toHaveAttribute("aria-expanded", "false");
  await expect(page.getByRole("menu")).toHaveCount(0);

  await openAccountMenu(page);
  await expect(page.getByRole("menuitem", { name: "Watchlist" })).toBeVisible();
  await expect(page.getByRole("menuitem", { name: "Đăng xuất" })).toBeVisible();
  await expect(page.getByRole("menuitem", { name: "Quản trị" })).toHaveCount(0);

  await page.keyboard.press("Escape");
  await expect(page.getByRole("menu")).toHaveCount(0);
  await expect(button).toBeFocused();

  await openAccountMenu(page);
  await page.getByRole("heading", { level: 1 }).click();
  await expect(page.getByRole("menu")).toHaveCount(0);
  await expect(button).toHaveAttribute("aria-expanded", "false");
});

test("menu tài khoản: Watchlist mở trang Watchlist, Đăng xuất đưa về trạng thái khách", async ({ page }) => {
  await signIn(page, testData(), "/");
  await openAccountMenu(page);
  await page.getByRole("menuitem", { name: "Watchlist" }).click();
  await expect(page).toHaveURL("/watchlist");
  await expect(main(page).getByRole("link", { name: "Watchlist", exact: true })).toHaveAttribute("aria-current", "page");

  // Đăng xuất từ trang chủ: ở trang cần đăng nhập như /watchlist thì sau khi đăng xuất sẽ chuyển tới trang đăng nhập.
  await page.goto("/");
  await openAccountMenu(page);
  await page.getByRole("menuitem", { name: "Đăng xuất" }).click();
  await expect(main(page).getByRole("link", { name: "Đăng nhập", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Tài khoản" })).toHaveCount(0);
});

test("menu tài khoản: admin thấy mục Quản trị", async ({ page }) => {
  await signIn(page, testData().admin, "/");
  await openAccountMenu(page);
  await expect(page.getByRole("menuitem", { name: "Quản trị" })).toHaveAttribute("href", "/admin");
});

test("thanh menu: 360px không tràn ngang, các mục còn bấm được", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await signIn(page, testData(), "/");
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  const link = main(page).getByRole("link", { name: "Review", exact: true });
  expect((await link.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  await openAccountMenu(page);
  const menu = await page.getByRole("menu").boundingBox();
  expect(menu && menu.x >= 0 && menu.x + menu.width <= 360).toBe(true);
});
