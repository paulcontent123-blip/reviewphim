import Link from "next/link";
import { KpiCard } from "@/components/admin/KpiCard";
import { ReviewStatusButton } from "@/components/admin/ReviewStatusButton";
import { formatCount, relativeTime } from "@/lib/admin-dashboard";
import { adminClickStats, adminRecentReviews, adminRecentUsers, adminStats, requireAdmin } from "@/lib/data/admin";
import { PLATFORMS } from "@/lib/platforms";
import { roleBadge } from "@/lib/profile";
import type { Platform } from "@/lib/types";

const TH = "whitespace-nowrap px-2 py-2 text-left text-[11px] font-semibold uppercase tracking-wide text-fg3";
const TD = "px-2 py-2.5 align-middle text-sm";

function Panel({ title, note, id, children }: { title: string; note?: React.ReactNode; id?: string; children: React.ReactNode }) {
  return (
    <section id={id} className="card scroll-mt-24 p-4">
      <h2 className="mb-3 flex flex-wrap items-center gap-2 font-display text-base font-bold">
        {title}
        {note && <span className="font-sans text-xs font-normal text-fg3">{note}</span>}
      </h2>
      {children}
    </section>
  );
}

export default async function AdminDashboard() {
  await requireAdmin("/admin");
  const [stats, reviews, users, clicks] = await Promise.all([adminStats(), adminRecentReviews(10), adminRecentUsers(10), adminClickStats(30)]);
  const quick = [
    { href: "/admin/phim?thieu=1", label: "🎬 Thêm link xem" },
    { href: "/admin/review?trang-thai=an", label: "👁 Xem review đang bị ẩn" },
    { href: "/admin/tin-tuc/moi", label: "📰 Đăng bài tin tức" },
    { href: "/admin/nguoi-dung", label: "👥 Xem người dùng" },
  ];
  const shortcuts = [
    { href: "/admin/phim", icon: "🎬", label: "Phim và link xem", desc: "Thêm, sửa, xóa link xem và đặt vé" },
    { href: "/admin/review", icon: "✍️", label: "Review", desc: "Ẩn hoặc hiện lại bài viết" },
    { href: "/admin/tin-tuc", icon: "📰", label: "Tin tức", desc: "Đăng bài, hẹn giờ, thùng rác, lịch sử sửa" },
    { href: "/admin/nguoi-dung", icon: "👥", label: "Người dùng", desc: "Danh sách, tìm theo tên hiển thị" },
  ];

  return (
    <>
      <h1 className="mb-4 font-display text-2xl font-bold">
        Dashboard <span className="text-crimson">Admin</span>
      </h1>

      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-5">
        <KpiCard label="Người dùng" value={formatCount(stats.users_total)} note={`▲ +${formatCount(stats.users_7d)} trong 7 ngày`} href="/admin/nguoi-dung" />
        <KpiCard label="Review" value={formatCount(stats.reviews_total)} note={`▲ +${formatCount(stats.reviews_today)} hôm nay`} href="/admin/review" />
        <KpiCard label="Lượt bấm link (7 ngày)" value={formatCount(stats.clicks_7d)} note={`${formatCount(stats.platforms_7d)} nền tảng`} href="#luot-bam" />
        <KpiCard label="Phim chưa có link xem" value={formatCount(stats.films_without_links)} note={stats.films_without_links > 0 ? "▼ cần bổ sung" : "Đã đủ"} warn={stats.films_without_links > 0} href="/admin/phim?thieu=1" />
        <KpiCard label="Review đang bị ẩn" value={formatCount(stats.reviews_hidden)} note={stats.reviews_hidden > 0 ? "▼ đang ẩn" : "Không có"} warn={stats.reviews_hidden > 0} href="/admin/review?trang-thai=an" />
      </div>

      <div className="mb-5 flex flex-wrap gap-2">
        {quick.map((q) => (
          <Link key={q.href} href={q.href} prefetch={false} className="btn-ghost">
            {q.label}
          </Link>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-4">
          <Panel title="Review mới nhất" note={<Link href="/admin/review" className="font-medium text-goldtext" prefetch={false}>Xem tất cả</Link>}>
            {reviews.length === 0 ? (
              <p className="text-sm text-fg2">Chưa có review nào.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px]">
                  <thead>
                    <tr>
                      <th className={TH}>Người viết</th>
                      <th className={TH}>Phim</th>
                      <th className={TH}>Điểm</th>
                      <th className={TH}>Thời gian</th>
                      <th className={TH}>Trạng thái</th>
                      <th className={TH}>Hành động</th>
                    </tr>
                  </thead>
                  <tbody>
                    {reviews.map((r) => (
                      <tr key={r.id} className="border-t border-line">
                        <td className={TD}>{r.author_name}</td>
                        <td className={`${TD} max-w-[180px] truncate`}>{r.film_title}</td>
                        <td className={`${TD} font-bold text-goldtext`}>{r.score}★</td>
                        <td className={`${TD} whitespace-nowrap text-fg3`}>{relativeTime(r.published_at)}</td>
                        <td className={TD}>
                          <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${r.status === "hidden" ? "bg-crimson/10 text-crimson" : "bg-[#2A8A45]/10 text-[#2A8A45]"}`}>
                            {r.status === "hidden" ? "Đang ẩn" : "Đang hiện"}
                          </span>
                        </td>
                        <td className={TD}>
                          <ReviewStatusButton reviewId={r.id} hidden={r.status === "hidden"} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>

          <Panel title="Người dùng mới đăng ký" note={<Link href="/admin/nguoi-dung" className="font-medium text-goldtext" prefetch={false}>Xem tất cả</Link>}>
            {users.length === 0 ? (
              <p className="text-sm text-fg2">Chưa có người dùng.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[520px]">
                  <thead>
                    <tr>
                      <th className={TH}>Tên hiển thị</th>
                      <th className={TH}>Email</th>
                      <th className={TH}>Vai trò</th>
                      <th className={TH}>Đăng ký</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map((u) => (
                      <tr key={u.id} className="border-t border-line">
                        <td className={TD}>{u.display_name ?? <span className="text-fg3">Chưa đặt tên</span>}</td>
                        <td className={`${TD} text-fg2`}>{u.email_masked ?? "—"}</td>
                        <td className={TD}>
                          {roleBadge(u.role).icon} {roleBadge(u.role).label}
                        </td>
                        <td className={`${TD} whitespace-nowrap text-fg3`}>{relativeTime(u.created_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>
        </div>

        <div className="space-y-4">
          <Panel title="Quản lý nhanh">
            <ul className="space-y-2">
              {shortcuts.map((s) => (
                <li key={s.href}>
                  <Link href={s.href} prefetch={false} className="flex min-h-[56px] items-center gap-3 rounded-lg border border-line bg-bg3 px-3 py-2 hover:border-gold">
                    <span aria-hidden className="text-xl">
                      {s.icon}
                    </span>
                    <span>
                      <span className="block text-sm font-semibold">{s.label}</span>
                      <span className="block text-xs text-fg3">{s.desc}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </Panel>

          <Panel title="Lượt bấm link theo nền tảng" note="30 ngày" id="luot-bam">
            {clicks.length === 0 ? (
              <p className="text-sm text-fg2">Chưa có lượt bấm nào.</p>
            ) : (
              <ul className="text-sm">
                {clicks.map((c) => (
                  <li key={c.platform} className="flex items-center justify-between border-b border-line py-1.5 last:border-b-0">
                    <span>{PLATFORMS[c.platform as Platform]?.name ?? c.platform}</span>
                    <strong>{formatCount(c.clicks)}</strong>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-2 text-xs text-fg3">Đây là lượt bấm, chưa phải doanh thu.</p>
          </Panel>
        </div>
      </div>
    </>
  );
}
