import { expect, test, type Page } from "@playwright/test";
import { communityUser, hidePost, rows, seedPost, seedReport, testData } from "./data";
import { signIn } from "./session";

const article = (page: Page, name: string) => page.getByRole("article", { name: `Bài của ${name}` });
const composer = (page: Page) => page.getByRole("form", { name: "Đăng bài" });

async function guestPage(page: Page) {
  const baseURL = test.info().project.use.baseURL;
  const context = await page.context().browser()!.newContext({ baseURL });
  return { page: await context.newPage(), close: () => context.close() };
}

test("khách: đọc được trang, thấy lời mời đăng nhập; bấm thích thì đi đăng nhập", async ({ page }) => {
  const { runId } = testData();
  const author = await communityUser(runId, "cd1", `E2E CD1 ${runId}`);
  await seedPost(author.id, `Bài cho khách xem #khach${runId}`);
  await page.goto(`/cong-dong?tag=khach${runId}`);
  await expect(page.getByRole("heading", { level: 1, name: "Cộng đồng" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Đăng nhập", exact: true }).first()).toBeVisible();
  await expect(composer(page)).toHaveCount(0);
  // Ba khối bên luôn hiện, chưa có dữ liệu thì ghi dòng gợi ý.
  for (const name of ["Trending bây giờ", "Top Reviewer tuần", "Hashtag nổi bật"]) await expect(page.getByRole("region", { name })).toBeVisible();
  const menu = page.getByRole("navigation", { name: "Lọc bài" });
  await expect(menu.getByRole("link")).toHaveText([/Tất cả/, /Review/, /Trending/, /Thảo luận/, /Spoiler zone/]);
  await expect(menu.getByRole("link", { name: "Tất cả" })).toHaveAttribute("aria-current", "page");
  await expect(article(page, author.name)).toContainText(`#khach${runId}`);
  await article(page, author.name).getByRole("link", { name: /Thích/ }).click();
  await expect(page).toHaveURL(/\/dang-nhap\?next=%2Fcong-dong$/);
  // Trang Cộng đồng không để công cụ tìm kiếm lập chỉ mục.
  await page.goto("/cong-dong");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  // Mục menu có khi đã có bài đăng.
  await expect(page.getByRole("navigation", { name: "Chính", exact: true }).getByRole("link", { name: "Cộng đồng", exact: true })).toBeVisible();
});

test("người đã có tên: đăng bài kèm phim, spoiler, hashtag; lọc theo hashtag; thích; xóa", async ({ page }) => {
  const { runId, filmSlug } = testData();
  const user = await communityUser(runId, "cd2", `E2E CD2 ${runId}`);
  const tag = `thu${runId}`;
  await signIn(page, user, "/cong-dong");
  await expect(composer(page)).toBeVisible();

  await composer(page).getByLabel("Nội dung bài đăng").fill(`Bài thử rất hay #${tag} và #Phim_Thu`);
  await composer(page).getByRole("button", { name: "Gắn phim" }).click();
  await composer(page).getByLabel("Gắn phim").selectOption({ label: `[E2E] Phim thử ${runId}` });
  await composer(page).locator("label", { hasText: "Spoiler" }).click();
  await expect(composer(page).getByLabel("Spoiler")).toBeChecked();
  await composer(page).getByRole("button", { name: "Đăng", exact: true }).click();
  // Đăng xong thì ô nhập trống và bài hiện ngay.
  await expect(composer(page).getByLabel("Nội dung bài đăng")).toHaveValue("");
  const mine = article(page, user.name);
  await expect(mine).toBeVisible();
  await expect(mine.getByRole("link", { name: `[E2E] Phim thử ${runId}` })).toHaveAttribute("href", `/phim/${filmSlug}`);
  // Có tiết lộ nội dung thì bị che tới khi bấm.
  await expect(mine.getByText("Bài viết tiết lộ nội dung phim")).toBeVisible();
  await mine.getByText("Bài viết tiết lộ nội dung phim").click();
  await mine.getByRole("link", { name: `#${tag}` }).click();
  await expect(page).toHaveURL(`/cong-dong?tag=${tag}`);
  await expect(page.getByText(`Đang lọc:`)).toBeVisible();
  await expect(mine).toBeVisible();
  expect(await rows<{ hashtags: string[] }>(`posts?select=hashtags&author_id=eq.${user.id}`)).toEqual([{ hashtags: [tag, "phim_thu"] }]);

  // Spoiler zone và Thảo luận (bài không gắn phim): bài này có phim nên chỉ hiện ở Spoiler zone.
  await page.getByRole("navigation", { name: "Lọc bài" }).getByRole("link", { name: "Spoiler zone" }).click();
  await expect(page).toHaveURL("/cong-dong?muc=spoiler");
  await page.goto("/cong-dong?muc=thao-luan");
  await expect(article(page, user.name)).toHaveCount(0);

  // Thích rồi bỏ thích.
  await page.goto(`/cong-dong?tag=${tag}`);
  const like = mine.getByRole("button", { name: /Thích/ });
  await expect(like).toHaveText("🤍 0");
  await like.click();
  await expect(like).toHaveText("❤️ 1");
  expect(await rows<{ likes: number }>(`posts?select=likes&author_id=eq.${user.id}`)).toEqual([{ likes: 1 }]);
  await like.click();
  await expect(like).toHaveText("🤍 0");

  // Xóa bài của mình.
  page.once("dialog", (d) => d.accept());
  await mine.getByRole("button", { name: "Xóa" }).click();
  await expect(mine).toHaveCount(0);
  expect(await rows(`posts?select=id&author_id=eq.${user.id}`)).toHaveLength(0);
});

test("chủ bài sửa bài: nội dung, Spoiler, hashtag mới, nhãn đã chỉnh sửa; luật vẫn áp; bài bị ẩn không có nút Sửa", async ({ page }) => {
  const { runId } = testData();
  const user = await communityUser(runId, "cd6", `E2E CD6 ${runId}`);
  const tag = `goc${runId}`;
  const moi = `moi${runId}`;
  await seedPost(user.id, `Bài gốc #${tag}`);
  await signIn(page, user, `/cong-dong?tag=${tag}`);
  const mine = article(page, user.name);
  await expect(mine).toBeVisible();
  await expect(mine).not.toContainText("đã chỉnh sửa");

  // Hủy thì giữ nguyên.
  await mine.getByRole("button", { name: "Sửa" }).click();
  const form = mine.getByRole("form", { name: "Sửa bài" });
  await form.getByLabel("Nội dung bài đăng").fill("Nội dung nháp rồi hủy");
  await form.getByRole("button", { name: "Hủy" }).click();
  await expect(mine).toContainText("Bài gốc");

  // Chèn liên kết bị từ chối, ô sửa vẫn mở và giữ nội dung.
  await mine.getByRole("button", { name: "Sửa" }).click();
  await form.getByLabel("Nội dung bài đăng").fill("Xem ở http://example.com nhé");
  await form.getByRole("button", { name: "Lưu" }).click();
  await expect(form.getByRole("alert")).toContainText("liên kết");
  await expect(form.getByLabel("Nội dung bài đăng")).toHaveValue("Xem ở http://example.com nhé");

  // Sửa hợp lệ: đổi nội dung, hashtag, bật Spoiler.
  await form.getByLabel("Nội dung bài đăng").fill(`Bài đã sửa #${tag} #${moi}`);
  await form.locator("label", { hasText: "Spoiler" }).click();
  await form.getByRole("button", { name: "Lưu" }).click();
  await expect(mine.getByRole("form", { name: "Sửa bài" })).toHaveCount(0);
  await expect(mine).toContainText("đã chỉnh sửa");
  await expect(mine.getByText("Bài viết tiết lộ nội dung phim")).toBeVisible();
  expect(await rows<{ body: string; spoiler: boolean; hashtags: string[]; edited_at: string | null }>(`posts?select=body,spoiler,hashtags,edited_at&author_id=eq.${user.id}`)).toMatchObject([
    { body: `Bài đã sửa #${tag} #${moi}`, spoiler: true, hashtags: [tag, moi] },
  ]);

  // Bài bị quản trị ẩn: chủ bài thấy kèm nhãn nhưng không có nút Sửa.
  const hiddenId = await seedPost(user.id, `Bài sẽ bị ẩn #${tag}`);
  await hidePost(hiddenId);
  await page.goto(`/cong-dong?tag=${tag}`);
  const hidden = page.getByRole("region", { name: "Bài của bạn đang bị ẩn" });
  await expect(hidden).toContainText("Đang bị ẩn");
  await expect(hidden.getByRole("button", { name: "Sửa" })).toHaveCount(0);
});

test("báo cáo bài: chọn lý do, gửi, thành Đã báo cáo; chủ bài không có nút; khách đi đăng nhập", async ({ page }) => {
  const { runId } = testData();
  const author = await communityUser(runId, "cd7", `E2E CD7 ${runId}`);
  const reporter = await communityUser(runId, "cd8", `E2E CD8 ${runId}`);
  const tag = `bc${runId}`;
  await seedPost(author.id, `Bài sẽ bị báo cáo #${tag}`);

  // Khách bấm Báo cáo thì đi đăng nhập.
  await page.goto(`/cong-dong?tag=${tag}`);
  await article(page, author.name).getByRole("link", { name: "Báo cáo" }).click();
  await expect(page).toHaveURL(/\/dang-nhap\?next=%2Fcong-dong$/);

  await signIn(page, reporter, `/cong-dong?tag=${tag}`);
  const post = article(page, author.name);
  await post.getByRole("button", { name: "Báo cáo" }).click();
  const form = post.getByRole("form", { name: "Báo cáo bài" });
  // Chưa chọn lý do thì báo lỗi và không gửi.
  await form.getByRole("button", { name: "Gửi báo cáo" }).click();
  await expect(form.getByRole("alert")).toContainText("chọn lý do");
  await form.getByLabel("Spam hoặc quảng cáo").check();
  await form.getByLabel("Ghi chú (không bắt buộc)").fill("Quảng cáo thử");
  await form.getByRole("button", { name: "Gửi báo cáo" }).click();
  await expect(post.getByText("Đã báo cáo")).toBeVisible();
  await expect(post.getByRole("button", { name: "Báo cáo" })).toHaveCount(0);
  expect(await rows<{ reason: string; note: string; status: string }>(`post_reports?select=reason,note,status&reporter_id=eq.${reporter.id}`)).toEqual([{ reason: "spam", note: "Quảng cáo thử", status: "open" }]);
  // Tải lại vẫn là Đã báo cáo.
  await page.reload();
  await expect(article(page, author.name).getByText("Đã báo cáo")).toBeVisible();

  // Chủ bài không thấy nút Báo cáo ở bài của mình.
  await page.context().clearCookies();
  await signIn(page, author, `/cong-dong?tag=${tag}`);
  await expect(article(page, author.name)).toBeVisible();
  await expect(article(page, author.name).getByRole("button", { name: "Báo cáo" })).toHaveCount(0);
});

test("quản trị xử lý báo cáo: thấy số lượng, lý do, ghi chú nhưng không thấy người báo cáo; bỏ qua thì bài còn, ẩn thì bài mất", async ({ page }) => {
  const { runId, admin } = testData();
  const author = await communityUser(runId, "cd9", `E2E CD9 ${runId}`);
  const reporter = await communityUser(runId, "cd8", `E2E CD8 ${runId}`).catch(async () => ({ id: (await rows<{ id: string }>(`profiles?select=id&display_name=eq.E2E CD8 ${runId}`))[0].id, name: `E2E CD8 ${runId}` }));
  const tag = `qt${runId}`;
  const keep = await seedPost(author.id, `Bài được bỏ qua #${tag}`);
  const drop = await seedPost(author.id, `Bài sẽ bị ẩn #${tag}`);
  await seedReport(keep, reporter.id, "spam", "Quảng cáo thử");
  await seedReport(drop, reporter.id, "harass", "Xúc phạm thử");
  const row = (body: string) => page.getByRole("article", { name: `Bài của ${author.name}` }).filter({ hasText: body });

  await signIn(page, admin, "/admin/bai-viet?trang-thai=bao-cao");
  await expect(page.getByRole("navigation", { name: "Quản trị" }).getByText(/báo cáo đang chờ/)).toBeAttached();
  await expect(row("Bài được bỏ qua")).toContainText("1 báo cáo chờ xử lý");
  await expect(row("Bài được bỏ qua")).toContainText("Spam hoặc quảng cáo: 1");
  await expect(row("Bài được bỏ qua")).toContainText("Quảng cáo thử");
  // Quản trị không thấy ai đã báo cáo.
  await expect(page.locator("body")).not.toContainText(`E2E CD8 ${runId}`);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);

  await row("Bài được bỏ qua").getByRole("button", { name: "Bỏ qua báo cáo" }).click();
  await expect(row("Bài được bỏ qua")).toHaveCount(0);
  await row("Bài sẽ bị ẩn").getByRole("button", { name: "Ẩn bài" }).click();
  await expect(row("Bài sẽ bị ẩn")).toHaveCount(0);

  const statuses = await rows<{ post_id: string; status: string }>(`post_reports?select=post_id,status&reporter_id=eq.${reporter.id}`);
  expect(statuses.find((s) => s.post_id === keep)?.status).toBe("dismissed");
  expect(statuses.find((s) => s.post_id === drop)?.status).toBe("resolved");

  const guest = await guestPage(page);
  try {
    await guest.page.goto(`/cong-dong?tag=${tag}`);
    await expect(guest.page.getByText("Bài được bỏ qua")).toBeVisible();
    await expect(guest.page.getByText("Bài sẽ bị ẩn")).toHaveCount(0);
  } finally {
    await guest.close();
  }
});

test("bài bị từ chối: có liên kết, quá 5 bài mỗi giờ; ô nhập vẫn giữ nội dung", async ({ page }) => {
  const { runId } = testData();
  const user = await communityUser(runId, "cd3", `E2E CD3 ${runId}`);
  await signIn(page, user, "/cong-dong");
  const box = composer(page).getByLabel("Nội dung bài đăng");
  await box.fill("Xem phim này ở http://example.com nhé");
  await composer(page).getByRole("button", { name: "Đăng", exact: true }).click();
  await expect(composer(page).getByRole("alert")).toContainText("liên kết");
  await expect(box).toHaveValue("Xem phim này ở http://example.com nhé");

  for (let i = 0; i < 5; i++) await seedPost(user.id, `Bài có sẵn số ${i} ${runId}`);
  await box.fill("Bài thứ sáu");
  await composer(page).getByRole("button", { name: "Đăng", exact: true }).click();
  await expect(composer(page).getByRole("alert")).toContainText("5 bài");
  await expect(box).toHaveValue("Bài thứ sáu");
});

test("tài khoản chưa đặt tên hiển thị được nhắc đặt tên thay vì thấy ô soạn", async ({ page }) => {
  const { runId } = testData();
  const user = await communityUser(runId, "cd4", null);
  await signIn(page, user, "/cong-dong");
  await expect(page.getByText("Bạn cần đặt tên hiển thị trước khi đăng bài.")).toBeVisible();
  await expect(composer(page)).toHaveCount(0);
});

test("quản trị ẩn bài: khách không thấy, chủ bài thấy kèm nhãn; hiện lại thì khách thấy", async ({ page }) => {
  const { runId, admin } = testData();
  const owner = await communityUser(runId, "cd5", `E2E CD5 ${runId}`);
  const tag = `an${runId}`;
  const body = `Bài sẽ bị ẩn #${tag}`;
  await seedPost(owner.id, body);
  const adminRow = () => page.getByRole("article", { name: `Bài của ${owner.name}` }).filter({ hasText: body });

  await signIn(page, admin, "/admin/bai-viet");
  await adminRow().getByRole("button", { name: "Ẩn bài" }).click();
  await expect(adminRow()).toHaveCount(0);

  const guest = await guestPage(page);
  try {
    await guest.page.goto(`/cong-dong?tag=${tag}`);
    await expect(guest.page.getByText("Chưa có bài nào ở mục này.")).toBeVisible();
    // Chủ bài vẫn thấy bài của mình, kèm nhãn.
    await signIn(guest.page, owner, `/cong-dong?tag=${tag}`);
    await expect(guest.page.getByText("Đang bị ẩn: chỉ mình bạn thấy bài này")).toBeVisible();
  } finally {
    await guest.close();
  }

  await page.goto("/admin/bai-viet?trang-thai=an");
  await adminRow().getByRole("button", { name: "Hiện lại" }).click();
  await expect(adminRow()).toHaveCount(0);
  const reader = await guestPage(page);
  try {
    await reader.page.goto(`/cong-dong?tag=${tag}`);
    await expect(reader.page.getByText(body)).toBeVisible();
  } finally {
    await reader.close();
  }
});

test("khách bị chuyển tới đăng nhập khi vào quản trị bài; 360px không tràn ngang", async ({ page }) => {
  const { runId } = testData();
  const response = await page.goto("/admin/bai-viet");
  expect(response?.url()).toContain("/dang-nhap");
  await page.setViewportSize({ width: 360, height: 800 });
  for (const path of ["/cong-dong", "/cong-dong?muc=trending", "/cong-dong?muc=review", `/cong-dong?tag=khach${runId}`]) {
    await page.goto(path);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), path).toBeLessThanOrEqual(0);
  }
});
