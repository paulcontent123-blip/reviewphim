import { expect, test } from "@playwright/test";
import { rows, testData } from "./data";
import { signIn } from "./session";

test("watchlist: khách bị chuyển tới đăng nhập, rồi quay lại sau khi đăng nhập", async ({ page }) => {
  await page.goto("/watchlist?tab=want");
  await expect(page).toHaveURL(/\/dang-nhap\?next=%2Fwatchlist%3Ftab%3Dwant$/);
});

test("watchlist: nút ở trang phim dẫn khách tới đăng nhập", async ({ page }) => {
  const { filmSlug } = testData();
  await page.goto(`/phim/${filmSlug}`);
  const link = page.getByRole("link", { name: "+ Watchlist" });
  await expect(link).toHaveAttribute("href", `/dang-nhap?next=%2Fphim%2F${filmSlug}`);
});

test("watchlist: thêm từ trang phim, chuyển trạng thái, bỏ", async ({ page }) => {
  const { filmSlug, filmId, userId } = testData();
  await signIn(page, testData(), `/phim/${filmSlug}`);

  // Thêm Muốn xem từ trang phim.
  const trigger = page.getByRole("button", { name: "Watchlist", exact: true });
  await expect(trigger).toContainText("+ Watchlist");
  await trigger.click();
  await page.getByRole("menuitemradio", { name: "Muốn xem" }).click();
  await expect(trigger).toContainText("Muốn xem");
  await expect.poll(() => rows<{ state: string }>(`watchlist?select=state&film_id=eq.${filmId}&user_id=eq.${userId}`)).toEqual([{ state: "want" }]);

  // Đúng tab, không có ở tab khác.
  await page.goto("/watchlist?tab=want");
  await expect(page.getByRole("heading", { name: "Phim lẻ" })).toBeVisible();
  await expect(page.getByRole("link", { name: /\[E2E\] Phim thử/ })).toBeVisible();
  await expect(page.getByRole("link", { name: "Muốn xem" })).toHaveAttribute("aria-current", "page");
  await page.goto("/watchlist");
  await expect(page.getByText("Chưa có phim nào ở mục này.")).toBeVisible();

  // Chuyển sang Đang xem ngay trên thẻ.
  await page.goto("/watchlist?tab=want");
  await page.getByRole("button", { name: /^Đổi trạng thái/ }).click();
  await page.getByRole("menuitemradio", { name: "Đang xem" }).click();
  await expect(page.getByText("Chưa có phim nào ở mục này.")).toBeVisible();
  await page.goto("/watchlist");
  await expect(page.getByRole("link", { name: /\[E2E\] Phim thử/ })).toBeVisible();

  // Bỏ khỏi Watchlist.
  await page.getByRole("button", { name: /^Bỏ khỏi Watchlist/ }).click();
  await expect(page.getByText("Chưa có phim nào ở mục này.")).toBeVisible();
  expect(await rows(`watchlist?select=state&film_id=eq.${filmId}&user_id=eq.${userId}`)).toEqual([]);
});

