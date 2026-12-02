"use client";

import type { ReactNode } from "react";
import type { WatchlistState } from "@/lib/types";
import { WL_TABS } from "@/lib/watchlist";
import { DropdownMenu, MENU_ITEM } from "./DropdownMenu";

interface Props {
  /** Trạng thái hiện tại; null là chưa có trong Watchlist. */
  value: WatchlistState | null;
  /** state null là bỏ khỏi Watchlist. */
  onChange: (state: WatchlistState | null) => void;
  label: string;
  triggerClassName: string;
  triggerTitle?: string;
  disabled?: boolean;
  className?: string;
  children: ReactNode;
}

/** Menu chọn trạng thái Watchlist, dùng ở thẻ Watchlist và đầu trang phim. */
export function StateMenu({ value, onChange, label, triggerClassName, triggerTitle, disabled, className, children }: Props) {
  return (
    <DropdownMenu label={label} triggerClassName={triggerClassName} triggerTitle={triggerTitle} disabled={disabled} trigger={children} className={className}>
      {(close) => (
        <>
          {WL_TABS.map((t) => (
            <button
              key={t.state}
              type="button"
              role="menuitemradio"
              aria-checked={t.state === value}
              className={MENU_ITEM}
              onClick={() => {
                close();
                if (t.state !== value) onChange(t.state);
              }}
            >
              <span aria-hidden className="w-5 text-center">
                {t.icon}
              </span>
              <span className="flex-1">{t.label}</span>
              {t.state === value && (
                <span aria-hidden className="text-goldtext">
                  ✓
                </span>
              )}
            </button>
          ))}
          {value && (
            <>
              <hr className="my-1 border-line" />
              <button
                type="button"
                role="menuitem"
                className={MENU_ITEM}
                onClick={() => {
                  close();
                  onChange(null);
                }}
              >
                <span aria-hidden className="w-5 text-center">
                  ✕
                </span>
                Bỏ khỏi Watchlist
              </button>
            </>
          )}
        </>
      )}
    </DropdownMenu>
  );
}
