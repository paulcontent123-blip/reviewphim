import { expect, test, type Page } from "@playwright/test";
import { isoToVnLocal } from "../src/lib/news";
import { rows, seedNews, testData } from "./data";
import { signIn } from "./session";

type Db = { id: string; status: string; published_at: string | null; trashed_at: string | null; featured: boolean; title: string; body: string; category: string; slug: string };
const dbRow = async (slug: string) => (await rows<Db>(`news?select=id,status,published_at,trashed_at,featured,title,body,category,slug&slug=eq.${slug}`))[0];
const adminPage = async (page: Page, path = "/admin/tin-tuc") => {
  // Mọi hộp thoại (xác nhận xóa, cảnh báo rời trang) được chấp nhận để test không bị treo.
  page.on("dialog", (d) => void d.accept());
  await signIn(page, testData().admin, path);
};
const rowOf = (page: Page, title: string) => page.getByRole("row").filter({ hasText: title });
const notice = (page: Page) => page.getByRole("status").first();
// Next.js luôn có sẵn một phần tử role="alert" để đọc tên trang khi chuyển trang.
const errorAlert = (page: Page) => page.locator('[role="alert"]:not(#__next-route-announcer__)');
const bulk = async (page: Page, action: string) => {
  await page.getByLabel("Thao tác hàng loạt").selectOption(action);
  await page.getByRole("button", { name: "Áp dụng" }).click();
};

test("quản trị tin tức: khách bị chuyển tới đăng nhập, người thường nhận 404 ở mọi trang", async ({ page, request }) => {
  const { runId } = testData();
  const draft = await seedNews(runId, "perm", { status: "draft" });
  for (const path of ["/admin/tin-tuc", "/admin/tin-tuc/moi", `/admin/tin-tuc/${draft.id}`, `/admin/tin-tuc/${draft.id}/xem-truoc`]) {
    const res = await request.get(path, { maxRedirects: 0 });
    expect(res.status(), path).toBe(307);
    expect(res.headers().location, path).toContain(`/dang-nhap?next=${encodeURIComponent(path)}`);
  }
  await signIn(page, testData(), "/");
  for (const path of ["/admin/tin-tuc", "/admin/tin-tuc/moi", `/admin/tin-tuc/${draft.id}`, `/admin/tin-tuc/${draft.id}/xem-truoc`]) {
    expect((await page.goto(path))?.status(), path).toBe(404);
  }
});

test("quản trị tin tức: mục Tin tức ở thanh quản trị và nút nhanh ở Dashboard", async ({ page }) => {
  await adminPage(page, "/admin");
  const nav = page.getByRole("navigation", { name: "Quản trị", exact: true });
  await expect(nav.getByRole("link", { name: "Tin tức" })).toHaveAttribute("href", "/admin/tin-tuc");
  await expect(page.getByRole("link", { name: /Đăng bài tin tức/ })).toHaveAttribute("href", "/admin/tin-tuc/moi");
  await nav.getByRole("link", { name: "Tin tức" }).click();
  await expect(page).toHaveURL("/admin/tin-tuc");
  await expect(nav.getByRole("link", { name: "Tin tức" })).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("heading", { level: 1, name: "Bài viết" })).toBeVisible();
});

