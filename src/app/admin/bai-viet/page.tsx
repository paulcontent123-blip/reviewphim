import Link from "next/link";
import { PostImages } from "@/components/PostImages";
import { PostStatusButton } from "@/components/admin/PostStatusButton";
import { ReportedPostActions } from "@/components/admin/ReportedPostActions";
import { reportReasonLabel } from "@/lib/community";
import { adminPosts, adminReportedPosts, requireAdmin } from "@/lib/data/admin";
import { formatDateTime } from "@/lib/text";

type Search = { "trang-thai"?: string; trang?: string };
type Tab = "hien" | "an" | "bao-cao";

const TABS: { tab: Tab; label: string; param?: string }[] = [
  { tab: "hien", label: "Đang hiện" },
  { tab: "bao-cao", label: "Bị báo cáo", param: "bao-cao" },
  { tab: "an", label: "Đang ẩn", param: "an" },
];

/** Bài đăng ở trang Cộng đồng: ẩn, hiện lại (T40) và xử lý báo cáo vi phạm (T51). Theo mẫu trang quản trị review. */
export default async function AdminPostsPage({ searchParams }: { searchParams: Promise<Search> }) {
  await requireAdmin("/admin/bai-viet");
  const search = await searchParams;
  const tab: Tab = search["trang-thai"] === "an" ? "an" : search["trang-thai"] === "bao-cao" ? "bao-cao" : "hien";
  const hidden = tab === "an";
  const page = Math.max(Math.trunc(Number(search.trang)) || 1, 1);
  const reported = tab === "bao-cao" ? await adminReportedPosts(page - 1) : null;
  const listed = tab === "bao-cao" ? null : await adminPosts(hidden ? "hidden" : "published", page - 1);
  const hasNext = reported?.hasNext ?? listed?.hasNext ?? false;

  const href = (to: Tab, n = 1) => {
    const p = new URLSearchParams();
    const param = TABS.find((t) => t.tab === to)?.param;
    if (param) p.set("trang-thai", param);
    if (n > 1) p.set("trang", String(n));
    return p.size ? `/admin/bai-viet?${p}` : "/admin/bai-viet";
  };

  return (
    <div className="max-w-3xl">
      <h1 className="mb-4 font-display text-2xl font-bold">Bài cộng đồng</h1>
      <nav aria-label="Lọc trạng thái" className="mb-4 flex flex-wrap gap-2">
        {TABS.map((t) => (
          <Link key={t.tab} href={href(t.tab)} className="chip" aria-current={tab === t.tab ? "page" : undefined} prefetch={false}>
            {t.label}
          </Link>
        ))}
      </nav>

      {reported && (
        <>
          {reported.posts.length === 0 && <p className="card p-6 text-sm text-fg2">Không có bài nào đang chờ xử lý báo cáo.</p>}
          <ul className="space-y-4">
            {reported.posts.map((p) => (
              <li key={p.id}>
                <article className="card p-4" aria-label={`Bài của ${p.author_name}`}>
                  <p className="mb-2 text-xs text-fg3">
                    {p.author_name} · {formatDateTime(p.created_at)} · {p.likes} thích
                    {p.film_title && ` · ${p.film_title}`}
                    {p.spoiler && " · Có tiết lộ nội dung"}
                  </p>
                  <p className="mb-3 whitespace-pre-line break-words text-sm">{p.body}</p>
                  <div className="mb-3">
                    <PostImages paths={p.images} author={p.author_name} />
                  </div>
                  <div className="mb-3 rounded-lg border border-crimson/30 bg-[rgba(197,48,48,0.05)] p-3 text-sm">
                    <p className="font-semibold text-crimson">{p.report_count} báo cáo chờ xử lý</p>
                    <ul className="mt-1 list-disc pl-5 text-fg2">
                      {Object.entries(p.reasons ?? {}).map(([code, n]) => (
                        <li key={code}>
                          {reportReasonLabel(code)}: {n}
                        </li>
                      ))}
                    </ul>
                    {p.notes.length > 0 && (
                      <>
                        <p className="mt-2 text-xs font-semibold text-fg3">Ghi chú của người báo cáo</p>
                        <ul className="mt-1 space-y-1 text-fg2">
                          {p.notes.map((n, i) => (
                            <li key={i} className="whitespace-pre-line break-words">
                              “{n}”
                            </li>
                          ))}
                        </ul>
                      </>
                    )}
                  </div>
                  <ReportedPostActions postId={p.id} />
                </article>
              </li>
            ))}
          </ul>
        </>
      )}

      {listed && (
        <>
          {listed.posts.length === 0 && <p className="card p-6 text-sm text-fg2">{hidden ? "Không có bài đang ẩn." : "Chưa có bài nào."}</p>}
          <ul className="space-y-4">
            {listed.posts.map((p) => (
              <li key={p.id}>
                <article className="card p-4" aria-label={`Bài của ${p.author_name}`}>
                  <p className="mb-2 text-xs text-fg3">
                    {p.author_name} · {formatDateTime(p.created_at)} · {p.likes} thích
                    {p.film_title && ` · ${p.film_title}`}
                    {p.spoiler && " · Có tiết lộ nội dung"}
                  </p>
                  <p className="mb-3 whitespace-pre-line break-words text-sm">{p.body}</p>
                  <PostStatusButton postId={p.id} hidden={hidden} />
                </article>
              </li>
            ))}
          </ul>
        </>
      )}

      <nav aria-label="Phân trang" className="mt-4 flex gap-2">
        {page > 1 && (
          <Link href={href(tab, page - 1)} className="btn-ghost" prefetch={false}>
            Trang trước
          </Link>
        )}
        {hasNext && (
          <Link href={href(tab, page + 1)} className="btn-ghost" prefetch={false}>
            Trang sau
          </Link>
        )}
      </nav>
    </div>
  );
}
