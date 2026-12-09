import Link from "next/link";
import { PostStatusButton } from "@/components/admin/PostStatusButton";
import { adminPosts, requireAdmin } from "@/lib/data/admin";
import { formatDateTime } from "@/lib/text";

type Search = { "trang-thai"?: string; trang?: string };

/** Bài đăng ở trang Cộng đồng: ẩn, hiện lại (T40). Theo mẫu trang quản trị review. */
export default async function AdminPostsPage({ searchParams }: { searchParams: Promise<Search> }) {
  await requireAdmin("/admin/bai-viet");
  const search = await searchParams;
  const hidden = search["trang-thai"] === "an";
  const page = Math.max(Math.trunc(Number(search.trang)) || 1, 1);
  const { posts, hasNext } = await adminPosts(hidden ? "hidden" : "published", page - 1);

  const href = (toHidden: boolean, to = 1) => {
    const p = new URLSearchParams();
    if (toHidden) p.set("trang-thai", "an");
    if (to > 1) p.set("trang", String(to));
    return p.size ? `/admin/bai-viet?${p}` : "/admin/bai-viet";
  };

  return (
    <div className="max-w-3xl">
      <h1 className="mb-4 font-display text-2xl font-bold">Bài cộng đồng</h1>
      <nav aria-label="Lọc trạng thái" className="mb-4 flex gap-2">
        <Link href={href(false)} className="chip" aria-current={hidden ? undefined : "page"} prefetch={false}>
          Đang hiện
        </Link>
        <Link href={href(true)} className="chip" aria-current={hidden ? "page" : undefined} prefetch={false}>
          Đang ẩn
        </Link>
      </nav>
      {posts.length === 0 && <p className="card p-6 text-sm text-fg2">{hidden ? "Không có bài đang ẩn." : "Chưa có bài nào."}</p>}
      <ul className="space-y-4">
        {posts.map((p) => (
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
      <nav aria-label="Phân trang" className="mt-4 flex gap-2">
        {page > 1 && (
          <Link href={href(hidden, page - 1)} className="btn-ghost" prefetch={false}>
            Trang trước
          </Link>
        )}
        {hasNext && (
          <Link href={href(hidden, page + 1)} className="btn-ghost" prefetch={false}>
            Trang sau
          </Link>
        )}
      </nav>
    </div>
  );
}
