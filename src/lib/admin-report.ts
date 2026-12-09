/** Dữ liệu cho Cài đặt, Analytics, xuất báo cáo và thêm phim (T45). Quyền thật do database ép (0013). */
import type { TmdbType } from "@/lib/tmdb";

export interface DailyStat {
  day: string;
  new_users: number;
  new_reviews: number;
  clicks: number;
}
export interface TopFilm {
  film_slug: string;
  film_title: string;
  clicks: number;
}
export interface SiteSettings {
  ugc: boolean;
  premium: boolean;
  guest: number;
  member: number;
}

export const FREE_MAX = 1000;
export const parseDays = (v: string | null | undefined): 7 | 30 => (v === "30" ? 30 : 7);

/** Nhận link themoviedb.org hoặc mã số (loại lấy từ ô chọn). Chỉ giữ loại và mã, không bao giờ gọi địa chỉ người dùng nhập. */
export function parseTmdbRef(input: string, type: string): { type: TmdbType; id: number } | null {
  const text = input.trim();
  const link = text.match(/^https:\/\/(?:www\.)?themoviedb\.org\/(movie|tv)\/(\d{1,9})(?:[-/?#]|$)/);
  const kind = link?.[1] ?? type;
  const id = Number(link?.[2] ?? (/^\d{1,9}$/.test(text) ? text : 0));
  if ((kind !== "movie" && kind !== "tv") || id <= 0) return null;
  return { type: kind, id };
}

export function parseSettings(form: FormData): SiteSettings | null {
  const count = (key: string) => {
    const v = String(form.get(key) ?? "").trim();
    return /^\d{1,4}$/.test(v) && Number(v) <= FREE_MAX ? Number(v) : null;
  };
  const guest = count("guest");
  const member = count("member");
  if (guest === null || member === null) return null;
  return { ugc: form.get("ugc") === "on", premium: form.get("premium") === "on", guest, member };
}

/** Excel chạy ô bắt đầu bằng = + - @ như công thức, nên thêm dấu nháy; BOM để đọc đúng tiếng Việt. */
export function toCsv(rows: (string | number)[][]): string {
  const cell = (v: string | number) => {
    const s = String(v);
    return `"${(/^[=+\-@\t\r]/.test(s) ? `'${s}` : s).replaceAll('"', '""')}"`;
  };
  return "﻿" + rows.map((r) => r.map(cell).join(",") + "\r\n").join("");
}

export function reportCsv(days: DailyStat[], films: TopFilm[]): string {
  return toCsv([
    ["Ngày", "Người dùng mới", "Review mới", "Lượt bấm link"],
    ...days.map((d) => [d.day, d.new_users, d.new_reviews, d.clicks]),
    [],
    ["Phim được bấm nhiều nhất", "Lượt bấm link"],
    ...films.map((f) => [f.film_title, f.clicks]),
  ]);
}