test("soạn bài: vòng đời nháp, đăng, sửa kèm lịch sử, hẹn giờ, thùng rác, khôi phục, xóa vĩnh viễn", async ({ page, request }) => {
  // Một bài đi hết vòng đời với nhiều lần tải trang: máy CI cần hơn 30 giây (gấp ba thời gian mặc định).
  test.slow();
  const { runId } = testData();
  const slug = `e2e-${runId}-vong-doi`;
  const title = `Bài vòng đời ${runId}`;
  await adminPage(page, "/admin/tin-tuc/moi");

  // Tiêu đề, đường dẫn tự tạo và sửa được.
  await page.getByLabel("Tiêu đề", { exact: true }).fill(title);
  await expect(page.getByText(`/tin-tuc/bai-vong-doi-${runId}`)).toBeVisible();
  await page.getByRole("button", { name: "Sửa", exact: true }).click();
  await page.getByLabel("Đường dẫn", { exact: true }).fill(slug);
  await page.getByRole("button", { name: "Xong" }).click();
  await expect(page.getByText(`/tin-tuc/${slug}`)).toBeVisible();

  // Thanh công cụ Markdown và xem trước.
  const content = page.getByLabel("Nội dung", { exact: true });
  await content.fill("Nội dung ban đầu của bài thử vòng đời, đủ dài để đăng.");
  await content.evaluate((el: HTMLTextAreaElement) => {
    el.focus();
    el.setSelectionRange(9, 17);
  });
  await page.getByRole("button", { name: "Đậm" }).click();
  await expect(content).toHaveValue("Nội dung **ban đầu** của bài thử vòng đời, đủ dài để đăng.");
  await page.getByRole("tab", { name: "Xem trước" }).click();
  await expect(page.getByLabel("Xem trước nội dung").locator("strong", { hasText: "ban đầu" })).toBeVisible();
  await page.getByRole("tab", { name: "Soạn thảo" }).click();
  await expect(page.getByText(/\d+ từ · khoảng 1 phút đọc/)).toBeVisible();

  await page.getByRole("radio", { name: "Phim Việt" }).check();
  await page.getByRole("textbox", { name: "Thẻ", exact: true }).fill(`e2e-${runId}, vòng đời`);
  await page.getByRole("textbox", { name: "Tóm tắt" }).fill("Tóm tắt bài vòng đời");
  await page.getByRole("textbox", { name: "Tên nguồn" }).fill("Nguồn vòng đời");
  await page.getByRole("textbox", { name: "Liên kết nguồn" }).fill("https://example.com/nguon-vong-doi");

  // Lưu nháp: khách chưa thấy.
  await page.getByRole("button", { name: "Lưu nháp" }).click();
  await expect(page).toHaveURL(/\/admin\/tin-tuc\/[0-9a-f-]{36}\?luu=draft$/);
  await expect(notice(page)).toHaveText("Đã lưu nháp.");
  const draft = await dbRow(slug);
  expect(draft).toMatchObject({ status: "draft", published_at: null, title });
  expect((await request.get(`/tin-tuc/${slug}`)).status()).toBe(404);
  // Sau khi lưu xong, rời trang không bị cảnh báo.
  expect(await page.evaluate(() => !window.dispatchEvent(new Event("beforeunload", { cancelable: true })))).toBe(false);

  // Đăng: hiện ở trang bài, danh sách, trang chủ và sitemap.
  await page.getByRole("button", { name: "Đăng", exact: true }).click();
  await expect(notice(page)).toContainText("Đã đăng bài");
  const live = await dbRow(slug);
  expect(live.status).toBe("published");
  expect(live.published_at).not.toBeNull();
  expect((await request.get(`/tin-tuc/${slug}`)).status()).toBe(200);
  expect(await (await request.get(`/tin-tuc?the=e2e-${runId}`)).text()).toContain(title);
  expect(await (await request.get("/")).text()).toContain(title);
  expect(await (await request.get("/sitemap.xml")).text()).toContain(`/tin-tuc/${slug}`);

  // Sửa: ngày đăng giữ nguyên, lịch sử sửa có một bản, khôi phục chỉ nạp vào khung soạn.
  await page.getByLabel("Tiêu đề", { exact: true }).fill(`${title} (đã sửa)`);
  await content.fill("Nội dung đã sửa của bài thử vòng đời, vẫn đủ dài để đăng.");
  await expect(page.getByRole("button", { name: "Cập nhật" })).toBeVisible();
  // Có thay đổi chưa lưu thì rời trang bị cảnh báo.
  expect(await page.evaluate(() => !window.dispatchEvent(new Event("beforeunload", { cancelable: true })))).toBe(true);
  await page.getByRole("button", { name: "Cập nhật" }).click();
  // Thông báo của lần đăng trước vẫn còn trên màn hình nên phải chờ chính dữ liệu đổi.
  await expect.poll(async () => (await dbRow(slug)).title).toBe(`${title} (đã sửa)`);
  const edited = await dbRow(slug);
  expect(edited.published_at).toBe(live.published_at);
  expect(await rows(`news_revisions?select=id&news_id=eq.${edited.id}`)).toHaveLength(1);

  const history = page.getByRole("region", { name: "Lịch sử sửa" });
  await expect(history).toBeVisible();
  await history.getByRole("button", { name: "Khôi phục" }).click();
  await expect(history.getByRole("status")).toContainText("Đã nạp bản");
  await expect(content).toHaveValue("Nội dung **ban đầu** của bài thử vòng đời, đủ dài để đăng.");
  expect((await dbRow(slug)).body).toBe("Nội dung đã sửa của bài thử vòng đời, vẫn đủ dài để đăng.");

  // Hẹn giờ: khách chưa thấy. Lần lưu này mang theo tiêu đề của bản vừa khôi phục.
  await page.getByRole("radio", { name: "Lên lịch" }).check();
  await expect(page.getByRole("button", { name: "Lên lịch", exact: true })).toBeVisible();
  await page.getByLabel("Ngày giờ đăng (giờ Việt Nam)").fill(isoToVnLocal(new Date(Date.now() + 86400_000).toISOString()));
  await page.getByRole("button", { name: "Lên lịch", exact: true }).click();
  await expect(notice(page)).toHaveText("Đã lên lịch đăng bài.");
  const scheduled = await dbRow(slug);
  expect(scheduled.status).toBe("published");
  expect(Date.parse(scheduled.published_at as string)).toBeGreaterThan(Date.now());
  expect((await request.get(`/tin-tuc/${slug}`)).status()).toBe(404);
  await page.goto(`/admin/tin-tuc?q=${runId}&trang-thai=scheduled`);
  await expect(rowOf(page, title)).toContainText("— Đã lên lịch");

  // Đăng ngay bài đang hẹn giờ: ngày đăng về bây giờ, khách thấy ngay.
  await page.goto(`/admin/tin-tuc/${scheduled.id}`);
  await page.getByRole("radio", { name: "Đăng ngay" }).check();
  await page.getByRole("button", { name: "Đăng", exact: true }).click();
  await expect(notice(page)).toContainText("Đã đăng bài");
  expect(Date.parse((await dbRow(slug)).published_at as string)).toBeLessThanOrEqual(Date.now() + 5000);
  expect((await request.get(`/tin-tuc/${slug}`)).status()).toBe(200);

  // Thùng rác từ trang soạn, rồi khôi phục.
  await page.getByRole("button", { name: "Bỏ vào thùng rác" }).click();
  await expect(page).toHaveURL(/\/admin\/tin-tuc\?.*da-xu-ly=1/);
  await expect(notice(page)).toHaveText("1 bài đã bỏ vào thùng rác.");
  const trashed = await dbRow(slug);
  expect(trashed.status).toBe("trashed");
  expect(trashed.trashed_at).not.toBeNull();
  expect((await request.get(`/tin-tuc/${slug}`)).status()).toBe(404);
  await page.goto(`/admin/tin-tuc/${trashed.id}`);
  await expect(page.getByText("đang ở Thùng rác")).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Nội dung" })).toHaveCount(0);
  await page.getByRole("button", { name: "Khôi phục" }).click();
  await expect(notice(page)).toHaveText("1 bài đã được khôi phục.");
  expect(await dbRow(slug)).toMatchObject({ status: "draft", trashed_at: null });

  // Xóa vĩnh viễn từ Thùng rác.
  await page.goto(`/admin/tin-tuc?q=${runId}`);
  await rowOf(page, title).getByRole("button", { name: "Bỏ vào thùng rác" }).click();
  await expect(notice(page)).toHaveText("1 bài đã bỏ vào thùng rác.");
  await page.goto(`/admin/tin-tuc?q=${runId}&trang-thai=trashed`);
  await rowOf(page, title).getByRole("button", { name: "Xóa vĩnh viễn" }).click();
  await expect(notice(page)).toHaveText("1 bài đã bị xóa vĩnh viễn.");
  expect(await rows(`news?select=id&slug=eq.${slug}`)).toEqual([]);
});

