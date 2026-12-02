"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { setWatchlist } from "@/app/actions";
import { otherTitle } from "@/lib/text";
import type { WatchlistItem, WatchlistState } from "@/lib/types";
import { episodeLine, progressOf, WL_TABS } from "@/lib/watchlist";
import { useEpisodes } from "@/store/episodes";
import { Poster } from "./Poster";
import { StateMenu } from "./StateMenu";

/** Nút tròn nhỏ ở góc poster: hình nhìn thấy 30px, vùng bấm 44px. */
const ICON_BTN = "group/btn flex h-11 w-11 items-center justify-center rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-white disabled:opacity-50";
const ICON_FACE = "flex h-[30px] w-[30px] items-center justify-center rounded-full bg-black/60 text-xs font-bold text-white backdrop-blur-sm transition group-hover/btn:bg-black/80";

/** Thẻ phim trong Watchlist (wl-card của demo): poster, tiến độ hoặc điểm, hai nút nhỏ ở góc phải trên, thông tin phim. */
export function WatchlistCard({ item }: { item: WatchlistItem }) {
  const { film, state } = item;
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();
  const watched = useEpisodes((s) => s.progress[film.id]);
  useEffect(() => {
    void useEpisodes.persist.rehydrate();
  }, []);
  const progress = state === "watching" ? progressOf(film.total_episodes, watched) : null;
  const line = state === "watching" ? episodeLine(film.total_episodes, watched) : null;
  const original = otherTitle(film.title, film.original_title);
  const current = WL_TABS.find((t) => t.state === state)!;

  const change = (next: WatchlistState | null) =>
    start(async () => {
      const res = await setWatchlist(film.id, next);
      setError(res.error);
      if (res.ok) router.refresh();
    });

  return (
    <li className="relative flex flex-col rounded-2xl border border-line bg-bg2 transition hover:z-10 hover:-translate-y-0.5 hover:border-gold focus-within:z-20">
      <Link href={`/phim/${film.slug}`} className="group block">
        <div className="relative aspect-[2/3] overflow-hidden rounded-t-2xl bg-bg3">
          <Poster src={film.poster_url} title={film.title} />
          {(progress || (state === "watched" && film.site_score !== null)) && (
            <div className="absolute inset-x-0 bottom-0 flex items-center gap-1.5 bg-gradient-to-t from-black/90 to-transparent p-2 pt-6">
              {progress && (
                <>
                  <span className="h-[3px] flex-1 rounded bg-white/20" role="progressbar" aria-valuenow={progress.percent} aria-valuemin={0} aria-valuemax={100} aria-label="Tiến độ">
                    <span className="block h-full rounded bg-amber-400" style={{ width: `${progress.percent}%` }} />
                  </span>
                  <span className="text-[11px] font-bold text-amber-300">
                    {progress.done}/{progress.total}
                  </span>
                </>
              )}
              {!progress && state === "watched" && <span className="ml-auto text-[11px] font-bold text-amber-300">{film.site_score}★</span>}
            </div>
          )}
        </div>
        <div className="px-2.5 pb-3 pt-2">
          <h3 className="line-clamp-2 text-sm font-bold leading-snug group-hover:text-goldtext">{film.title}</h3>
          {original && <p className="mt-0.5 truncate text-xs text-fg3">{original}</p>}
          <p className="mt-0.5 truncate text-xs text-fg2">{[film.director, film.year].filter(Boolean).join(" · ")}</p>
          {line ? (
            <p className="mt-0.5 text-xs font-semibold text-goldtext">{line}</p>
          ) : (
            (film.total_episodes ?? 1) > 1 && <p className="mt-0.5 text-xs font-semibold text-goldtext">{film.total_episodes} tập</p>
          )}
          {error && (
            <span role="alert" className="mt-1 block text-xs text-crimson">
              {error}
            </span>
          )}
        </div>
      </Link>
      {/* Hai nút nằm ngoài liên kết (không lồng nút trong liên kết), đặt chồng lên góc poster. */}
      <div className="absolute right-0 top-0 flex">
        <StateMenu
          value={state}
          onChange={change}
          disabled={pending}
          label={`Đổi trạng thái: ${film.title}`}
          triggerTitle={`Đang ở "${current.label}". Bấm để đổi`}
          triggerClassName={ICON_BTN}
        >
          <span aria-hidden className={ICON_FACE}>
            {current.icon}
          </span>
        </StateMenu>
        <button type="button" className={ICON_BTN} disabled={pending} title="Bỏ khỏi Watchlist" aria-label={`Bỏ khỏi Watchlist: ${film.title}`} onClick={() => change(null)}>
          <span aria-hidden className={ICON_FACE}>
            ✕
          </span>
        </button>
      </div>
    </li>
  );
}
