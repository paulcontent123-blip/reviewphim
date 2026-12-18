import { existsSync } from "node:fs";
import { defineConfig, devices } from "@playwright/test";
import { assertAllowedProject } from "./e2e/data";

// Trên máy đọc .env.local; CI đặt biến môi trường sẵn.
if (existsSync(".env.local")) process.loadEnvFile(".env.local");
// Kiểm tra trước khi build và trước mọi lệnh ghi.
assertAllowedProject();

const PORT = 3200;
// Khối "Đối tác & Hợp tác" cần email liên hệ (T53); đặt giá trị thử cho bản build của E2E (lấy lúc build).
process.env.NEXT_PUBLIC_PARTNER_EMAIL ??= "hop-tac@example.com";

// T54: mặc định web ẩn xem phim và tin tức; E2E hiện có kiểm tra cả hai nên build với công tắc bật.
process.env.NEXT_PUBLIC_WATCH_ENABLED ??= "true";
process.env.NEXT_PUBLIC_NEWS_ENABLED ??= "true";
process.env.NEXT_PUBLIC_IMAGES_ENABLED ??= "true";

export default defineConfig({
  testDir: "e2e",
  globalSetup: "./e2e/global-setup.ts",
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  reporter: "list",
  // Đăng nhập và server action nói chuyện với Supabase ở xa, có lúc quá 5 giây mặc định làm test đỏ ngẫu nhiên (cả trên máy lẫn CI).
  timeout: process.env.CI ? 60_000 : 30_000,
  expect: { timeout: 15_000 },
  // Không ghi trace: trace chứa phiên đăng nhập của tài khoản thử.
  use: { baseURL: `http://127.0.0.1:${PORT}`, trace: "off" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: `npm run build && npm run start -- -p ${PORT}`,
    url: `http://127.0.0.1:${PORT}/robots.txt`,
    timeout: 300_000,
    reuseExistingServer: false,
  },
});
