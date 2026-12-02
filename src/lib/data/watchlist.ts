import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Film, WatchlistItem, WatchlistState, WatchlistView } from "@/lib/types";
import { FILM_COLUMNS } from "./index";

/** Watchlist của chính người đăng nhập theo trạng thái (hoặc tất cả), mới cập nhật trước. Cần client theo phiên (chịu RLS). */
export async function listWatchlist(db: SupabaseClient, view: WatchlistView): Promise<WatchlistItem[]> {
  let query = db.from("watchlist").select(`state, films(${FILM_COLUMNS})`);
  if (view !== "all") query = query.eq("state", view);
  const { data, error } = await query
    .order("updated_at", { ascending: false })
    .limit(200);
  if (error) throw new Error(`Supabase: ${error.message}`);
  return (data ?? []).flatMap((row) => {
    const film = row.films as unknown as Film | null;
    return film ? [{ state: row.state as WatchlistState, film }] : [];
  });
}
