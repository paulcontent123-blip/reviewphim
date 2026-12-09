import type { Film } from "@/lib/types";

/**
 * Từ khóa dò trong tên diễn viên: bản người dùng gõ, thêm bản bỏ dấu khi khác (tên chưa lưu dạng không dấu nên dò cả hai).
 * Bỏ ký tự đặc biệt của LIKE.
 */
export function castTerms(q: string): string[] {
  const clean = q.replace(/[\\%_*]/g, " ").replace(/\s+/g, " ").trim();
  if (!clean) return [];
  const bare = clean.normalize("NFD").replace(/[̀-ͯ]/g, "").replaceAll("đ", "d").replaceAll("Đ", "D");
  return [...new Set([clean, bare])];
}

/** Phim khớp theo tên trước, theo diễn viên sau, bỏ trùng, cắt theo giới hạn. */
export function mergeFilms<T extends Pick<Film, "id">>(byTitle: T[], byCast: T[], limit: number): T[] {
  const seen = new Set<string>();
  return [...byTitle, ...byCast].filter((f) => !seen.has(f.id) && seen.add(f.id)).slice(0, limit);
}
