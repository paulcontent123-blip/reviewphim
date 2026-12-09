import { avatarLetter } from "@/lib/nav";
import { roleBadge } from "@/lib/profile";

interface Props {
  name: string | null;
  email: string | null;
  role: string | null;
  reviews: number;
  watchlist: number;
  /** Số bài Cộng đồng (demo có số Follow, dự án chưa có theo dõi nên dùng số bài đăng). */
  posts: number;
}

/** Thẻ hồ sơ (ud-profile-card của demo): ảnh tròn chữ cái, tên, email, vai trò, ba số (Reviews, Watchlist, Bài đăng). */
export function ProfileCard({ name, email, role, reviews, watchlist, posts }: Props) {
  const badge = roleBadge(role);
  return (
    <section aria-label="Hồ sơ" className="card p-5 text-center">
      <div
        aria-hidden
        className="mx-auto mb-3 flex h-[72px] w-[72px] items-center justify-center rounded-full bg-[linear-gradient(135deg,#C47D10,#C8102E)] text-2xl font-bold text-white"
      >
        {avatarLetter(name, email)}
      </div>
      <h1 className="font-display text-base font-bold">{name ?? <span className="font-sans text-sm font-normal text-fg3">Chưa đặt tên hiển thị</span>}</h1>
      {email && <p className="mb-3 break-all text-[11px] text-fg3">{email}</p>}
      <p className="mb-4 inline-block rounded-full border border-gold/30 bg-[rgba(196,125,16,0.12)] px-3 py-0.5 text-[10px] font-bold uppercase text-goldtext">
        <span aria-hidden>{badge.icon}</span> {badge.label}
      </p>
      <dl className="flex justify-around border-t border-line pt-3">
        <div>
          <dd className="text-lg font-extrabold text-goldtext">{reviews}</dd>
          <dt className="text-[10px] uppercase tracking-wide text-fg3">Reviews</dt>
        </div>
        <div>
          <dd className="text-lg font-extrabold text-goldtext">{watchlist}</dd>
          <dt className="text-[10px] uppercase tracking-wide text-fg3">Watchlist</dt>
        </div>
        <div>
          <dd className="text-lg font-extrabold text-goldtext">{posts}</dd>
          <dt className="text-[10px] uppercase tracking-wide text-fg3">Bài đăng</dt>
        </div>
      </dl>
    </section>
  );
}
