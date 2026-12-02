import { type GENRES, genreBySlug } from "@/lib/genres";
import type { FilmQuery } from "@/lib/types";

type Genre = (typeof GENRES)[number];

/** Loại phim ở trang /review (T29), lấy từ dữ liệu thật: trạng thái và quốc gia của phim TMDB. */
export const REVIEW_CATEGORIES = [
  { slug: "rap", name: "Phim Rạp", query: { status: "now_showing" } },
  { slug: "viet", name: "Phim Việt Nam", query: { country: "Việt Nam" } },
  { slug: "han", name: "Phim Hàn Quốc", query: { country: "Hàn Quốc" } },
  { slug: "anime", name: "Anime", query: { genre: "Hoạt hình", country: "Nhật Bản" } },
  { slug: "trung", name: "Phim Trung Quốc", query: { country: "Trung Quốc" } },
] as const satisfies readonly { slug: string; name: string; query: FilmQuery }[];

export type ReviewCategory = (typeof REVIEW_CATEGORIES)[number];

/** Sắp xếp theo demo; "Nhiều lượt xem" của demo đổi thành "Nhiều đánh giá" vì web không đo lượt xem. */
export const SORTS = [
  { slug: "moi", name: "Mới nhất", film: "new", review: "new" },
  { slug: "diem", name: "Điểm cao nhất", film: "best", review: "score" },
  { slug: "nhieu", name: "Nhiều đánh giá", film: "most", review: "likes" },
] as const;

export type SortSlug = (typeof SORTS)[number]["slug"];
export const SCORES = [0, 7, 8, 9];

export interface ReviewParams {
  category: ReviewCategory | undefined;
  sort: SortSlug;
  genre: Genre | undefined;
  minScore: number;
}

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/** Giá trị lạ hoặc thiếu thì về mặc định, nên địa chỉ cũ (?the-loai=...&diem=...) vẫn chạy. */
export function parseReviewParams(search: Record<string, string | string[] | undefined>): ReviewParams {
  const sort = SORTS.find((s) => s.slug === first(search["sap-xep"]));
  return {
    category: REVIEW_CATEGORIES.find((c) => c.slug === first(search.loai)),
    sort: sort?.slug ?? "moi",
    genre: genreBySlug(String(first(search["the-loai"]) ?? "")),
    minScore: SCORES.find((s) => String(s) === first(search.diem)) ?? 0,
  };
}

/** Địa chỉ trang /review với bộ lọc; bỏ giá trị mặc định cho gọn. */
export function reviewHref({ loai, sapXep, theLoai, diem }: { loai?: string; sapXep?: SortSlug; theLoai?: string; diem?: number }): string {
  const p = new URLSearchParams();
  if (loai) p.set("loai", loai);
  if (sapXep && sapXep !== "moi") p.set("sap-xep", sapXep);
  if (theLoai) p.set("the-loai", theLoai);
  if (diem) p.set("diem", String(diem));
  return p.size ? `/review?${p}` : "/review";
}
