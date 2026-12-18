/**
 * Công tắc tính năng tạm ẩn (T54). Đặt bằng biến môi trường ở Vercel, đổi xong phải deploy lại.
 * Mặc định tắt: web chỉ làm review, chưa có giấy phép đăng phim hay tin tức. Code các phần này vẫn giữ để bật lại.
 */
const on = (v: string | undefined) => v?.trim().toLowerCase() === "true";

/** Phần xem phim: nút xem, nền tảng, link /go, danh sách "xem trực tuyến", tập phim, trang thử video. */
export const watchEnabled = (raw: string | undefined = process.env.NEXT_PUBLIC_WATCH_ENABLED) => on(raw);

/** Mục Tin tức: menu, khối ở trang chủ, /tin-tuc, sitemap. Trang quản trị tin vẫn dùng được. */
export const newsEnabled = (raw: string | undefined = process.env.NEXT_PUBLIC_NEWS_ENABLED) => on(raw);

/** Ảnh trong bình luận (T54 đợt 2): nút thêm ảnh, hiện ảnh trong bài, cột images khi đọc bài. Cần migration 0017 trước khi bật. */
export const imagesEnabled = (raw: string | undefined = process.env.NEXT_PUBLIC_IMAGES_ENABLED) => on(raw);
