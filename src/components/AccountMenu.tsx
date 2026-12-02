"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import useSWR from "swr";
import { avatarLetter } from "@/lib/nav";
import { browserClient } from "@/lib/supabase/browser";
import type { SessionUser } from "@/store/auth";
import { DropdownMenu, MENU_ITEM } from "./DropdownMenu";

/** Ảnh tròn chữ cái đầu và menu tài khoản (Watchlist, Quản trị cho admin, Đăng xuất), theo demo v4. */
export function AccountMenu({ user }: { user: SessionUser }) {
  const router = useRouter();
  // Tên hiển thị và quyền admin chỉ để vẽ giao diện; quyền thật do server và database kiểm tra.
  const { data: profile } = useSWR(["profile", user.id], async ([, id]) => {
    const { data } = await browserClient()!.from("profiles").select("display_name, role").eq("id", id).maybeSingle();
    return { name: (data?.display_name as string | null) ?? null, isAdmin: data?.role === "admin" };
  });

  return (
    <DropdownMenu
      label="Tài khoản"
      triggerTitle={user.email ?? undefined}
      triggerClassName="flex h-11 w-11 items-center justify-center rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue"
      trigger={
        <span aria-hidden className="flex h-[30px] w-[30px] items-center justify-center rounded-full bg-[linear-gradient(135deg,#C47D10,#C8102E)] text-[11px] font-bold text-white">
          {avatarLetter(profile?.name, user.email)}
        </span>
      }
    >
      {(close) => (
        <>
          <Link role="menuitem" href="/ca-nhan" className={MENU_ITEM} onClick={close}>
            Trang cá nhân
          </Link>
          <Link role="menuitem" href="/watchlist" className={MENU_ITEM} onClick={close}>
            Watchlist
          </Link>
          {profile?.isAdmin && (
            <Link role="menuitem" href="/admin" prefetch={false} className={MENU_ITEM} onClick={close}>
              Quản trị
            </Link>
          )}
          <button
            type="button"
            role="menuitem"
            className={MENU_ITEM}
            onClick={async () => {
              close();
              await browserClient()?.auth.signOut();
              router.refresh();
            }}
          >
            Đăng xuất
          </button>
        </>
      )}
    </DropdownMenu>
  );
}