test("soạn bài: báo lỗi tiếng Việt và giữ nguyên nội dung đã nhập", async ({ page }) => {
  const { runId } = testData();
  const taken = await seedNews(runId, "trung-duong-dan");
  await adminPage(page, "/admin/tin-tuc/moi");
  const alert = errorAlert(page);
  const title = page.getByLabel("Tiêu đề", { exact: true });
  const content = page.getByLabel("Nội dung", { exact: true });

  await title.fill("Ngắn");
  await page.getByRole("button", { name: "Lưu nháp" }).click();
  await expect(alert).toHaveText("Tiêu đề dài từ 5 đến 150 ký tự.");
  await expect(title).toHaveValue("Ngắn");

  await title.fill(`Bài chưa đủ nội dung ${runId}`);
  await content.fill("ngắn");
  await page.getByRole("button", { name: "Đăng", exact: true }).click();
  await expect(alert).toHaveText("Bài cần nội dung ít nhất 20 ký tự mới đăng được.");
  await expect(content).toHaveValue("ngắn");

  await content.fill("Nội dung đủ dài để lưu nháp thành công cho bài thử này.");
  await page.getByRole("textbox", { name: "Địa chỉ ảnh" }).fill("http://example.com/a.jpg");
  await page.getByRole("button", { name: "Lưu nháp" }).click();
  await expect(alert).toHaveText("Địa chỉ ảnh phải là link https đầy đủ.");
  await page.getByRole("textbox", { name: "Địa chỉ ảnh" }).fill("");

  await page.getByRole("button", { name: "Sửa", exact: true }).click();
  await page.getByLabel("Đường dẫn", { exact: true }).fill(taken.slug);
  await page.getByRole("button", { name: "Xong" }).click();
  await page.getByRole("button", { name: "Lưu nháp" }).click();
  await expect(alert).toHaveText("Đường dẫn này đã có bài khác dùng. Hãy đổi đường dẫn.");
  await expect(content).toHaveValue("Nội dung đủ dài để lưu nháp thành công cho bài thử này.");
  expect(await rows(`news?select=id&title=eq.${encodeURIComponent(`Bài chưa đủ nội dung ${runId}`)}`)).toEqual([]);
});