test("watchlist: màn hẹp 360px không tràn ngang", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await signIn(page, testData(), "/watchlist");
  await expect(page.getByRole("heading", { name: "Watchlist của tôi" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});

test("watchlist: menu trạng thái ở trang phim dùng được bằng bàn phím, Esc và bấm ngoài, có dòng bỏ khi đã thêm", async ({ page }) => {
  const { filmSlug, filmId, userId } = testData();
  await signIn(page, testData(), `/phim/${filmSlug}`);
  const trigger = page.getByRole("button", { name: "Watchlist", exact: true });

  await trigger.click();
  await expect(page.getByRole("menu", { name: "Watchlist" })).toBeVisible();
  // Menu không bị khung đầu trang cắt: điểm giữa của dòng cuối nhận được chuột.
  for (const name of ["Đang xem", "Muốn xem", "Đã xem"]) {
    const item = page.getByRole("menuitemradio", { name });
    const hit = await item.evaluate((el) => {
      const r = el.getBoundingClientRect();
      return el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
    });
    expect(hit, name).toBe(true);
  }
  // Chưa có trong Watchlist thì chưa có dòng bỏ.
  await expect(page.getByRole("menuitem", { name: /Bỏ khỏi Watchlist/ })).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("menu")).toHaveCount(0);
  await expect(trigger).toBeFocused();

  await trigger.click();
  await page.getByRole("heading", { level: 1 }).click();
  await expect(page.getByRole("menu")).toHaveCount(0);

  // Chọn bằng bàn phím: mở, mũi tên xuống tới "Muốn xem", Enter.
  await trigger.click();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(trigger).toContainText("Muốn xem");
  await expect.poll(() => rows<{ state: string }>(`watchlist?select=state&film_id=eq.${filmId}&user_id=eq.${userId}`)).toEqual([{ state: "want" }]);

  // Đã có: dòng hiện tại có dấu chọn và có dòng Bỏ.
  await trigger.click();
  await expect(page.getByRole("menuitemradio", { name: "Muốn xem" })).toHaveAttribute("aria-checked", "true");
  await page.getByRole("menuitem", { name: /Bỏ khỏi Watchlist/ }).click();
  await expect(trigger).toContainText("+ Watchlist");
  expect(await rows(`watchlist?select=state&film_id=eq.${filmId}&user_id=eq.${userId}`)).toEqual([]);
});

test("watchlist: nút trên thẻ nhỏ gọn ở góc poster, vùng bấm 44px, menu không bị cắt", async ({ page }) => {
  const { filmSlug, filmId, userId } = testData();
  await signIn(page, testData(), `/phim/${filmSlug}`);
  const trigger = page.getByRole("button", { name: "Watchlist", exact: true });
  await trigger.click();
  await page.getByRole("menuitemradio", { name: "Đang xem" }).click();
  // Chờ lưu xong rồi mới sang trang Watchlist.
  await expect(trigger).toContainText("Đang xem");
  await expect.poll(() => rows(`watchlist?select=state&film_id=eq.${filmId}&user_id=eq.${userId}`)).toEqual([{ state: "watching" }]);
  await page.goto("/watchlist");
  const status = page.getByRole("button", { name: /^Đổi trạng thái/ });
  const remove = page.getByRole("button", { name: /^Bỏ khỏi Watchlist/ });
  const card = page.getByRole("listitem").filter({ has: status });
  const [s, r, c] = [await status.boundingBox(), await remove.boundingBox(), await card.boundingBox()];
  for (const box of [s, r]) expect(box && box.width >= 44 && box.height >= 44).toBe(true);
  // Nằm ở nửa trên, sát mép phải của thẻ.
  expect(r && c && r.x + r.width <= c.x + c.width + 1 && r.x + r.width >= c.x + c.width - 8).toBe(true);
  expect(r && c && r.y <= c.y + 8).toBe(true);

  await status.click();
  const menu = await page.getByRole("menu").boundingBox();
  const vp = page.viewportSize()!;
  expect(menu && menu.x >= 0 && menu.x + menu.width <= vp.width).toBe(true);
  // Menu đủ lớn để thấy cả ba trạng thái (không bị thẻ cắt).
  for (const name of ["Đang xem", "Muốn xem", "Đã xem"]) await expect(page.getByRole("menuitemradio", { name })).toBeInViewport();
  await page.keyboard.press("Escape");
  await remove.click();
  await expect(page.getByText("Chưa có phim nào ở mục này.")).toBeVisible();
});

test("watchlist: tab Tất cả gồm mọi trạng thái, đổi trạng thái thì thẻ ở lại, bỏ thì biến mất", async ({ page }) => {
  const { filmSlug, filmId, userId } = testData();
  await signIn(page, testData(), `/phim/${filmSlug}`);
  const trigger = page.getByRole("button", { name: "Watchlist", exact: true });
  await trigger.click();
  await page.getByRole("menuitemradio", { name: "Muốn xem" }).click();
  await expect(trigger).toContainText("Muốn xem");
  await expect.poll(() => rows(`watchlist?select=state&film_id=eq.${filmId}&user_id=eq.${userId}`)).toEqual([{ state: "want" }]);

  // Tất cả đứng đầu; mặc định vẫn là Đang xem nên /watchlist chưa có phim này.
  await page.goto("/watchlist");
  await expect(page.getByText("Chưa có phim nào ở mục này.")).toBeVisible();
  const tabs = page.getByRole("navigation", { name: "Trạng thái" }).getByRole("link");
  await expect(tabs).toHaveText([/Tất cả$/, /Đang xem$/, /Muốn xem$/, /Đã xem$/]);
  await page.getByRole("navigation", { name: "Trạng thái" }).getByRole("link", { name: "Tất cả" }).click();
  await expect(page).toHaveURL(/\/watchlist\?tab=all$/);
  await expect(page.getByRole("link", { name: "Tất cả" })).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("link", { name: /\[E2E\] Phim thử/ })).toBeVisible();

  // Đổi trạng thái: thẻ ở lại tab Tất cả.
  await page.getByRole("button", { name: /^Đổi trạng thái/ }).click();
  await page.getByRole("menuitemradio", { name: "Đã xem" }).click();
  await expect.poll(() => rows(`watchlist?select=state&film_id=eq.${filmId}&user_id=eq.${userId}`)).toEqual([{ state: "watched" }]);
  await expect(page.getByRole("link", { name: /\[E2E\] Phim thử/ })).toBeVisible();
  await expect(page).toHaveURL(/\/watchlist\?tab=all$/);

  // Bỏ: biến mất.
  await page.getByRole("button", { name: /^Bỏ khỏi Watchlist/ }).click();
  await expect(page.getByText("Chưa có phim nào ở mục này.")).toBeVisible();
});

test("watchlist: chưa đăng nhập vào tab Tất cả thì quay lại đúng tab sau khi đăng nhập", async ({ page }) => {
  await page.goto("/watchlist?tab=all");
  await expect(page).toHaveURL(/\/dang-nhap\?next=%2Fwatchlist%3Ftab%3Dall$/);
});

test("watchlist: bốn tab ở 360px không tràn ngang", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await signIn(page, testData(), "/watchlist?tab=all");
  await expect(page.getByRole("navigation", { name: "Trạng thái" }).getByRole("link")).toHaveCount(4);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});
