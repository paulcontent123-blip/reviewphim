import { expect, test } from "@playwright/test";
import { extraUser, hideReview, rows, seedReview, testData } from "./data";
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
  // Chức năng chưa có thì không hiện.
  for (const text of ["Follow", "Thông báo", "Premium", "Tải App"]) await expect(page.getByText(text, { exact: false })).toHaveCount(0);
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