test("màn hình Bài viết: số lượng theo trạng thái, tìm, lọc thể loại và tháng, sắp xếp, hành động từng dòng", async ({ page }) => {
  const { runId } = testData();
  const mark = `ds-${runId}`;
  const tomorrow = new Date(Date.now() + 86400_000).toISOString();
  const alpha = await seedNews(runId, "alpha", { title: `Alpha ${mark}`, category: "han-quoc" });
  const beta = await seedNews(runId, "beta", { title: `Beta ${mark}`, status: "draft", category: "han-quoc" });
  const gamma = await seedNews(runId, "gamma", { title: `Gamma ${mark}`, published_at: tomorrow, category: "phim-viet" });
  await adminPage(page);

  const status = page.getByRole("navigation", { name: "Lọc trạng thái" });
  for (const label of ["Tất cả", "Đã đăng", "Đã lên lịch", "Nháp", "Thùng rác"]) await expect(status.getByRole("link", { name: new RegExp(`^${label} \\(\\d`) })).toBeVisible();
  await expect(status.getByRole("link", { name: /^Tất cả/ })).toHaveAttribute("aria-current", "page");

  const q = `q=${mark}`;
  // Chỉ lọc "Tất cả": thấy cả ba, không có bài thùng rác.
  await page.goto(`/admin/tin-tuc?${q}`);
  for (const t of [alpha, beta, gamma]) await expect(rowOf(page, t.title)).toBeVisible();
  await page.goto(`/admin/tin-tuc?${q}&trang-thai=draft`);
  await expect(rowOf(page, beta.title)).toContainText("— Nháp");
  await expect(rowOf(page, alpha.title)).toHaveCount(0);
  await page.goto(`/admin/tin-tuc?${q}&trang-thai=scheduled`);
  await expect(rowOf(page, gamma.title)).toContainText("— Đã lên lịch");
  await page.goto(`/admin/tin-tuc?${q}&trang-thai=published`);
  await expect(rowOf(page, alpha.title)).toBeVisible();
  await expect(rowOf(page, gamma.title)).toHaveCount(0);

  // Thể loại, tháng, không có kết quả.
  await page.goto(`/admin/tin-tuc?${q}&muc=han-quoc`);
  await expect(rowOf(page, alpha.title)).toBeVisible();
  await expect(rowOf(page, gamma.title)).toHaveCount(0);
  const vn = new Date(Date.now() + 7 * 3600_000);
  const month = `${vn.getUTCFullYear()}-${String(vn.getUTCMonth() + 1).padStart(2, "0")}`;
  await page.goto(`/admin/tin-tuc?${q}&thang=${month}`);
  await expect(rowOf(page, alpha.title)).toBeVisible();
  await page.goto(`/admin/tin-tuc?${q}&thang=2020-01`);
  await expect(page.getByText("Không có bài viết nào.")).toBeVisible();

  // Bộ lọc dạng form (không cần JavaScript) giữ lại giá trị đã chọn.
  await page.goto("/admin/tin-tuc");
  await page.getByRole("searchbox", { name: "Tìm bài viết" }).fill(mark);
  await page.getByLabel("Lọc theo thể loại").selectOption("phim-viet");
  await page.getByRole("button", { name: "Lọc" }).click();
  await expect(page).toHaveURL(new RegExp(`q=${mark}.*muc=phim-viet`));
  await expect(rowOf(page, gamma.title)).toBeVisible();
  await expect(rowOf(page, alpha.title)).toHaveCount(0);
  await expect(page.getByRole("searchbox", { name: "Tìm bài viết" })).toHaveValue(mark);

  // Sắp xếp theo tiêu đề tăng và giảm.
  const titles = async () => (await page.getByRole("row").filter({ hasText: mark }).locator("strong").allInnerTexts()).map((s) => s.split(" — ")[0].trim());
  await page.goto(`/admin/tin-tuc?${q}&sap-xep=tieu-de&thu-tu=asc`);
  expect(await titles()).toEqual([`Alpha ${mark}`, `Beta ${mark}`, `Gamma ${mark}`]);
  await page.goto(`/admin/tin-tuc?${q}&sap-xep=tieu-de`);
  expect(await titles()).toEqual([`Gamma ${mark}`, `Beta ${mark}`, `Alpha ${mark}`]);

  // Thao tác dưới tiêu đề đúng đích đến.
  await page.goto(`/admin/tin-tuc?${q}`);
  await expect(rowOf(page, alpha.title).getByRole("link", { name: "Sửa", exact: true })).toHaveAttribute("href", `/admin/tin-tuc/${alpha.id}`);
  await expect(rowOf(page, alpha.title).getByRole("link", { name: "Xem", exact: true })).toHaveAttribute("href", `/tin-tuc/${alpha.slug}`);
  await expect(rowOf(page, beta.title).getByRole("link", { name: "Xem trước" })).toHaveAttribute("href", `/admin/tin-tuc/${beta.id}/xem-truoc`);
  await expect(rowOf(page, gamma.title).getByRole("link", { name: "Xem trước" })).toHaveAttribute("href", `/admin/tin-tuc/${gamma.id}/xem-truoc`);
});

