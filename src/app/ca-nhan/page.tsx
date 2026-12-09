import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ChangePasswordButton } from "@/components/ChangePasswordButton";
import { DetailSection } from "@/components/DetailSection";
import { DisplayNameForm } from "@/components/DisplayNameForm";
import { MyPostItem } from "@/components/MyPostItem";
import { MyReviewItem } from "@/components/MyReviewItem";
import { ProfileCard } from "@/components/ProfileCard";
import { WatchlistCard } from "@/components/WatchlistCard";
import { getMyProfile } from "@/lib/data/profile";
import { listWatchlist } from "@/lib/data/watchlist";
import { hasSupabase } from "@/lib/env";
import { sessionClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Trang cá nhân",
  robots: { index: false, follow: false },
};

/** Menu bên trái theo demo v4. `soon`: chưa có chức năng, hiện mờ và không bấm được (như thanh quản trị, T46). */
const MENU: ({ href: string; label: string; soon?: never } | { label: string; soon: true; href?: never })[] = [
  { href: "/watchlist", label: "🎬 Watchlist" },
  { href: "#reviews", label: "✍️ Reviews của tôi" },
  { href: "#bai-dang", label: "💬 Bài cộng đồng của tôi" },
  { label: "💬 Bình luận", soon: true },
  { label: "🔔 Thông báo", soon: true },
  { href: "#cai-dat", label: "⚙️ Cài đặt" },
  { label: "⭐ Nâng cấp Premium", soon: true },
];

const SOON = "Sắp có";

/** Dòng cài đặt chưa có chức năng: hiện mờ, kèm nhãn "Sắp có". */
function SoonRow({ title, hint, control }: { title: string; hint: string; control: "toggle" | "button" }) {
  return (
    <div aria-disabled="true" className="flex items-center justify-between gap-3 border-t border-line py-3 opacity-50">
      <div className="min-w-0">
        <p className="text-sm">{title}</p>
        <p className="text-xs text-fg3">{hint}</p>
      </div>
      {control === "toggle" ? (
        <span aria-hidden className="relative inline-block h-5 w-9 shrink-0 rounded-full bg-bg4">
          <span className="absolute left-0.5 top-0.5 h-4 w-4 rounded-full bg-white shadow" />
        </span>
      ) : (
        <span className="shrink-0 rounded-lg border border-line px-3 py-1 text-xs font-semibold text-fg2">Đăng ký</span>
      )}
      <span className="sr-only">({SOON})</span>
    </div>
  );
}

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
    <div className="mx-auto w-full max-w-[1100px] px-4 py-5 sm:px-5">
      <div className="grid gap-5 lg:grid-cols-[240px_minmax(0,1fr)]">
        <aside className="space-y-4">
          <ProfileCard
            name={profile.displayName}
            email={user.email ?? null}
            role={profile.role}
            reviews={profile.reviewCount}
            watchlist={profile.watchlistCount}
            posts={profile.postCount}
          />
          <nav aria-label="Mục cá nhân" className="card overflow-hidden">
            {MENU.map((m) =>
              m.soon ? (
                <span key={m.label} aria-disabled="true" className="flex min-h-[44px] cursor-not-allowed items-center gap-2 border-l-2 border-transparent px-3 text-sm font-medium text-fg2 opacity-50">
                  {m.label}
                  <span className="ml-auto text-[10px] font-semibold uppercase">{SOON}</span>
                </span>
              ) : (
                <Link key={m.href} href={m.href} className="flex min-h-[44px] items-center gap-2 border-l-2 border-transparent px-3 text-sm font-medium text-fg2 hover:border-gold hover:bg-bg3 hover:text-goldtext">
                  {m.label}
                </Link>
              ),
            )}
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

          <DetailSection
            title="💬 Bài cộng đồng của tôi"
            id="bai-dang"
            action={
              <Link href="/cong-dong" className="more">
                Xem tất cả
              </Link>
            }
          >
            {profile.posts.length === 0 ? (
              <p className="text-sm text-fg2">
                Bạn chưa đăng bài nào.{" "}
                <Link href="/cong-dong" className="font-semibold text-goldtext underline">
                  Chia sẻ cảm nhận ở trang Cộng đồng
                </Link>
                .
              </p>
            ) : (
              <div>
                {profile.posts.map((p) => (
                  <MyPostItem key={p.id} post={p} />
                ))}
              </div>
            )}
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
            {user.email && (
              <div className="mt-4 border-t border-line pt-4">
                <ChangePasswordButton email={user.email} />
              </div>
            )}
            <div className="mt-4">
              <SoonRow title="Thông báo tập mới" hint="Phim trong watchlist" control="toggle" />
              <SoonRow title="Email digest hàng tuần" hint="Phim mới + review nổi bật" control="toggle" />
              <SoonRow title="Nâng cấp lên Reviewer" hint="Badge xác minh + hoa hồng affiliate" control="button" />
            </div>
          </DetailSection>
        </div>
      </div>
    </div>
  );
}
