import Link from "next/link";
import { formatCount, relativeTime } from "@/lib/admin-dashboard";
import { adminUsers, requireAdmin, USER_PAGE_SIZE } from "@/lib/data/admin";
import { roleBadge } from "@/lib/profile";

type Search = { q?: string; trang?: string };

const TH = "whitespace-nowrap px-2 py-2 text-left text-[11px] font-semibold uppercase tracking-wide text-fg3";
const TD = "px-2 py-2.5 align-middle text-sm";

/** Danh sách người dùng chỉ đọc (T41): không đổi vai trò, không khóa tài khoản; email đã che trong database. */
export default async function AdminUsersPage({ searchParams }: { searchParams: Promise<Search> }) {
  await requireAdmin("/admin/nguoi-dung");
  const search = await searchParams;
  const q = String(search.q ?? "").trim().slice(0, 80);
  const page = Math.max(Math.trunc(Number(search.trang)) || 1, 1);
  const { users, total } = await adminUsers(q, page - 1);
  const pages = Math.max(Math.ceil(total / USER_PAGE_SIZE), 1);

  const href = (to: number) => {
    const p = new URLSearchParams();
    if (q) p.set("q", q);
    if (to > 1) p.set("trang", String(to));
    return p.size ? `/admin/nguoi-dung?${p}` : "/admin/nguoi-dung";
  };

  return (
    <>
      <h1 className="mb-4 font-display text-2xl font-bold">Người dùng</h1>
      <form action="/admin/nguoi-dung" role="search" className="mb-4 flex flex-wrap items-center gap-3">
        <input name="q" type="search" defaultValue={q} maxLength={80} placeholder="Tên hiển thị..." aria-label="Tên hiển thị" className="field sm:w-72" />
        <button type="submit" className="btn-gold">
          Tìm
        </button>
        {q && (
          <Link href="/admin/nguoi-dung" className="btn-ghost" prefetch={false}>
            Bỏ lọc
          </Link>
        )}
      </form>
      <p className="mb-3 text-sm text-fg2">
        {formatCount(total)} người dùng{q && ` có tên chứa “${q}”`}. Email được che bớt, trang này chỉ để xem.
      </p>
      {users.length === 0 ? (
        <p className="card p-6 text-sm text-fg2">Không có người dùng nào.</p>
      ) : (
        <div className="card overflow-x-auto p-2">
          <table className="w-full min-w-[640px]">
            <thead>
              <tr>
                <th className={TH}>Tên hiển thị</th>
                <th className={TH}>Email</th>
                <th className={TH}>Vai trò</th>
                <th className={TH}>Review</th>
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
                  <td className={TD}>{formatCount(u.review_count)}</td>
                  <td className={`${TD} whitespace-nowrap text-fg3`}>{relativeTime(u.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <nav aria-label="Phân trang" className="mt-4 flex items-center gap-2">
        {page > 1 && (
          <Link href={href(page - 1)} className="btn-ghost" prefetch={false}>
            Trang trước
          </Link>
        )}
        {page < pages && (
          <Link href={href(page + 1)} className="btn-ghost" prefetch={false}>
            Trang sau
          </Link>
        )}
        <span className="text-xs text-fg3">
          Trang {page}/{pages}
        </span>
      </nav>
    </>
  );
}
