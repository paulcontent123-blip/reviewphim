import Link from "next/link";
import { splitHashtags } from "@/lib/community";
import type { Post } from "@/lib/data/community";
import { relativeTime } from "@/lib/admin-dashboard";
import { PostActions } from "./PostActions";
import { PostBlock } from "./PostBlock";

/** Một bài Cộng đồng của chính mình ở trang cá nhân. Bài đang hiển thị sửa, xóa được; bài bị ẩn chỉ xóa được (database không cho sửa). */
export function MyPostItem({ post }: { post: Post & { status: string } }) {
  const hidden = post.status === "hidden";
  return (
    <article className="border-t border-line py-4 first:border-t-0 first:pt-0" aria-label="Bài cộng đồng của tôi">
      <p className="mb-1 flex flex-wrap items-center gap-x-2 text-xs text-fg3">
        <span>{[relativeTime(post.created_at), post.edited_at ? "đã chỉnh sửa" : null].filter(Boolean).join(" · ")}</span>
        {post.film_slug && post.film_title && (
          <Link href={`/phim/${post.film_slug}`} className="font-semibold text-goldtext hover:underline">
            <span aria-hidden>🎬 </span>
            {post.film_title}
          </Link>
        )}
        {hidden && <span className="rounded bg-crimson/10 px-2 py-0.5 text-[11px] font-bold text-crimson">Đang bị ẩn</span>}
      </p>
      {hidden ? (
        <>
          <p className="mb-1 whitespace-pre-line break-words text-[13px] leading-relaxed text-fg2">{splitHashtags(post.body).map((p) => p.text).join("")}</p>
          <PostActions postId={post.id} authorId={post.author_id} likes={post.likes} createdAt={post.created_at} hideShare />
        </>
      ) : (
        <PostBlock id={post.id} body={post.body} spoiler={post.spoiler} authorId={post.author_id} likes={post.likes} createdAt={post.created_at} images={post.images} authorName={post.author_name} />
      )}
    </article>
  );
}
