import type { Film, WatchlistItem, WatchlistState, WatchlistView } from "./types";

/** Thứ tự tab như demo: Đang xem, Muốn xem, Đã xem. */
export const WL_TABS: { state: WatchlistState; label: string; icon: string }[] = [
  { state: "watching", label: "Đang xem", icon: "▶" },
  { state: "want", label: "Muốn xem", icon: "🔖" },
  { state: "watched", label: "Đã xem", icon: "✓" },
];

/** Các tab của trang Watchlist: Tất cả đứng đầu, rồi ba trạng thái như demo (T37). */
export const WL_VIEWS: { view: WatchlistView; label: string; icon: string }[] = [{ view: "all", label: "Tất cả", icon: "📚" }, ...WL_TABS.map((t) => ({ view: t.state, label: t.label, icon: t.icon }))];

/** Địa chỉ của tab; Đang xem là mặc định nên không cần tham số. */
export const viewHref = (view: WatchlistView) => (view === "watching" ? "/watchlist" : `/watchlist?tab=${view}`);

export const WL_STATES: WatchlistState[] = WL_TABS.map((t) => t.state);
export const isWatchlistState = (v: unknown): v is WatchlistState => typeof v === "string" && (WL_STATES as string[]).includes(v);

/** Tab từ địa chỉ ?tab=; giá trị lạ hay lặp lại thì về Đang xem. */
export function parseTab(value: string | string[] | undefined): WatchlistView {
  return value === "all" || isWatchlistState(value) ? value : "watching";
}

export interface WatchlistGroup {
  title: string;
  items: WatchlistItem[];
}

/** Phim bộ (nhiều hơn 1 tập) trước, phim lẻ sau; nhóm rỗng không có. Giữ nguyên thứ tự đầu vào trong nhóm. */
export function groupByKind(items: WatchlistItem[]): WatchlistGroup[] {
  const isSeries = (f: Pick<Film, "total_episodes">) => (f.total_episodes ?? 1) > 1;
  const groups: WatchlistGroup[] = [
    { title: "Phim bộ", items: items.filter((i) => isSeries(i.film)) },
    { title: "Phim lẻ", items: items.filter((i) => !isSeries(i.film)) },
  ];
  return groups.filter((g) => g.items.length > 0);
}

/** Tiến độ "tập đã xem/tổng": chỉ cho phim bộ đã đánh dấu ít nhất một tập; không vượt tổng số tập. */
export function progressOf(total: number | null, watched: number | undefined) {
  if (!total || total <= 1 || !watched || watched < 1) return null;
  const done = Math.min(Math.floor(watched), total);
  return { done, total, percent: Math.round((done / total) * 100) };
}

/** Dòng vàng dưới tên phim ở tab Đang xem: "Tập 16/24"; rỗng khi không có tiến độ. */
export function episodeLine(total: number | null, watched: number | undefined): string | null {
  const p = progressOf(total, watched);
  return p ? `Tập ${p.done}/${p.total}` : null;
}