test("thao tác hàng loạt: ghim, bỏ ghim, đăng, thùng rác, khôi phục, xóa vĩnh viễn, báo thiếu lựa chọn", async ({ page, request }) => {
  const { runId } = testData();
  const mark = `bulk-${runId}`;
  const a = await seedNews(runId, "bulk-a", { title: `Hàng loạt A ${mark}` });
  const b = await seedNews(runId, "bulk-b", { title: `Hàng loạt B ${mark}` });
  const c = await seedNews(runId, "bulk-c", { title: `Hàng loạt C ${mark}`, status: "draft" });
  await adminPage(page, `/admin/tin-tuc?q=${mark}`);
  const pick = (t: { title: string }) => page.getByLabel(`Chọn ${t.title}`).check();

  // Thiếu lựa chọn.
  await page.getByLabel("Thao tác hàng loạt").selectOption("feature");
  await page.getByRole("button", { name: "Áp dụng" }).click();
  await expect(errorAlert(page)).toHaveText("Hãy chọn ít nhất một bài.");
  await pick(a);
  await page.getByRole("button", { name: "Áp dụng" }).click();
  await expect(errorAlert(page)).toHaveText("Hãy chọn một thao tác.");

  // Ghim hai bài, rồi bỏ ghim.
  await pick(a);
  await pick(b);
  await expect(page.getByText("Đã chọn 2 bài")).toBeVisible();
  await bulk(page, "feature");
  await expect(notice(page)).toHaveText("2 bài đã được ghim.");
  expect([(await dbRow(a.slug)).featured, (await dbRow(b.slug)).featured]).toEqual([true, true]);
  await expect(rowOf(page, a.title)).toContainText("— Ghim");
  await pick(a);
  await pick(b);
  await bulk(page, "unfeature");
  await expect(notice(page)).toHaveText("2 bài đã bỏ ghim.");

  // Chọn tất cả rồi đăng: chỉ bài nháp đổi (bài đã đăng không tính).
  await page.getByLabel("Chọn tất cả").check();
  await bulk(page, "publish");
  await expect(notice(page)).toHaveText("1 bài đã được đăng.");
  expect((await dbRow(c.slug)).status).toBe("published");
  expect((await request.get(`/tin-tuc/${c.slug}`)).status()).toBe(200);

  // Chuyển về nháp rồi bỏ vào thùng rác hai bài.
  await pick(c);
  await bulk(page, "draft");
  await expect(notice(page)).toHaveText("1 bài đã chuyển về nháp.");
  await pick(a);
  await pick(b);
  await bulk(page, "trash");
  await expect(notice(page)).toHaveText("2 bài đã bỏ vào thùng rác.");
  await expect(rowOf(page, a.title)).toHaveCount(0);
  expect([(await dbRow(a.slug)).status, (await dbRow(b.slug)).status]).toEqual(["trashed", "trashed"]);

  // Trong Thùng rác chỉ có Khôi phục và Xóa vĩnh viễn.
  await page.goto(`/admin/tin-tuc?q=${mark}&trang-thai=trashed`);
  await expect(page.getByLabel("Thao tác hàng loạt").locator("option")).toHaveText(["Thao tác hàng loạt", "Khôi phục", "Xóa vĩnh viễn"]);
  await pick(a);
  await bulk(page, "restore");
  await expect(notice(page)).toHaveText("1 bài đã được khôi phục.");
  expect((await dbRow(a.slug)).status).toBe("draft");
  await pick(b);
  await bulk(page, "delete");
  await expect(notice(page)).toHaveText("1 bài đã bị xóa vĩnh viễn.");
  expect(await rows(`news?select=id&slug=eq.${b.slug}`)).toEqual([]);
});

