import Link from "next/link";
import { EmptyTrashButton } from "@/components/admin/EmptyTrashButton";
import { NewsTable } from "@/components/admin/NewsTable";
import { formatCount } from "@/lib/admin-dashboard";
import { requireAdmin } from "@/lib/data/admin";
import { adminNewsCounts, adminNewsList } from "@/lib/data/news";
import { ADMIN_NEWS_PAGE_SIZE, type AdminNewsFilter, type AdminNewsQuery, NEWS_CATEGORIES, parseAdminNewsQuery } from "@/lib/news";

type Search = Record<string, string | string[] | undefined>;

const VERB: Record<string, string> = {
  publish: "đã được đăng",
  draft: "đã chuyển về nháp",
  feature: "đã được ghim",
  unfeature: "đã bỏ ghim",
  trash: "đã bỏ vào thùng rác",
  restore: "đã được khôi phục",
  delete: "đã bị xóa vĩnh viễn",
};
const ERRORS: Record<string, string> = {
  "chua-chon": "Hãy chọn ít nhất một bài.",
  "hanh-dong": "Hãy chọn một thao tác.",
  "that-bai": "Không thực hiện được, vui lòng thử lại.",
};

/** 18 tháng gần nhất (giờ Việt Nam) cho hộp lọc theo tháng. */
function monthOptions(selected: string | null): { value: string; label: string }[] {
  const vn = new Date(Date.now() + 7 * 3600_000);
  const out: { value: string; label: string }[] = [];
  for (let i = 0; i < 18; i++) {
    const d = new Date(Date.UTC(vn.getUTCFullYear(), vn.getUTCMonth() - i, 1));
    const month = String(d.getUTCMonth() + 1).padStart(2, "0");
    out.push({ value: `${d.getUTCFullYear()}-${month}`, label: `Tháng ${month}/${d.getUTCFullYear()}` });
  }
  if (selected && !out.some((o) => o.value === selected)) out.push({ value: selected, label: selected });
  return out;
}

