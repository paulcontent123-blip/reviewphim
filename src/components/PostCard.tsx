import Link from "next/link";
import type { Post } from "@/lib/data/community";
import { relativeTime } from "@/lib/admin-dashboard";
import { roleBadge } from "@/lib/profile";
import { initials } from "@/lib/text";
import { PostBlock } from "./PostBlock";

/** Một bài đăng theo demo v4: ảnh tròn, tên, thời gian, phim gắn kèm, nội dung có hashtag bấm được. */
export function PostCard({ post }: { post: Post }) {
  const badge = post.author_role !== "viewer" ? roleBadge(post.author_role) : null;
  return (
    <article className="card p-3.5 transition-colors hover:border-gold" aria-label={`Bài của ${post.author_name}`}>
      <header className="mb-2 flex items-center gap-2">
        <span aria-hidden className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-gold to-crimson text-xs font-bold text-white">
          {initials(post.author_name)}
        </span>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{post.author_name}</p>
          <p className="text-[11px] text-fg3">{[relativeTime(post.created_at), post.edited_at ? "đã chỉnh sửa" : null, badge?.label].filter(Boolean).join(" · ")}</p>
        </div>
        {badge && <span className="ml-auto shrink-0 rounded bg-[rgba(196,125,16,0.12)] px-2 py-0.5 text-[10.5px] font-semibold text-goldtext">{badge.label}</span>}
      </header>
      {post.film_slug && post.film_title && (
        <Link href={`/phim/${post.film_slug}`} className="mb-2 inline-flex min-h-[28px] items-center rounded border border-[rgba(196,125,16,0.16)] bg-[rgba(196,125,16,0.08)] px-2 text-xs text-goldtext hover:bg-[rgba(196,125,16,0.14)]">
          <span aria-hidden>🎬 </span>
          {[post.film_title, post.film_year].filter(Boolean).join(" · ")}
        </Link>
      )}
      <PostBlock id={post.id} body={post.body} spoiler={post.spoiler} authorId={post.author_id} likes={post.likes} createdAt={post.created_at} images={post.images} authorName={post.author_name} />
    </article>
  );
}
