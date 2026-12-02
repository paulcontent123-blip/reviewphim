import type { FilmQuery } from "@/lib/types";

/** Trang danh sách phim đứng sau nút "Xem tất cả" ở trang chủ (T28). */
export interface ListPage {
  path: string;
  title: string;
  description: string;
  empty: string;
  query: FilmQuery;
}

export const LIST_PAGES = {
  "dang-chieu": {
    path: "/dang-chieu",
    title: "Phim đang chiếu rạp",
    description: "Danh sách phim đang chiếu rạp kèm điểm đánh giá, review và nơi đặt vé.",
    empty: "Chưa có phim đang chiếu.",
    query: { status: "now_showing", limit: 60 },
  },
  "sap-chieu": {
    path: "/sap-chieu",
    title: "Phim sắp chiếu",
    description: "Danh sách phim sắp ra rạp để bạn theo dõi và chọn phim xem.",
    empty: "Chưa có phim sắp chiếu.",
    query: { status: "coming_soon", limit: 60 },
  },
  "xem-truc-tuyen": {
    path: "/xem-truc-tuyen",
    title: "Phim xem trực tuyến",
    description: "Danh sách phim có thể xem trực tuyến trên các nền tảng có bản quyền.",
    empty: "Chưa có phim xem trực tuyến.",
    query: { status: "streaming", limit: 60 },
  },
  "dang-hot": {
    path: "/dang-hot",
    title: "Đang hot: phim nhiều đánh giá",
    description: "Phim được nhiều người đánh giá nhất trên ReviewPhim.vn (từ 5 đánh giá trở lên).",
    empty: "Chưa có phim nào đủ 5 đánh giá.",
    query: { sort: "votes", limit: 60 },
  },
} as const satisfies Record<string, ListPage>;
