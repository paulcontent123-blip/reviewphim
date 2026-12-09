import { expect, test } from "@playwright/test";
import { communityUser, extraUser, hidePost, hideReview, rows, seedPost, seedReview, testData } from "./data";
import { openAccountMenu, signIn } from "./session";

test("trang cá nhân: khách bị chuyển tới đăng nhập", async ({ page }) => {
  await page.goto("/ca-nhan");
  await expect(page).toHaveURL(/\/dang-nhap\?next=%2Fca-nhan$/);
});

test("trang cá nhân: mở từ menu tài khoản, thấy email, vai trò, số liệu và chưa có review", async ({ page }) => {
  const { runId } = testData();
  const user = await extraUser(runId, "pf1");
  await signIn(page, user, "/");
  await openAccountMenu(page);
  await page.getByRole("menuitem", { name: "Trang cá nhân" }).click();
  await expect(page).toHaveURL("/ca-nhan");

  const card = page.getByRole("region", { name: "Hồ sơ" });
  await expect(card).toContainText("Chưa đặt tên hiển thị");
  await expect(card).toContainText(user.email);
  await expect(card).toContainText("Thành viên");
  await expect(card.getByText("Reviews").locator("..")).toContainText("0");
  await expect(page.getByText("Bạn chưa viết review nào.")).toBeVisible();
  await expect(page.getByText("Chưa có phim nào đang xem.")).toBeVisible();
  await expect(card.getByText("Bài đăng").locator("..")).toContainText("0");
  // Chức năng chưa có thì không có (Follow, Tải App), hoặc hiện mờ "Sắp có" (T52).
  for (const text of ["Follow", "Tải App"]) await expect(page.getByText(text, { exact: false })).toHaveCount(0);
  await expect(page.getByText("Bạn chưa đăng bài nào.")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);

  // Không thấy bài của người khác dù trên site có bài.
  const others = await rows<{ id: string }>(`reviews?select=id&author_id=neq.${user.id}&limit=1`);
  if (others.length) await expect(page.getByText("Bạn chưa viết review nào.")).toBeVisible();
});

test("trang cá nhân: đặt tên hiển thị một lần, tên cấm bị từ chối", async ({ page }) => {
  const { runId } = testData();
  const user = await extraUser(runId, "pf2");
  await signIn(page, user, "/ca-nhan");
  const form = page.locator("form").filter({ has: page.getByLabel("Tên hiển thị") });
  await form.getByLabel("Tên hiển thị").fill("admin");
  await form.getByRole("button", { name: "Lưu" }).click();
  await expect(form.getByRole("alert")).toHaveText("Tên này không được dùng.");
  await expect(form.getByLabel("Tên hiển thị")).toHaveValue("admin");

  const name = `E2E Hồ sơ ${runId}`;
  await form.getByLabel("Tên hiển thị").fill(name);
  await form.getByRole("button", { name: "Lưu" }).click();
  await expect(page.getByRole("region", { name: "Hồ sơ" })).toContainText(name);
  await expect(page.getByLabel("Tên hiển thị")).toHaveCount(0);
  await expect(page.getByText("chỉ đặt được một lần")).toBeVisible();
  expect(await rows<{ display_name: string }>(`profiles?select=display_name&id=eq.${user.id}`)).toEqual([{ display_name: name }]);
});

test("trang cá nhân: review của mình, bài bị ẩn có nhãn và không có liên kết", async ({ page }) => {
  const { runId, filmId } = testData();
  const user = await extraUser(runId, "pf3");
  const title = `Bài của hồ sơ ${runId}`;
  const slug = await seedReview(user.id, filmId, title);
  await signIn(page, user, "/ca-nhan");

  const section = page.locator("#reviews");
  await expect(section.getByRole("link", { name: title })).toHaveAttribute("href", `/review/${slug}`);
  await expect(page.getByRole("region", { name: "Hồ sơ" }).getByText("Reviews").locator("..")).toContainText("1");
  await expect(section).toContainText("Hữu ích");

  await hideReview(slug);
  await page.reload();
  await expect(section.getByText("Đang bị ẩn")).toBeVisible();
  await expect(section.getByRole("link", { name: title })).toHaveCount(0);
  await expect(section).toContainText(title);
});

