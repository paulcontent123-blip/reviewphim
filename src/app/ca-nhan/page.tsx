import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { DetailSection } from "@/components/DetailSection";
import { DisplayNameForm } from "@/components/DisplayNameForm";
import { MyReviewItem } from "@/components/MyReviewItem";
import { ProfileCard } from "@/components/ProfileCard";
import { SignOutButton } from "@/components/SignOutButton";
import { WatchlistCard } from "@/components/WatchlistCard";
import { getMyProfile } from "@/lib/data/profile";
import { listWatchlist } from "@/lib/data/watchlist";
import { hasSupabase } from "@/lib/env";
import { sessionClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Trang cá nhân",
  robots: { index: false, follow: false },
};

const MENU = [
  { href: "/watchlist", label: "🎬 Watchlist" },
  { href: "#reviews", label: "✍️ Reviews của tôi" },
  { href: "#cai-dat", label: "⚙️ Cài đặt" },
];

export default async function ProfilePage() {
  if (!hasSupabase) {
    return (
      <div className="wrap">
        <h1 className="sec-title mb-3">Trang cá nhân</h1>
        <p className="card p-6 text-sm text-fg2">Chưa nối Supabase nên chưa dùng được trang cá nhân.</p>
      </div>
    );
  }
  const db = await sessionClient();
  const { data } = await db.auth.getUser();
  const user = data.user;
  if (!user) redirect("/dang-nhap?next=%2Fca-nhan");

  const [profile, watching] = await Promise.all([getMyProfile(db, user.id), listWatchlist(db, "watching")]);

  return (
    <div className="wrap">
      <div className="grid gap-5 lg:grid-cols-[240px_minmax(0,1fr)]">
        <aside className="space-y-4">
          <ProfileCard name={profile.displayName} email={user.email ?? null} role={profile.role} reviews={profile.reviewCount} watchlist={profile.watchlistCount} />
          <nav aria-label="Trang cá nhân" className="card overflow-hidden">
            {MENU.map((m) => (
              <Link key={m.href} href={m.href} className="flex min-h-[44px] items-center gap-2 border-l-2 border-transparent px-3 text-sm font-medium text-fg2 hover:bg-bg3 hover:text-fg">
                {m.label}
              </Link>
            ))}
          </nav>
        </aside>
        <div className="min-w-0 space-y-4">
          <DetailSection
            title="▶ Đang xem dở"
            action={
              <Link href="/watchlist" className="more">
                Xem tất cả
              </Link>
            }
          >
            {watching.length === 0 ? (
              <p className="text-sm text-fg2">
                Chưa có phim nào đang xem.{" "}
                <Link href="/review" className="font-semibold text-goldtext underline">
                  Tìm phim để thêm
                </Link>
                .
              </p>
            ) : (
              <ul className="grid grid-cols-[repeat(auto-fill,minmax(130px,1fr))] gap-3">
                {watching.slice(0, 6).map((item) => (
                  <WatchlistCard key={item.film.id} item={item} />
                ))}
              </ul>
            )}
          </DetailSection>

          <DetailSection title="✍️ Reviews của tôi" id="reviews">
            {profile.reviews.length === 0 ? (
              <p className="text-sm text-fg2">Bạn chưa viết review nào.</p>
            ) : (
              <div>
                {profile.reviews.map((r) => (
                  <MyReviewItem key={r.id} review={r} />
                ))}
              </div>
            )}
            {profile.ratedOnly > 0 && <p className="mt-3 text-xs text-fg3">Bạn đã chấm điểm {profile.ratedOnly} phim chưa viết review.</p>}
          </DetailSection>

          <DetailSection title="⚙️ Cài đặt tài khoản" id="cai-dat">
            <dl className="space-y-4 text-sm">
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-fg3">Email</dt>
                <dd className="break-all">{user.email}</dd>
              </div>
              <div>
                {profile.displayName ? (
                  <>
                    <dt className="text-xs font-semibold uppercase tracking-wide text-fg3">Tên hiển thị</dt>
                    <dd>
                      {profile.displayName} <span className="text-xs text-fg3">(chỉ đặt được một lần)</span>
                    </dd>
                  </>
                ) : (
                  <DisplayNameForm />
                )}
              </div>
            </dl>
            <div className="mt-4 border-t border-line pt-4">
              <SignOutButton />
            </div>
          </DetailSection>
        </div>
      </div>
    </div>
  );
}
