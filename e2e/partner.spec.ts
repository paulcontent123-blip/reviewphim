import { expect, test } from "@playwright/test";

test("trang chủ: khối Đối tác & Hợp tác bấm được, dẫn tới trang Hợp tác; không có số liệu hay logo thương hiệu", async ({ page }) => {
  await page.goto("/");
  const block = page.getByRole("region", { name: "Đối tác và Hợp tác" });
  await expect(block).toBeVisible();
  await expect(block).toContainText("Mở rộng hợp tác 2026–2027");
  for (const t of ["Rạp chiếu", "Nền tảng streaming", "Nhà phát hành", "Brand", "Creator", "Trường ĐH"]) await expect(block).toContainText(t);
  await expect(block).not.toContainText(/500K|\d+K\+|CGV|Netflix/);
  const link = block.getByRole("link", { name: /Tìm hiểu/ });
  expect((await link.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  await link.click();
  await expect(page).toHaveURL("/hop-tac");
});

test("trang Hợp tác: sáu hình thức, nút Gửi đề xuất là liên kết mailto, không bảng giá", async ({ page }) => {
  await page.goto("/hop-tac");
  await expect(page.getByRole("heading", { level: 1, name: "Hợp tác & Đối tác" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 3 })).toHaveText([
    "Nhà sản xuất và phát hành",
    "Nền tảng streaming",
    "Rạp chiếu",
    "Brand và quảng cáo",
    "Creator và reviewer",
    "Trường đại học và tổ chức",
  ]);
  await expect(page.getByRole("link", { name: /Gửi đề xuất/ })).toHaveAttribute("href", /^mailto:hop-tac@example\.com\?subject=/);
  await expect(page.locator("main")).not.toContainText(/\d+\.\d{3}\s*đ|500K|impression|subscribers/i);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/hop-tac$/);
});

test("khối và trang Hợp tác không tràn ngang ở 360px", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  for (const path of ["/", "/hop-tac"]) {
    await page.goto(path);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), path).toBeLessThanOrEqual(0);
  }
  await page.goto("/");
  const link = page.getByRole("region", { name: "Đối tác và Hợp tác" }).getByRole("link", { name: /Tìm hiểu/ });
  await expect(link).toBeVisible();
});