test("trang cá nhân: 360px không tràn ngang", async ({ page }) => {
  const { runId } = testData();
  const user = await extraUser(runId, "pf4");
  await page.setViewportSize({ width: 360, height: 800 });
  await signIn(page, user, "/ca-nhan");
  await expect(page.getByRole("region", { name: "Hồ sơ" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});

test("trang cá nhân: thanh riêng theo demo, không còn thanh của site; mục chưa có chức năng mờ Sắp có", async ({ page }) => {
  const { runId } = testData();
  const user = await extraUser(runId, "pf7");
  await signIn(page, user, "/ca-nhan");
  await expect(page.getByRole("navigation", { name: "Chính", exact: true })).toHaveCount(0);
  const nav = page.getByRole("navigation", { name: "Điều hướng cá nhân" });
  await expect(nav.getByRole("link", { name: "Trang cá nhân" })).toHaveAttribute("aria-current", "page");
  for (const name of ["Trang chủ", "Watchlist", "Cộng đồng", "← Về site"]) await expect(nav.getByRole("link", { name })).toBeVisible();
  await expect(nav.getByRole("button", { name: "Đăng xuất" })).toBeVisible();
  await expect(page.getByText("Điều khoản sử dụng")).toHaveCount(0);

  const menu = page.getByRole("navigation", { name: "Mục cá nhân" });
  await expect(menu.getByRole("link")).toHaveText([/Watchlist/, /Reviews của tôi/, /Bài cộng đồng của tôi/, /Cài đặt/]);
  for (const name of ["Bình luận", "Thông báo", "Nâng cấp Premium"]) {
    const item = menu.locator("[aria-disabled=true]", { hasText: name });
    await expect(item).toBeVisible();
    await expect(item).toContainText("Sắp có");
  }
  const settings = page.locator("#cai-dat");
  await expect(settings.locator("[aria-disabled=true]")).toHaveCount(3);
  await expect(settings.getByRole("button", { name: "Đổi mật khẩu" })).toBeVisible();

  await nav.getByRole("link", { name: "← Về site" }).click();
  await expect(page).toHaveURL("/");
  await page.goto("/ca-nhan");
  await nav.getByRole("button", { name: "Đăng xuất" }).click();
  await expect(page).toHaveURL(/\/dang-nhap\?next=%2Fca-nhan$/);
});

test("trang cá nhân: bài cộng đồng của tôi — đếm, sửa, xóa; bài bị ẩn có nhãn và chỉ xóa được", async ({ page }) => {
  const { runId } = testData();
  const user = await communityUser(runId, "ca1", `E2E CA1 ${runId}`);
  const other = await communityUser(runId, "ca2", `E2E CA2 ${runId}`);
  await seedPost(other.id, `Bài của người khác ${runId}`);
  await seedPost(user.id, `Bài hiển thị #hs${runId}`);
  const hidden = await seedPost(user.id, `Bài sẽ bị ẩn ${runId}`);
  await hidePost(hidden);
  await signIn(page, user, "/ca-nhan");

  const card = page.getByRole("region", { name: "Hồ sơ" });
  await expect(card.getByText("Bài đăng").locator("..")).toContainText("2");
  const section = page.locator("#bai-dang");
  await expect(section.getByRole("article")).toHaveCount(2);
  await expect(section).not.toContainText(`Bài của người khác ${runId}`);
  const bad = section.getByRole("article").filter({ hasText: "Bài sẽ bị ẩn" });
  await expect(bad.getByText("Đang bị ẩn")).toBeVisible();
  await expect(bad.getByRole("button", { name: "Sửa" })).toHaveCount(0);
  await expect(bad.getByRole("button", { name: "Xóa" })).toBeVisible();

  const good = section.getByRole("article").filter({ hasText: "Bài hiển thị" });
  await good.getByRole("button", { name: "Sửa" }).click();
  const form = section.getByRole("form", { name: "Sửa bài" });
  await form.getByLabel("Nội dung bài đăng").fill(`Bài đã sửa #hs${runId}`);
  await form.getByRole("button", { name: "Lưu" }).click();
  await expect(section.getByRole("article").filter({ hasText: "Bài đã sửa" })).toContainText("đã chỉnh sửa");

  page.once("dialog", (d) => d.accept());
  await section.getByRole("article").filter({ hasText: "Bài sẽ bị ẩn" }).getByRole("button", { name: "Xóa" }).click();
  await expect(section.getByRole("article")).toHaveCount(1);
  expect(await rows(`posts?select=id&author_id=eq.${user.id}`)).toHaveLength(1);
  await expect(card.getByText("Bài đăng").locator("..")).toContainText("1");
});
