"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useTransition } from "react";
import useSWR from "swr";
import { setWatchlist } from "@/app/actions";
import { browserClient } from "@/lib/supabase/browser";
import type { WatchlistState } from "@/lib/types";
import { isWatchlistState, WL_TABS } from "@/lib/watchlist";
import { useAuth } from "@/store/auth";
import { StateMenu } from "./StateMenu";

const BTN = "btn border border-white/40 bg-transparent text-white";

/** Nút "+ Watchlist" ở đầu trang phim. Trang phim là trang tĩnh nên trạng thái lấy ở trình duyệt. */
export function WatchlistButton({ filmId }: { filmId: string }) {
  const user = useAuth((s) => s.user);
  const path = usePathname();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();
  const { data, mutate } = useSWR(user ? ["wl", filmId, user.id] : null, async ([, id, uid]) => {
    const res = await browserClient()!.from("watchlist").select("state").eq("film_id", id).eq("user_id", uid).maybeSingle();
    return isWatchlistState(res.data?.state) ? res.data.state : null;
  });

  if (user === undefined) {
    return (
      <span className={`${BTN} opacity-50`} aria-hidden>
        + Watchlist
      </span>
    );
  }
  if (!user) {
    return (
      <Link href={`/dang-nhap?next=${encodeURIComponent(path)}`} className={BTN}>
        + Watchlist
      </Link>
    );
  }

  const value: WatchlistState | null = data ?? null;
  const current = WL_TABS.find((t) => t.state === value);
  const change = (next: WatchlistState | null) =>
    start(async () => {
      const res = await setWatchlist(filmId, next);
      setError(res.error);
      if (res.ok) await mutate(next, { revalidate: false });
    });

  return (
    <>
      <StateMenu value={value} onChange={change} disabled={pending} label="Watchlist" triggerClassName={`${BTN} gap-2`}>
        {current ? (
          <>
            <span aria-hidden>{current.icon}</span>
            {current.label}
          </>
        ) : (
          "+ Watchlist"
        )}
        <span aria-hidden className="text-xs opacity-70">
          ▾
        </span>
      </StateMenu>
      {error && (
        <span role="alert" className="self-center text-xs text-red-300">
          {error}
        </span>
      )}
    </>
  );
}
