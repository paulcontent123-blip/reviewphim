import Link from "next/link";
import { formatCount } from "@/lib/admin-dashboard";
import { parseDays } from "@/lib/admin-report";
import { adminReport, requireAdmin } from "@/lib/data/admin";

const TH = "whitespace-nowrap px-2 py-2 text-left text-[11px] font-semibold uppercase tracking-wide text-fg3";
const TD = "px-2 py-2 text-sm";

export default async function AdminAnalyticsPage({ searchParams }: { searchParams: Promise<{ ngay?: string }> }) {
  await requireAdmin("/admin/analytics");
  const days = parseDays((await searchParams).ngay);
  const { daily, films } = await adminReport(days);
  const total = (key: "new_users" | "new_reviews" | "clicks") => formatCount(daily.reduce((n, d) => n + d[key], 0));

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <h1 className="mr-auto font-display text-2xl font-bold">Analytics</h1>
        <nav aria-label="Khoảng thời gian" className="flex gap-2">
          {[7, 30].map((n) => (
            <Link key={n} href={`/admin/analytics?ngay=${n}`} prefetch={false} aria-current={n === days ? "page" : undefined} className="chip aria-[current=page]:!border-goldtext aria-[current=page]:!font-bold">
              {n} ngày
            </Link>
          ))}
        </nav>
        <a href={`/admin/analytics/csv?ngay=${days}`} className="btn-ghost">
          📊 Xuất CSV
        </a>
      </div>
      <p className="mb-4 text-sm text-fg2">
        {days} ngày qua: <strong>{total("new_users")}</strong> người dùng mới, <strong>{total("new_reviews")}</strong> review mới, <strong>{total("clicks")}</strong> lượt bấm link. Lượt bấm chưa phải doanh thu.
      </p>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
        <section className="card min-w-0 p-4">
          <h2 className="mb-2 font-display text-base font-bold">Theo ngày</h2>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[420px]">
              <thead>
                <tr>
                  <th className={TH}>Ngày</th>
                  <th className={TH}>Người dùng mới</th>
                  <th className={TH}>Review mới</th>
                  <th className={TH}>Lượt bấm</th>
                </tr>
              </thead>
              <tbody>
                {daily.map((d) => (
                  <tr key={d.day} className="border-t border-line">
                    <td className={`${TD} whitespace-nowrap`}>{d.day.split("-").reverse().join("/")}</td>
                    <td className={TD}>{formatCount(d.new_users)}</td>
                    <td className={TD}>{formatCount(d.new_reviews)}</td>
                    <td className={TD}>{formatCount(d.clicks)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        <section className="card h-fit p-4">
          <h2 className="mb-2 font-display text-base font-bold">Phim được bấm link nhiều nhất</h2>
          {films.length === 0 ? (
            <p className="text-sm text-fg2">Chưa có lượt bấm nào.</p>
          ) : (
            <ol className="text-sm">
              {films.map((f) => (
                <li key={f.film_slug} className="flex items-center justify-between gap-3 border-b border-line last:border-b-0">
                  <Link href={`/admin/phim/${f.film_slug}`} prefetch={false} className="flex min-h-[44px] items-center hover:underline">
                    {f.film_title}
                  </Link>
                  <strong>{formatCount(f.clicks)}</strong>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </>
  );
}