test("sửa nhanh ngay trong danh sách: đổi tiêu đề, thể loại, thẻ, ghim; báo lỗi trùng đường dẫn", async ({ page }) => {
  const { runId } = testData();
  const one = await seedNews(runId, "quick-1", { title: `Sửa nhanh 1 ${runId}` });
  const two = await seedNews(runId, "quick-2", { title: `Sửa nhanh 2 ${runId}` });
  await adminPage(page, `/admin/tin-tuc?q=${runId}`);

  await rowOf(page, one.title).getByRole("button", { name: "Sửa nhanh" }).click();
  const form = page.getByRole("form", { name: `Sửa nhanh: ${one.title}` });
  await form.getByLabel("Tiêu đề").fill(`Đã sửa nhanh ${runId}`);
  await form.getByLabel("Thể loại").selectOption("hollywood");
  await form.getByLabel("Thẻ", { exact: true }).fill(`e2e-${runId}, nhanh`);
  await form.getByLabel("Ghim làm bài nổi bật").check();
  await form.getByRole("button", { name: "Cập nhật" }).click();
  await expect(rowOf(page, `Đã sửa nhanh ${runId}`)).toContainText("— Ghim");
  await expect(rowOf(page, `Đã sửa nhanh ${runId}`)).toContainText("Hollywood");
  await expect(rowOf(page, `Đã sửa nhanh ${runId}`)).toContainText("#nhanh");
  expect(await dbRow(one.slug)).toMatchObject({ title: `Đã sửa nhanh ${runId}`, category: "hollywood", featured: true });

  // Trùng đường dẫn: báo lỗi, bài không đổi; Hủy đóng form.
  await rowOf(page, two.title).getByRole("button", { name: "Sửa nhanh" }).click();
  const form2 = page.getByRole("form", { name: `Sửa nhanh: ${two.title}` });
  await form2.getByLabel("Đường dẫn").fill(one.slug);
  await form2.getByRole("button", { name: "Cập nhật" }).click();
  await expect(form2.getByRole("alert")).toHaveText("Đường dẫn này đã có bài khác dùng. Hãy đổi đường dẫn.");
  await form2.getByRole("button", { name: "Hủy" }).click();
  await expect(form2).toHaveCount(0);
  expect((await dbRow(two.slug)).slug).toBe(two.slug);
});

