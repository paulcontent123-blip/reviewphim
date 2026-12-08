import { expect, test } from "@playwright/test";
import { seedNews, testData } from "./data";

const body = [
  "Đoạn mở đầu có **chữ đậm** và liên kết [trang ngoài](https://example.com/bai-goc).",
  "",
  "<script>window.__xss = 1</script>",
  "",
  "<b>html thô không được chạy</b>",
  "",
  "![ảnh chèn](https://example.com/anh.jpg)",
  "",
  "## Tiêu đề phụ",
].join("\n");

test("tin tức: khách chỉ thấy bài đã đăng; nháp, lịch, thùng rác không có (danh sách và trang bài)", async ({ page, request }) => {
  const { runId } = testData();
  const tag = `e2e-${runId}`;
  const tomorrow = new Date(Date.now() + 86400_000).toISOString();
  const live = await seedNews(runId, "live", { body });
  const draft = await seedNews(runId, "draft", { status: "draft" });
  const later = await seedNews(runId, "later", { published_at: tomorrow });
  const trashed = await seedNews(runId, "trash", { status: "trashed" });

  await page.goto(`/tin-tuc?the=${tag}`);
  await expect(page.getByRole("heading", { level: 1, name: /Tin tức điện ảnh/ })).toBeVisible();
  await expect(page.getByRole("link", { name: new RegExp(live.title) }).first()).toBeVisible();
  for (const hidden of [draft, later, trashed]) await expect(page.getByText(hidden.title)).toHaveCount(0);
  await expect(page.getByText(`#${tag}`).first()).toBeVisible();

  expect((await request.get(`/tin-tuc/${live.slug}`)).status()).toBe(200);
  for (const hidden of [draft, later, trashed]) expect((await request.get(`/tin-tuc/${hidden.slug}`)).status(), hidden.slug).toBe(404);
});

test("trang bài: nội dung Markdown an toàn (không chạy HTML, không ảnh chèn), liên kết ngoài nofollow, thẻ, nguồn, chia sẻ", async ({ page }) => {
  const { runId } = testData();
  const live = await seedNews(runId, "safe", { body, source_name: "Nguồn thử", source_url: "https://example.com/nguon", excerpt: "Tóm tắt của bài thử." });
  await page.goto(`/tin-tuc/${live.slug}`);

  const article = page.locator("article");
  await expect(article.getByRole("heading", { level: 1, name: live.title })).toBeVisible();
  await expect(article.getByText("Tóm tắt của bài thử.")).toBeVisible();
  await expect(article.locator("strong", { hasText: "chữ đậm" })).toBeVisible();
  await expect(article.getByRole("heading", { level: 2, name: "Tiêu đề phụ" })).toBeVisible();
  // HTML thô và ảnh chèn không được dựng thành phần tử.
  expect(await article.locator("script").count()).toBe(0);
  expect(await article.locator("b").count()).toBe(0);
  expect(await article.locator("img").count()).toBe(0);
  expect(await page.evaluate(() => (window as unknown as { __xss?: number }).__xss)).toBeUndefined();

  const external = article.getByRole("link", { name: "trang ngoài" });
  await expect(external).toHaveAttribute("href", "https://example.com/bai-goc");
  await expect(external).toHaveAttribute("rel", /nofollow/);
  await expect(external).toHaveAttribute("target", "_blank");
  const source = article.getByRole("link", { name: "Nguồn thử" });
  await expect(source).toHaveAttribute("href", "https://example.com/nguon");
  await expect(source).toHaveAttribute("rel", /nofollow/);
  await expect(article.getByRole("link", { name: `#e2e-${runId}` })).toHaveAttribute("href", `/tin-tuc?the=e2e-${runId}`);
  await expect(article.getByRole("button", { name: "Chia sẻ" })).toBeVisible();

  // SEO: tiêu đề, canonical và dữ liệu có cấu trúc NewsArticle.
  await expect(page).toHaveTitle(new RegExp(live.title));
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", new RegExp(`/tin-tuc/${live.slug}$`));
  const ld = JSON.parse((await page.locator('script[type="application/ld+json"]').first().textContent()) ?? "{}");
  expect(ld["@type"]).toBe("NewsArticle");
  expect(ld.headline).toBe(live.title);
});

test("trang bài: nhãn thể loại và liên kết bài cùng thể loại", async ({ page }) => {
  const { runId } = testData();
  const a = await seedNews(runId, "rel-a", { category: "giai-thuong" });
  const b = await seedNews(runId, "rel-b", { category: "giai-thuong" });
  await page.goto(`/tin-tuc/${a.slug}`);
  await expect(page.locator("article").getByRole("link", { name: "Giải thưởng", exact: true })).toHaveAttribute("href", "/tin-tuc?muc=giai-thuong");
  const related = page.getByRole("region", { name: "Bài cùng thể loại" });
  await expect(related.getByRole("link", { name: new RegExp(b.title) })).toBeVisible();
  await expect(related.getByRole("link", { name: new RegExp(a.title) })).toHaveCount(0);
});

test("danh sách: tab thể loại là liên kết, lọc theo thể loại và theo thẻ, bài ghim lên khối nổi bật", async ({ page }) => {
  const { runId } = testData();
  const tag = `e2e-${runId}`;
  const viet = await seedNews(runId, "cat-viet", { category: "phim-viet" });
  const han = await seedNews(runId, "cat-han", { category: "han-quoc", featured: true });
  await page.goto(`/tin-tuc?the=${tag}&muc=han-quoc`);
  await expect(page.getByRole("link", { name: new RegExp(han.title) }).first()).toBeVisible();
  await expect(page.getByText(viet.title)).toHaveCount(0);

  await page.goto("/tin-tuc?muc=han-quoc");
  const tabs = page.getByRole("navigation", { name: "Thể loại tin tức" });
  await expect(tabs.getByRole("link", { name: /Hàn Quốc/ })).toHaveAttribute("aria-current", "page");
  await expect(tabs.getByRole("link", { name: "Tất cả" })).not.toHaveAttribute("aria-current", "page");
  // Bài ghim của thể loại nằm ở khối nổi bật.
  await expect(page.getByRole("region", { name: "Bài nổi bật" }).getByRole("link", { name: new RegExp(han.title) })).toBeVisible();

  await page.goto("/tin-tuc?muc=khong-co");
  await expect(tabs.getByRole("link", { name: "Tất cả" })).toHaveAttribute("aria-current", "page");
});

test("tin tức: 360px không tràn ngang (danh sách và trang bài)", async ({ page }) => {
  const { runId } = testData();
  const live = await seedNews(runId, "mobile", { body });
  await page.setViewportSize({ width: 360, height: 800 });
  for (const path of [`/tin-tuc?the=e2e-${runId}`, `/tin-tuc/${live.slug}`]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), path).toBeLessThanOrEqual(0);
  }
});
