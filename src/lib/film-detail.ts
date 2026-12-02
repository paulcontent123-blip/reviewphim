import { genreByName } from "./genres";
import { otherTitle } from "./text";
import type { Film } from "./types";

export type Fact = { label: string; value: string | number; href?: string };

/** Ô thông tin của trang phim: chỉ gồm ô có dữ liệu. */
export function filmFacts(film: Pick<Film, "director" | "year" | "country" | "total_episodes">): Fact[] {
  const facts: Fact[] = [];
  if (film.director) facts.push({ label: "Đạo diễn", value: film.director });
  if (film.year) facts.push({ label: "Năm", value: film.year, href: `/nam/${film.year}` });
  if (film.country) facts.push({ label: "Quốc gia", value: film.country });
  if ((film.total_episodes ?? 1) > 1) facts.push({ label: "Số tập", value: film.total_episodes as number });
  return facts;
}

/** Thẻ ở đầu trang: tối đa 3 thể loại hợp lệ, cùng năm và số tập (phim bộ). */
export function heroTags(film: Pick<Film, "genres" | "year" | "total_episodes">) {
  const genres = (film.genres ?? []).flatMap((n) => genreByName(n) ?? []).slice(0, 3);
  const extra: string[] = [];
  if (film.year) extra.push(String(film.year));
  if ((film.total_episodes ?? 1) > 1) extra.push(`${film.total_episodes} tập`);
  return { genres, extra };
}

/** Dòng dưới tiêu đề: "Tên gốc (năm) · Quốc gia"; rỗng khi không có tên gốc khác tên đang hiển thị. */
export function originalLine(film: Pick<Film, "title" | "original_title" | "year" | "country">): string | null {
  const original = otherTitle(film.title, film.original_title);
  if (!original) return null;
  return [film.year ? `${original} (${film.year})` : original, film.country].filter(Boolean).join(" · ");
}

/** Thẻ "Tags" ở cột phụ: thể loại hợp lệ và năm, mỗi thẻ là liên kết. */
export function filmTags(film: Pick<Film, "genres" | "year">): { label: string; href: string }[] {
  const tags = (film.genres ?? []).flatMap((n) => genreByName(n) ?? []).map((g) => ({ label: `#${g.name.replace(/\s+/g, "")}`, href: `/the-loai/${g.slug}` }));
  if (film.year) tags.push({ label: `#${film.year}`, href: `/nam/${film.year}` });
  return tags;
}
