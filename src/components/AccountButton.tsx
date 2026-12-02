"use client";
// This component is client-side only because it uses the `useAuth` hook, which relies on React state and effects.
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/store/auth";
import { AccountMenu } from "./AccountMenu";

export function AccountButton() {
  const user = useAuth((s) => s.user);
  const path = usePathname();

  if (user === undefined) return <span className="block h-11 w-24" aria-hidden />;
  if (!user) {
    const href = path === "/dang-nhap" ? path : `/dang-nhap?next=${encodeURIComponent(path)}`;
    return (
      <Link href={href} className="btn-gold whitespace-nowrap px-3">
        Đăng nhập
      </Link>
    );
  }
  return <AccountMenu user={user} />;
}
