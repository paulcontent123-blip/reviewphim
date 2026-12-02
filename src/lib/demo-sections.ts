/**
 * Khối mẫu ở trang chủ (T27): Tin tức, Tải app. Chưa có chức năng hay dữ liệu thật nên chỉ hiện ở máy local và bản xem trước,
 * ẩn trên bản chạy thật (cùng điều kiện VERCEL_ENV với isIndexable). Khi có chức năng thật, thay bằng dữ liệu thật và bỏ điều kiện.
 */
export const showDemoSections = (env: string | undefined = process.env.VERCEL_ENV) => env !== "production";

export interface DemoNews {
  title: string;
  category: string;
  color: string;
  gradient: string;
  icon: string;
  date: string;
  minutes: number;
}

export const DEMO_NEWS: DemoNews[] = [
  { title: "Tin mẫu 1: tiêu đề bài viết điện ảnh sẽ hiện ở đây", category: "Phim rạp", color: "#C8102E", gradient: "linear-gradient(135deg,#1a0a2e,#2e1a0a)", icon: "🎬", date: "01/12/2026", minutes: 5 },
  { title: "Tin mẫu 2: danh sách phim sắp ra mắt trong tháng", category: "Ra mắt", color: "#1d4ed8", gradient: "linear-gradient(135deg,#0a2e1a,#1a0a2e)", icon: "📅", date: "01/12/2026", minutes: 8 },
  { title: "Tin mẫu 3: tin nóng từ Hollywood", category: "Hollywood", color: "#7c3aed", gradient: "linear-gradient(135deg,#2e0a1a,#0a1a2e)", icon: "🌟", date: "30/11/2026", minutes: 4 },
];
