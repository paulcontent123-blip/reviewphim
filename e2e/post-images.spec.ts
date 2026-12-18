import { expect, test } from "@playwright/test";
import { communityUser, removeStoredImages, rows, storedImages, testData } from "./data";
import { signIn } from "./session";

// PNG 4x4 hợp lệ; trình duyệt thu nhỏ rồi đổi sang WebP trước khi tải lên.
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAQAAAAECAIAAAAmkwkpAAAAEElEQVR4nGM4YaMBRwzEcQDxwxLBXOwG1wAAAABJRU5ErkJggg==", "base64");

test("đăng bài kèm ảnh: ảnh hiện trong bài, lưu đúng thư mục, xóa bài thì ảnh bị xóa", async ({ page }) => {
  const { runId } = testData();
  const user = await communityUser(runId, "cd10", `E2E CD10 ${runId}`);
  await signIn(page, user, "/cong-dong");
  const composer = page.getByRole("form", { name: "Đăng bài" });
  await composer.getByLabel("Nội dung bài đăng").fill(`Bài có ảnh #anh${runId}`);
  await composer.getByLabel("Thêm ảnh").setInputFiles({ name: "thu.png", mimeType: "image/png", buffer: PNG });
  await expect(composer.getByRole("list", { name: "Ảnh đã chọn" }).getByRole("img")).toHaveCount(1);
  // File không phải ảnh bị từ chối ngay ở trình duyệt.
  await composer.getByLabel("Thêm ảnh").setInputFiles({ name: "x.pdf", mimeType: "application/pdf", buffer: Buffer.from("x") });
  await expect(composer.getByRole("alert")).toContainText("JPEG, PNG hoặc WebP");
  await composer.getByRole("button", { name: "Đăng", exact: true }).click();
  await expect(composer.getByLabel("Nội dung bài đăng")).toHaveValue("");

  const mine = page.getByRole("article", { name: `Bài của ${user.name}` });
  const img = mine.getByRole("img", { name: `Ảnh trong bình luận của ${user.name}` });
  await expect(img).toBeVisible();
  await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.naturalWidth)).toBeGreaterThan(0);

  const [post] = await rows<{ id: string; images: string[] }>(`posts?select=id,images&author_id=eq.${user.id}`);
  expect(post.images).toHaveLength(1);
  expect(post.images[0]).toMatch(new RegExp(`^${user.id}/[0-9a-f-]{36}\\.webp$`));
  const url = await img.getAttribute("src");
  expect(url).toContain(`/storage/v1/object/public/post-images/${post.images[0]}`);
  expect((await page.request.get(url!)).status()).toBe(200);
  expect(await storedImages(user.id)).toEqual([post.images[0]]);

  // Xóa bài thì file ảnh cũng bị xóa.
  page.once("dialog", (d) => d.accept());
  await mine.getByRole("button", { name: "Xóa" }).click();
  await expect(mine).toHaveCount(0);
  // Đọc thẳng Storage: địa chỉ công khai có thể còn nằm trong bộ nhớ đệm CDN một lúc.
  await expect.poll(() => storedImages(user.id)).toEqual([]);
});

test("ô soạn bài ở 360px không tràn ngang khi có ảnh", async ({ page }) => {
  const { runId } = testData();
  const user = await communityUser(runId, "cd11", `E2E CD11 ${runId}`);
  await page.setViewportSize({ width: 360, height: 800 });
  await signIn(page, user, "/cong-dong");
  const composer = page.getByRole("form", { name: "Đăng bài" });
  await composer.getByLabel("Thêm ảnh").setInputFiles({ name: "thu.png", mimeType: "image/png", buffer: PNG });
  await expect(composer.getByRole("list", { name: "Ảnh đã chọn" }).getByRole("img")).toHaveCount(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  await removeStoredImages(user.id);
});

// Gọi thẳng API Storage và PostgREST bằng phiên của người dùng, như người dùng có ý xấu (không qua giao diện).
test("gọi thẳng API: luật của Storage và database từ chối ảnh sai", async ({ request }) => {
  const { runId } = testData();
  const a = await communityUser(runId, "cd12", `E2E CD12 ${runId}`);
  const b = await communityUser(runId, "cd13", `E2E CD13 ${runId}`);
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
  const login = await request.post(`${base}/auth/v1/token?grant_type=password`, { headers: { apikey: anonKey }, data: { email: a.email, password: a.password } });
  const token = (await login.json()).access_token as string;
  const headers = { apikey: anonKey, authorization: `Bearer ${token}` };
  const put = (name: string, body: Buffer, type = "image/webp") =>
    request.post(`${base}/storage/v1/object/post-images/${name}`, { headers: { ...headers, "content-type": type }, data: body });
  const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

  // Đúng thư mục của mình: được. Thư mục người khác, tên sai dạng, không phải WebP, quá 2 MB: bị từ chối.
  expect((await put(`${a.id}/${id(1)}.webp`, PNG)).ok()).toBe(true);
  expect((await put(`${b.id}/${id(2)}.webp`, PNG)).ok()).toBe(false);
  expect((await put(`${a.id}/anh.webp`, PNG)).ok()).toBe(false);
  expect((await put(`${a.id}/${id(3)}.webp`, PNG, "image/png")).ok()).toBe(false);
  expect((await put(`${a.id}/${id(4)}.webp`, Buffer.alloc(2 * 1024 * 1024 + 1))).ok()).toBe(false);
  expect(await storedImages(a.id)).toEqual([`${a.id}/${id(1)}.webp`]);
  expect(await storedImages(b.id)).toEqual([]);

  // Gắn ảnh vào bài: ảnh của người khác, file không có thật, 4 ảnh đều bị database từ chối; ảnh của mình thì được.
  const post = (images: string[]) =>
    request.post(`${base}/rest/v1/posts`, { headers: { ...headers, "content-type": "application/json" }, data: { author_id: a.id, body: "Bài thử gọi thẳng API", images } });
  expect((await post([`${b.id}/${id(2)}.webp`])).ok()).toBe(false);
  expect((await post([`${a.id}/${id(9)}.webp`])).ok()).toBe(false);
  expect((await post([1, 5, 6, 7].map((n) => `${a.id}/${id(n)}.webp`))).ok()).toBe(false);
  expect((await post([`${a.id}/${id(1)}.webp`])).ok()).toBe(true);
  await removeStoredImages(a.id);
});
