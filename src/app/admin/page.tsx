import Link from "next/link";
import { KpiCard } from "@/components/admin/KpiCard";
import { ReviewStatusButton } from "@/components/admin/ReviewStatusButton";
import { formatCount, relativeTime } from "@/lib/admin-dashboard";
import { adminClickStats, adminRecentReviews, adminRecentUsers, adminReport, adminStats, requireAdmin } from "@/lib/data/admin";
import { PLATFORMS } from "@/lib/platforms";
import { roleBadge } from "@/lib/profile";
import type { Platform } from "@/lib/types";

const TH = "whitespace-nowrap px-2 py-2 text-left text-[11px] font-semibold uppercase tracking-wide text-fg3";
const TD = "px-2 py-2.5 align-middle text-sm";

/** Nút của chức năng chưa làm: có mặt như demo nhưng không bấm được. */
function Soon({ children, className = "btn-ghost" }: { children: React.ReactNode; className?: string }) {
  return (
    <button type="button" disabled title="Sắp có" className={`${className} relative cursor-not-allowed opacity-50`}>
      {children}<span className="sr-only"> (sắp có)</span>
    </button>
  );
}

const REVENUE_SOURCES = ["Affiliate vé rạp", "Affiliate streaming", "Banner ads", "Subscription"];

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
  const [stats, reviews, users, clicks, today] = await Promise.all([adminStats(), adminRecentReviews(10), adminRecentUsers(10), adminClickStats(30), adminReport(1)]);
  const month = Number(new Intl.DateTimeFormat("en-US", { month: "numeric", timeZone: "Asia/Ho_Chi_Minh" }).format(new Date()));
  const shortcuts: { icon: string; label: string; desc: string; href?: string }[] = [
    { icon: "🖼️", label: "Banner & Quảng cáo", desc: "Quản lý vị trí và nội dung quảng cáo" },
    { href: "/admin/tin-tuc", icon: "📰", label: "Tin tức", desc: "Đăng bài, hẹn giờ, thùng rác, lịch sử sửa" },
    {
      href: stats.films_without_links > 0 ? "/admin/phim?thieu=1" : "/admin/phim",
      icon: "🎬",
      label: "Phim và link xem",
      desc: `${formatCount(stats.films_without_links)} phim chưa có link xem`,
    },
    { icon: "🎟️", label: "Lịch chiếu & rạp", desc: "Đồng bộ suất chiếu, link đặt vé" },
    { icon: "🤝", label: "Yêu cầu hợp tác", desc: "Đề xuất từ đối tác" },
    { icon: "⭐", label: "Subscription", desc: "Tài khoản trả phí" },
    { href: "/admin/analytics", icon: "🔍", label: "SEO & Analytics", desc: "Số theo ngày, phim được bấm nhiều" },
  ];

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-2xl font-bold">
          Dashboard <span className="text-crimson">Admin</span>
        </h1>
        <div className="flex flex-wrap gap-2">
          {/* Thẻ <a> thường vì đây là tải file, không phải chuyển trang. */}
          <a href="/admin/analytics/csv?ngay=30" className="btn-ghost">
            📊 Xuất báo cáo
          </a>
          <Link href="/admin/phim#them-phim" prefetch={false} className="btn bg-crimson text-white">
            ➕ Thêm phim mới
          </Link>
        </div>
      </div>

      <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-5">
        <KpiCard label="Người dùng" value={formatCount(stats.users_total)} note={`▲ +${formatCount(stats.users_7d)} trong 7 ngày`} href="/admin/nguoi-dung" />
        <KpiCard label="Lượt xem" note="Chưa đo" />
        <KpiCard label="Review mới" value={formatCount(stats.reviews_total)} note={`▲ +${formatCount(stats.reviews_today)} hôm nay`} href="/admin/review" />
        <KpiCard label="Doanh thu affiliate" note="Chưa có dữ liệu" />
        <KpiCard label="Đang bị ẩn" value={formatCount(stats.reviews_hidden)} note={stats.reviews_hidden > 0 ? "▼ review đang ẩn" : "Không có"} warn={stats.reviews_hidden > 0} href="/admin/review?trang-thai=an" />
      </div>

      <div className="mb-4 flex flex-wrap gap-2 [&>*]:!gap-1 [&>*]:!px-3 [&>*]:!text-xs">
        <Soon className="btn-gold">📤 Upload video mới</Soon>
        <Link href="/admin/review?trang-thai=an" prefetch={false} className="btn-ghost">
          ✅ Review đang ẩn ({formatCount(stats.reviews_hidden)})
        </Link>
        <Link href="/admin/phim#them-phim" prefetch={false} className="btn-ghost">
          🎬 Thêm phim mới
        </Link>
        <Link href="/admin/tin-tuc/moi" prefetch={false} className="btn-ghost">
          📰 Đăng bài tin tức
        </Link>
        <Soon>🖼️ Quản lý banner ads</Soon>
        <Soon>🤝 Yêu cầu hợp tác</Soon>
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

          <Panel
            title="Người dùng mới đăng ký"
            note={
              <>
                hôm nay: {formatCount(today.daily[0]?.new_users)} ·{" "}
                <Link href="/admin/nguoi-dung" className="font-medium text-goldtext" prefetch={false}>
                  Xem tất cả
                </Link>
              </>
            }
          >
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

          <Panel title="📤 Upload video / phim mới" note="Chưa mở">
            <div className="rounded-lg border-2 border-dashed border-line p-7 text-center">
              <p aria-hidden className="mb-2 text-4xl">
                🎬
              </p>
              <p className="text-sm font-semibold">Kéo thả file video vào đây</p>
              <p className="mb-3 text-xs text-fg3">Chức năng chưa mở</p>
              <Soon>Chọn file từ máy tính</Soon>
            </div>
          </Panel>
        </div>

        <div className="space-y-4">
          <Panel title="Quản lý nhanh">
            <ul className="space-y-2">
              {shortcuts.map((s) => {
                const body = (
                  <>
                    <span aria-hidden className="text-xl">
                      {s.icon}
                    </span>
                    <span>
                      <span className="block text-sm font-semibold">{s.label}</span>
                      <span className="block text-xs text-fg3">{s.href ? s.desc : `Sắp có · ${s.desc}`}</span>
                    </span>
                  </>
                );
                const box = "flex min-h-[56px] items-center gap-3 rounded-lg border border-line bg-bg3 px-3 py-2";
                return (
                  <li key={s.label}>
                    {s.href ? (
                      <Link href={s.href} prefetch={false} className={`${box} hover:border-gold`}>
                        {body}
                      </Link>
                    ) : (
                      <div aria-disabled="true" className={`${box} cursor-not-allowed opacity-50`}>
                        {body}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </Panel>

          <Panel title={`💰 Doanh thu tháng ${month}`} note="Chưa có dữ liệu" id="luot-bam">
            <dl className="text-sm">
              {REVENUE_SOURCES.map((name) => (
                <div key={name} className="flex justify-between border-b border-line py-1.5">
                  <dt>{name}</dt>
                  <dd className="text-fg3">—</dd>
                </div>
              ))}
              <div className="flex justify-between py-1.5 font-bold">
                <dt>Tổng cộng</dt>
                <dd className="text-fg3">—</dd>
              </div>
            </dl>
            <h3 className="mb-1 mt-3 text-[11px] font-bold uppercase tracking-wide text-fg3">Lượt bấm link, 30 ngày</h3>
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