/** Màn hình Bài viết kiểu WordPress (T42). */
export default async function AdminNewsPage({ searchParams }: { searchParams: Promise<Search> }) {
  await requireAdmin("/admin/tin-tuc");
  const sp = await searchParams;
  const q = parseAdminNewsQuery(sp);
  const [counts, { rows, total }] = await Promise.all([adminNewsCounts(), adminNewsList(q)]);
  const nowIso = new Date().toISOString();

  const href = (over: Partial<Record<string, string | null>>) => {
    const p = new URLSearchParams();
    const base: Record<string, string | null> = {
      "trang-thai": q.trangThai === "all" ? null : q.trangThai,
      q: q.q || null,
      muc: q.muc,
      thang: q.thang,
      "sap-xep": q.sapXep === "tieude" ? "tieu-de" : null,
      "thu-tu": q.thuTu === "asc" ? "asc" : null,
      trang: q.trang > 1 ? String(q.trang) : null,
    };
    for (const [k, v] of Object.entries({ ...base, ...over })) if (v) p.set(k, v);
    return p.size ? `/admin/tin-tuc?${p}` : "/admin/tin-tuc";
  };
  const back = href({});
  const allCount = counts.published + counts.scheduled + counts.draft;
  const statuses: [AdminNewsFilter, string, number][] = [
    ["all", "Tất cả", allCount],
    ["published", "Đã đăng", counts.published],
    ["scheduled", "Đã lên lịch", counts.scheduled],
    ["draft", "Nháp", counts.draft],
    ["trashed", "Thùng rác", counts.trashed],
  ];
  const pages = Math.max(Math.ceil(total / ADMIN_NEWS_PAGE_SIZE), 1);
  const sortLink = (key: AdminNewsQuery["sapXep"]) => href({ "sap-xep": key === "tieude" ? "tieu-de" : null, "thu-tu": q.sapXep === key && q.thuTu === "desc" ? "asc" : null, trang: null });
  const arrow = (key: AdminNewsQuery["sapXep"]) => (q.sapXep === key ? (q.thuTu === "asc" ? " ▲" : " ▼") : "");

  const done = typeof sp["da-xu-ly"] === "string" ? Number(sp["da-xu-ly"]) : null;
  const verb = typeof sp["hanh-dong"] === "string" ? VERB[sp["hanh-dong"]] : undefined;
  const error = typeof sp.loi === "string" ? ERRORS[sp.loi] : undefined;

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <h1 className="font-display text-2xl font-bold">Bài viết</h1>
        <Link href="/admin/tin-tuc/moi" prefetch={false} className="btn-gold">
          Thêm bài viết mới
        </Link>
        {q.trangThai === "trashed" && counts.trashed > 0 && <EmptyTrashButton />}
      </div>

      {done !== null && verb && (
        <p role="status" className="mb-3 rounded-lg border border-[#2A8A45]/30 bg-[#2A8A45]/10 px-3 py-2 text-sm font-medium text-[#2A8A45]">
          {done > 0 ? `${formatCount(done)} bài ${verb}.` : "Không có bài nào thay đổi (bài có thể không ở trạng thái phù hợp)."}
        </p>
      )}
      {error && (
        <p role="alert" className="mb-3 rounded-lg border border-crimson/30 bg-crimson/10 px-3 py-2 text-sm font-medium text-crimson">
          {error}
        </p>
      )}

      <nav aria-label="Lọc trạng thái" className="mb-3 flex flex-wrap gap-x-1 text-sm">
        {statuses.map(([key, label, n], i) => (
          <span key={key} className="inline-flex items-center">
            {i > 0 && <span aria-hidden className="mr-1 text-fg3">|</span>}
            <Link
              href={href({ "trang-thai": key === "all" ? null : key, trang: null })}
              prefetch={false}
              aria-current={q.trangThai === key ? "page" : undefined}
              className={`inline-flex min-h-[44px] items-center rounded px-1.5 hover:underline ${q.trangThai === key ? "font-bold text-fg" : "text-goldtext"}`}
            >
              {label} <span className="ml-1 text-fg3">({formatCount(n)})</span>
            </Link>
          </span>
        ))}
      </nav>

      <form action="/admin/tin-tuc" role="search" className="mb-3 flex flex-wrap items-center gap-2">
        {q.trangThai !== "all" && <input type="hidden" name="trang-thai" value={q.trangThai} />}
        <input name="q" type="search" defaultValue={q.q} maxLength={80} placeholder="Tìm bài viết..." aria-label="Tìm bài viết" className="field w-full sm:w-64" />
        <select name="muc" defaultValue={q.muc ?? ""} aria-label="Lọc theo thể loại" className="field w-auto text-sm">
          <option value="">Tất cả thể loại</option>
          {NEWS_CATEGORIES.map((c) => (
            <option key={c.key} value={c.key}>
              {c.label}
            </option>
          ))}
        </select>
        <select name="thang" defaultValue={q.thang ?? ""} aria-label="Lọc theo tháng" className="field w-auto text-sm">
          <option value="">Tất cả các tháng</option>
          {monthOptions(q.thang).map((m) => (
            <option key={m.value} value={m.value}>
              {m.label}
            </option>
          ))}
        </select>
        <button type="submit" className="btn-ghost">
          Lọc
        </button>
        {(q.q || q.muc || q.thang) && (
          <Link href={href({ q: null, muc: null, thang: null, trang: null })} prefetch={false} className="inline-flex min-h-[44px] items-center text-sm font-medium text-goldtext underline">
            Bỏ lọc
          </Link>
        )}
      </form>

      <p className="mb-2 text-xs text-fg3">
        {formatCount(total)} mục · sắp xếp theo:{" "}
        <Link href={sortLink("tieude")} prefetch={false} className="font-medium text-goldtext underline">
          Tiêu đề{arrow("tieude")}
        </Link>{" "}
        ·{" "}
        <Link href={sortLink("ngay")} prefetch={false} className="font-medium text-goldtext underline">
          Ngày{arrow("ngay")}
        </Link>
      </p>

      <NewsTable rows={rows} trashed={q.trangThai === "trashed"} back={back} nowIso={nowIso} />

      <nav aria-label="Phân trang" className="mt-4 flex items-center gap-2">
        {q.trang > 1 && (
          <Link href={href({ trang: String(q.trang - 1) })} prefetch={false} className="btn-ghost">
            Trang trước
          </Link>
        )}
        {q.trang < pages && (
          <Link href={href({ trang: String(q.trang + 1) })} prefetch={false} className="btn-ghost">
            Trang sau
          </Link>
        )}
        <span className="text-xs text-fg3">
          Trang {q.trang}/{pages}
        </span>
      </nav>
    </>
  );
}
