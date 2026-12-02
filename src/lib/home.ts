import { PLATFORMS } from "@/lib/platforms";
import type { Film, FilmStatus, Platform } from "@/lib/types";

export const STATUS_LABEL: Record<FilmStatus, string> = { now_showing: "Đang chiếu", coming_soon: "Sắp chiếu", streaming: "Streaming" };

/** Phim ở ảnh lớn: ưu tiên phim đang chiếu có ảnh nền, rồi các nhóm còn lại. */
export function pickHero(showing: Film[], streaming: Film[], soon: Film[]): Film | undefined {
  return showing.find((f) => f.backdrop_url) ?? showing[0] ?? streaming[0] ?? soon[0];
}

/** Tối đa 3 ô phim khác phim ở ảnh lớn (T26, T28): có ảnh nền hoặc poster, không lặp, theo thứ tự các nhóm. */
export function heroThumbs(hero: Film | undefined, ...groups: Film[][]): Film[] {
  const seen = new Set(hero ? [hero.id] : []);
  const out: Film[] = [];
  const all = groups.flat();
  // T31: ưu tiên phim có banner (ảnh ngang); phim chỉ có poster chỉ bổ sung khi chưa đủ 3, vì poster cắt ngang trông xấu.
  for (const wantBanner of [true, false]) {
    for (const film of all) {
      if (out.length === 3) return out;
      if (seen.has(film.id) || !(wantBanner ? film.backdrop_url : film.poster_url)) continue;
      seen.add(film.id);
      out.push(film);
    }
  }
  return out;
}

/** Thẻ nền tảng ở ảnh lớn ("VieON · Netflix"): tên các nền tảng khác nhau của phim, theo thứ tự hiển thị, tối đa 3. */
export function platformTag(platforms: Platform[]): string {
  return [...new Set(platforms)]
    .filter((p) => p !== "other")
    .sort((a, b) => PLATFORMS[a].order - PLATFORMS[b].order)
    .slice(0, 3)
    .map((p) => PLATFORMS[p].name)
    .join(" · ");
}

/** Thông tin cơ bản hiện khi rê chuột vào ô phim ở ảnh lớn (T30); phần thiếu thì để trống. */
export function thumbInfo(film: Film): { meta: string; score: string; status: string } {
  return {
    meta: [film.year, ...(film.genres ?? []).slice(0, 2)].filter(Boolean).join(" · "),
    score: film.site_score !== null ? `★ ${film.site_score} · ${film.vote_count} đánh giá` : "Chưa có đánh giá",
    status: film.status ? STATUS_LABEL[film.status] : "",
  };
}