test("xem trước bài nháp trong trang quản trị", async ({ page, request }) => {
  const { runId } = testData();
  const draft = await seedNews(runId, "preview", { status: "draft", body: "Nội dung xem trước **đậm** của bản nháp, đủ dài." });
  await adminPage(page, `/admin/tin-tuc/${draft.id}/xem-truoc`);
  await expect(page.getByText("Xem trước (Bản nháp)")).toBeVisible();
  await expect(page.getByRole("heading", { level: 1, name: draft.title })).toBeVisible();
  await expect(page.locator("article strong", { hasText: "đậm" })).toBeVisible();
  // Khách không xem được bản nháp bằng đường dẫn công khai.
  expect((await request.get(`/tin-tuc/${draft.slug}`)).status()).toBe(404);
});

test("quản trị tin tức: thao tác dưới tiêu đề hiện khi rê chuột ở máy tính và luôn hiện ở 360px, không tràn ngang", async ({ page }) => {
  const { runId } = testData();
  const row = await seedNews(runId, "layout", { title: `Bố cục ${runId}` });
  await adminPage(page, `/admin/tin-tuc?q=${runId}`);
  const edit = rowOf(page, row.title).getByRole("button", { name: "Sửa nhanh" });
  const actions = edit.locator("..");
  await page.mouse.move(0, 0);
  await expect(actions).toHaveCSS("opacity", "0");
  await rowOf(page, row.title).hover();
  await expect(actions).toHaveCSS("opacity", "1");

  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto(`/admin/tin-tuc?q=${runId}`);
  await expect(actions).toHaveCSS("opacity", "1");
  expect((await edit.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  await page.goto("/admin/tin-tuc/moi");
  await expect(page.getByLabel("Tiêu đề", { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  const bold = page.getByRole("button", { name: "Đậm" });
  expect((await bold.boundingBox())?.width).toBeGreaterThanOrEqual(44);
});
